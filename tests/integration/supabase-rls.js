import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env
assert(url && key?.startsWith('sb_publishable_'), 'Нужны URL Supabase и publishable-ключ.')
const client = () => createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})
async function checked(request, label) {
  const { data, error } = await request
  assert(!error, label + ': ' + (error?.code ?? error?.name ?? ''))
  return data
}
async function denied(request, label) {
  const { error } = await request
  assert.equal(error?.code, '42501', label)
}
async function invisible(request, label) {
  assert.deepEqual(await checked(request, label), [], label)
}
async function signIn(api, email, password) {
  const data = await checked(api.auth.signInWithPassword({ email, password }), 'Вход тестового аккаунта')
  assert(data.user.email_confirmed_at, 'Подтвердите почту тестового аккаунта.')
  return data.user
}

const anonymous = client()
for (const table of ['projects', 'profiles']) {
  await denied(anonymous.from(table).select('id').limit(1), 'Запрет анонимного чтения ' + table)
}
console.log('PASS: анонимное чтение проектов и профилей запрещено.')

if (!process.argv.includes('--anon-only')) {
  const { NIT_RLS_EMAIL_A, NIT_RLS_PASSWORD_A, NIT_RLS_EMAIL_B, NIT_RLS_PASSWORD_B } = process.env
  assert(NIT_RLS_EMAIL_A && NIT_RLS_PASSWORD_A && NIT_RLS_EMAIL_B && NIT_RLS_PASSWORD_B,
    'Заполните .env.rls.local данными двух выделенных тестовых аккаунтов.')
  const [a, b] = [client(), client()]
  const ua = await signIn(a, NIT_RLS_EMAIL_A, NIT_RLS_PASSWORD_A)
  const ub = await signIn(b, NIT_RLS_EMAIL_B, NIT_RLS_PASSWORD_B)
  assert.notEqual(ua.id, ub.id, 'Нужны два разных аккаунта.')
  const cleanup = []
  const suffix = randomUUID()
  try {
    for (const [api, user] of [[a, ua], [b, ub]]) {
      await checked(api.from('profiles').select('id').eq('id', user.id).single(),
        'Сначала сохраните тестовый профиль в приложении')
      const row = await checked(api.from('projects').insert({ name: 'RLS test ' + suffix })
        .select('id,owner_id').single(), 'Создание своего тестового проекта')
      cleanup.push([api, row.id])
      assert.equal(row.owner_id, user.id)
    }
    const [[, pa], [, pb]] = cleanup
    const knownIds = [pa, pb]
    assert.deepEqual(await checked(a.from('projects').select('id').in('id', knownIds), 'Список A'), [{ id: pa }])
    assert.deepEqual(await checked(b.from('projects').select('id').in('id', knownIds), 'Список B'), [{ id: pb }])
    await invisible(b.from('projects').select('id').eq('id', pa), 'Чтение проекта A пользователем B')
    await invisible(b.from('projects').update({ yarn: 'forbidden test' }).eq('id', pa).select('id'), 'Редактирование проекта A пользователем B')
    await invisible(b.from('projects').delete().eq('id', pa).select('id'), 'Удаление проекта A пользователем B')
    await denied(b.from('projects').insert({ owner_id: ua.id, name: 'RLS forged ' + suffix }), 'Создание от чужого имени')
    await denied(b.from('projects').update({ owner_id: ua.id }).eq('id', pb), 'Передача проекта')
    await denied(b.from('projects').update({ owner_id: ub.id }).eq('id', pa), 'Присвоение чужого проекта')
    await invisible(b.from('profiles').select('id').eq('id', ua.id), 'Чтение чужого профиля')
    await invisible(b.from('profiles').update({ display_name: 'forbidden test' }).eq('id', ua.id)
      .select('id'), 'Редактирование чужого профиля')
    await checked(a.from('projects').select('id').eq('id', pa).single(), 'Проект A сохранён')
    console.log('PASS: изоляция проектов и профилей двух аккаунтов через реальный API.')
  } finally {
    const results = await Promise.all(cleanup.map(([api, id]) => api.from('projects').delete().eq('id', id)))
    assert(results.every(value => !value.error), 'Не удалось убрать синтетические записи')
  }
}
