import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env
const accessDenied = '42501'
const fields = 'id,owner_id,name,yarn'

class CheckFailure extends Error {}

function requireCondition(condition, label) {
  if (!condition) throw new CheckFailure(label)
}

const client = () => createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})

async function checked(request, label) {
  const { data, error } = await request
  const code = error?.code
  requireCondition(!error, label + (typeof code === 'string' && /^[A-Z0-9_]{1,48}$/i.test(code)
    ? ' (' + code + ')' : ''))
  return data
}

async function blocked(request, label, { allowEmpty = false, verify } = {}) {
  const { data, error } = await request
  await verify?.()
  const code = error?.code
  requireCondition(code === accessDenied || (allowEmpty && !error && Array.isArray(data) && data.length === 0),
    label + (typeof code === 'string' && /^[A-Z0-9_]{1,48}$/i.test(code) ? ' (' + code + ')' : ''))
}

async function signIn(api, email, password) {
  const { user, session } = await checked(api.auth.signInWithPassword({ email, password }), 'Вход тестового аккаунта')
  requireCondition(session && user?.email_confirmed_at, 'Нужна сессия аккаунта с подтверждённой почтой.')
  return user
}

function projects(api) {
  return api.from('projects')
}

async function verifyProject(api, expected) {
  const row = await checked(projects(api).select(fields).eq('id', expected.id).maybeSingle(), 'Чтение проекта владельцем')
  requireCondition(row && Object.keys(expected).every(field => row[field] === expected[field]),
    'Состояние синтетического проекта отличается от ожидаемого.')
}

async function verifyAbsent(api, column, value) {
  const rows = await checked(projects(api).select('id').eq(column, value), 'Проверка отсутствия проекта')
  requireCondition(rows.length === 0, 'Обнаружен неожиданный синтетический проект.')
}

async function scenario(label, run) {
  await run()
  console.log('PASS — ' + label)
}

async function run() {
  requireCondition(url && key?.startsWith('sb_publishable_'), 'Нужны URL Supabase и publishable-ключ.')
  const anonymous = client()
  await scenario('Анонимное чтение проектов и профилей', async () => {
    for (const table of ['projects', 'profiles']) {
      await blocked(anonymous.from(table).select('id').limit(1), 'Анонимное чтение ' + table, { allowEmpty: true })
    }
  })
  if (process.argv.includes('--anon-only')) return

  const { NIT_RLS_EMAIL_A, NIT_RLS_PASSWORD_A, NIT_RLS_EMAIL_B, NIT_RLS_PASSWORD_B } = process.env
  requireCondition(NIT_RLS_EMAIL_A && NIT_RLS_PASSWORD_A && NIT_RLS_EMAIL_B && NIT_RLS_PASSWORD_B,
    'Заполните .env.rls.local данными двух тестовых аккаунтов.')
  const [a, b] = [client(), client()]
  const ua = await signIn(a, NIT_RLS_EMAIL_A, NIT_RLS_PASSWORD_A)
  const ub = await signIn(b, NIT_RLS_EMAIL_B, NIT_RLS_PASSWORD_B)
  requireCondition(ua.id !== ub.id, 'Нужны два разных аккаунта.')

  const suffix = randomUUID()
  const names = ['A', 'B', 'forged', 'anonymous'].map(marker => 'RLS test ' + suffix + ' ' + marker)
  const [nameA, nameB, forged, anonymousName] = names
  let pa
  let pb
  try {
    await scenario('Создание собственных проектов', async () => {
      pa = await checked(projects(a).insert({ name: nameA }).select(fields).single(), 'Создание проекта A')
      pb = await checked(projects(b).insert({ name: nameB }).select(fields).single(), 'Создание проекта B')
      requireCondition(pa.owner_id === ua.id && pb.owner_id === ub.id, 'Неверный владелец созданного проекта.')
    })
    await scenario('Чтение собственных проектов', async () => {
      await verifyProject(a, pa)
      await verifyProject(b, pb)
    })
    await scenario('Изменение собственного проекта', async () => {
      const yarn = 'synthetic yarn'
      await checked(projects(a).update({ yarn }).eq('id', pa.id).select('id').single(), 'Изменение проекта A')
      pa = { ...pa, yarn }
      await verifyProject(a, pa)
    })
    await scenario('Запрет анонимной записи', async () => {
      await blocked(projects(anonymous).insert({ owner_id: ua.id, name: anonymousName }), 'Анонимное создание', {
        verify: async () => {
          await verifyAbsent(a, 'name', anonymousName)
          await verifyAbsent(b, 'name', anonymousName)
        },
      })
      const unchanged = { allowEmpty: true, verify: () => verifyProject(a, pa) }
      await blocked(projects(anonymous).update({ yarn: 'forbidden' }).eq('id', pa.id).select('id'), 'Анонимное изменение', unchanged)
      await blocked(projects(anonymous).delete().eq('id', pa.id).select('id'), 'Анонимное удаление', unchanged)
    })
    await scenario('Запрет чтения чужих проектов в обе стороны', async () => {
      await verifyAbsent(a, 'id', pb.id)
      await verifyAbsent(b, 'id', pa.id)
    })
    const unchanged = { allowEmpty: true, verify: () => verifyProject(a, pa) }
    await scenario('Запрет изменения чужого проекта', async () => {
      await blocked(projects(b).update({ yarn: 'forbidden' }).eq('id', pa.id).select('id'), 'Чужое изменение', unchanged)
    })
    await scenario('Запрет удаления чужого проекта', async () => {
      await blocked(projects(b).delete().eq('id', pa.id).select('id'), 'Чужое удаление', unchanged)
    })
    await scenario('Запрет создания проекта от имени другого пользователя', async () => {
      await blocked(projects(b).insert({ owner_id: ua.id, name: forged }), 'Создание от чужого имени', {
        verify: async () => {
          await verifyAbsent(a, 'name', forged)
          await verifyAbsent(b, 'name', forged)
        },
      })
    })
    await scenario('Запрет передачи и присвоения проекта', async () => {
      await blocked(projects(b).update({ owner_id: ua.id }).eq('id', pb.id).select('id'), 'Передача проекта', {
        allowEmpty: true,
        verify: async () => {
          await verifyProject(b, pb)
          await verifyAbsent(a, 'id', pb.id)
        },
      })
      await blocked(projects(b).update({ owner_id: ub.id }).eq('id', pa.id).select('id'), 'Присвоение проекта', {
        allowEmpty: true,
        verify: async () => {
          await verifyProject(a, pa)
          await verifyAbsent(b, 'id', pa.id)
        },
      })
    })
    await scenario('Удаление собственного проекта', async () => {
      await checked(projects(b).delete().eq('id', pb.id).select('id').single(), 'Удаление проекта B')
      await verifyAbsent(b, 'id', pb.id)
    })
    await scenario('Изоляция чтения профилей в обе стороны', async () => {
      const missing = []
      for (const [label, api, own, other] of [['A', a, ua, ub], ['B', b, ub, ua]]) {
        const profile = await checked(api.from('profiles').select('id').eq('id', own.id).maybeSingle(), 'Чтение своего профиля')
        if (profile?.id !== own.id) missing.push(label)
        const rows = await checked(api.from('profiles').select('id').eq('id', other.id), 'Изоляция чужого профиля')
        requireCondition(rows.length === 0, 'Чужой профиль доступен.')
      }
      requireCondition(missing.length === 0, 'Через API не виден собственный профиль: ' + missing.join(', '))
    })
  } finally {
    const attempts = await Promise.allSettled([a, b].map(async api => {
      await checked(projects(api).delete().in('name', names), 'Очистка синтетических проектов')
      const rows = await checked(projects(api).select('id').in('name', names), 'Проверка очистки')
      requireCondition(rows.length === 0, 'Остались синтетические записи.')
    }))
    requireCondition(attempts.every(attempt => attempt.status === 'fulfilled'), 'Не удалось подтвердить очистку синтетических проектов.')
    console.log('PASS — синтетические проекты удалены и проверены в обеих сессиях')
  }
}

run().catch(error => {
  // Avoid printing SDK responses, account identifiers, credentials or session data.
  console.error('FAIL — ' + (error instanceof CheckFailure
    ? error.message : 'Неожиданная ошибка при проверке Supabase.'))
  process.exitCode = 1
})
