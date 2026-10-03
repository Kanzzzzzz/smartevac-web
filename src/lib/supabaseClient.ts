import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env.local and fill it in.',
  )
}

assertNotServiceKey(anonKey)

/** The one Supabase client for the whole app. Import this; never call createClient elsewhere. */
export const supabase = createClient<Database>(url, anonKey)

/**
 * Everything in VITE_* ships to the browser, so a service_role key here would
 * hand every visitor full database access, bypassing RLS. Refuse to start.
 */
function assertNotServiceKey(key: string) {
  if (key.startsWith('sb_secret_')) {
    throw new Error('VITE_SUPABASE_ANON_KEY is a secret key. Use the public anon key.')
  }
  const payload = key.split('.')[1]
  if (!payload) return
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    if (claims.role === 'service_role') {
      throw new Error('VITE_SUPABASE_ANON_KEY is the service_role key. Use the public anon key.')
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('service_role')) throw err
    // Not a decodable JWT: leave validation to Supabase.
  }
}
