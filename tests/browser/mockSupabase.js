const endpoint = 'https://nit-test.invalid'
export const testPassword = 'synthetic-only-password'
export const emailA = 'account-a@example.test'
export const authDisplayName = 'Имя из регистрации'
export const emailB = 'account-b@example.test'

function token(user) {
  const part = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  return part({ alg: 'HS256', typ: 'JWT' }) + '.' + part({
    sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600,
  }) + '.isolated'
}

export async function mockSupabase(page) {
  const users = [emailA, emailB].map((email, index) => ({
    id: '00000000-0000-4000-8000-00000000000' + (index + 1),
    email, aud: 'authenticated', role: 'authenticated', app_metadata: {},
    user_metadata: { display_name: authDisplayName },
    email_confirmed_at: '2026-12-01T10:00:00Z',
  }))
  const rows = new Map()
  const profiles = new Map()
  let rejectWrites = false
  let nextWrite
  let rejectRefresh = false
  let rejectReads = false
  let profileWriteResponse
  const requests = { registrations: [], recoveries: [], passwords: [], profileWrites: [] }
  const session = user => ({
    user, access_token: token(user), refresh_token: user.id,
    expires_in: 3600, token_type: 'bearer',
  })

  await page.route(endpoint + '/**', async route => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    const method = request.method()
    const body = request.postDataJSON()
    const bearer = request.headers().authorization
    const user = users.find(account => matchesUser(bearer, account))
    const json = (value, status = 200) => route.fulfill({ status, json: value, headers: { 'x-supabase-api-version': '2024-01-01', 'access-control-expose-headers': 'x-supabase-api-version' } })
    const deny = () => json({ message: 'Access denied', code: '42501' }, 403)

    if (pathname === '/auth/v1/token') {
      const refresh = searchParams.get('grant_type') === 'refresh_token'
      if (refresh && rejectRefresh) {
        return json({ code: 'refresh_token_not_found', error_code: 'refresh_token_not_found', message: 'Invalid refresh token' }, 400)
      }
      const account = refresh
        ? users.find(item => item.id === body.refresh_token)
        : users.find(item => item.email === body.email && body.password === testPassword)
      return account ? json(session(account)) : json({ code: 'invalid_credentials', error_code: 'invalid_credentials', message: 'Invalid login credentials' }, 400)
    }
    if (pathname === '/auth/v1/signup') {
      requests.registrations.push({ body, url: searchParams.get('redirect_to') })
      return json({ ...users[0], email: body.email, email_confirmed_at: null })
    }
    if (pathname === '/auth/v1/recover') {
      requests.recoveries.push({ body, url: searchParams.get('redirect_to') })
      return json({})
    }
    if (pathname === '/auth/v1/logout') return route.fulfill({ status: 204 })
    if (pathname === '/auth/v1/user') {
      if (!user) return deny()
      if (method === 'PUT') requests.passwords.push(body.password)
      return json(user)
    }
    if (!user) return deny()

    const projects = pathname === '/rest/v1/projects'
    const records = projects ? rows : pathname === '/rest/v1/profiles' ? profiles : null
    if (!records) return json({ message: pathname }, 404)
    const owner = projects ? 'owner_id' : 'id'
    const id = searchParams.get('id')?.slice(3)
    const own = [...records.values()].filter(row => row[owner] === user.id && (!id || row.id === id))
    const single = request.headers().accept?.includes('vnd.pgrst.object')
    const response = values => single
      ? values.length === 1 ? json(values[0]) : json({ code: 'PGRST116', message: 'Expected one row' }, 406)
      : json(values)

    if (method === 'GET') {
      if (projects && rejectReads) return route.abort('internetdisconnected')
      return response(own.reverse())
    }
    if (method === 'PATCH' && projects && nextWrite) {
      const wait = nextWrite
      nextWrite = undefined
      await wait
    }
    if (rejectWrites) return route.abort('internetdisconnected')
    if (!projects && ['POST', 'PATCH'].includes(method)) {
      requests.profileWrites.push({ method, body })
      if (profileWriteResponse === 'error') return json({ code: 'XX000', message: 'Save failed' }, 500)
      if (profileWriteResponse === 'empty') return route.fulfill({ status: 201 })
      if (method === 'POST' && records.has(body.id)) return json({ code: '23505', message: 'Duplicate profile' }, 409)
      if (method === 'PATCH' && Object.hasOwn(body, 'id')) return deny()
    }
    if (method === 'POST') {
      if (body[owner] !== user.id) return deny()
      const row = projects ? {
        id: crypto.randomUUID(), row_count: 0, row_goal: null, author_sample: {},
        sample: {}, fiber_composition: [], ...body,
      } : body
      records.set(row.id, row)
      return response([row])
    }
    if (method === 'PATCH') {
      for (const row of own) Object.assign(row, body)
      return response(own)
    }
    if (method === 'DELETE') {
      for (const row of own) records.delete(row.id)
      return response(own)
    }
    return json({}, 404)
  })

  return {
    requests,
    profileWriteResponse: value => { profileWriteResponse = value },
    profileName: () => profiles.get(users[0].id)?.display_name,
    failReads: value => { rejectReads = value },
    expireSession: () => { rejectRefresh = true },
    failWrites: value => { rejectWrites = value },
    holdWrite() {
      let release
      nextWrite = new Promise(resolve => { release = resolve })
      return release
    },
    recoveryHash() {
      const data = session(users[0])
      return new URLSearchParams({
        type: 'recovery', access_token: data.access_token, refresh_token: data.refresh_token,
        expires_in: String(data.expires_in), token_type: data.token_type,
      })
    },
  }
}

function matchesUser(bearer, account) {
  const value = bearer?.slice(7)
  try {
    const claims = JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString())
    return claims.sub === account.id
  } catch {
    return false
  }
}
