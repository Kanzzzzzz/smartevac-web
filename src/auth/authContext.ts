import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { AdminProfile } from '../lib/types'

export type ProfileState =
  | { status: 'none' } // signed out
  | { status: 'loading' }
  | { status: 'ready'; profile: AdminProfile }
  | { status: 'missing' } // signed in, but no admin_profiles row for auth.uid()
  | { status: 'error'; message: string }

export interface AuthContextValue {
  session: Session | null
  /** True until Supabase has restored (or ruled out) a stored session. */
  initializing: boolean
  profile: ProfileState
  reloadProfile: () => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
