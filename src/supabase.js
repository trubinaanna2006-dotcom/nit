import { createClient } from '@supabase/supabase-js'

let client

export function getSupabaseClient() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url || !key?.startsWith('sb_publishable_')) return null

  client ??= createClient(url, key)
  return client
}
