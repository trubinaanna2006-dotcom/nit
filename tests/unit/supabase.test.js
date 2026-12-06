import { afterEach, expect, it, vi } from 'vitest'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  createClient.mockReset()
})

it.each([
  ['', 'sb_publishable_test'],
  ['https://example.supabase.co', ''],
  ['https://example.supabase.co', 'sb_secret_placeholder'],
])('не инициализирует клиент без настроек публичного доступа (%s, %s)', async (url, key) => {
  vi.stubEnv('VITE_SUPABASE_URL', url)
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', key)
  const { getSupabaseClient } = await import('../../src/supabase.js')

  expect(getSupabaseClient()).toBeNull()
  expect(createClient).not.toHaveBeenCalled()
})

it('создаёт один экземпляр клиента при первом обращении', async () => {
  const url = 'https://example.supabase.co'
  const key = 'sb_publishable_test'
  const client = {}
  vi.stubEnv('VITE_SUPABASE_URL', url)
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', key)
  createClient.mockReturnValue(client)

  const { getSupabaseClient } = await import('../../src/supabase.js')
  expect(createClient).not.toHaveBeenCalled()
  expect(getSupabaseClient()).toBe(client)
  expect(getSupabaseClient()).toBe(client)
  expect(createClient).toHaveBeenCalledExactlyOnceWith(url, key)
})
