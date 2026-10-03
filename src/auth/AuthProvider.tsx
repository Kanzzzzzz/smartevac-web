import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'
import { AuthContext, type AuthContextValue, type ProfileState } from './authContext'

/** A profile result is only valid for the user it was fetched for. */
interface ProfileResult {
  userId: string
  state: ProfileState
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [profileResult, setProfileResult] = useState<ProfileResult | null>(null)
  const [profileRequest, setProfileRequest] = useState(0)

  useEffect(() => {
    // Fires INITIAL_SESSION right away with any stored session, then on every
    // sign-in, sign-out and token refresh. Do not await Supabase calls in this
    // callback: supabase-js holds a lock while it runs.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setInitializing(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id ?? null

  // Keyed on the user id, not the session object, so hourly token refreshes
  // do not refetch the profile.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase
      .from('admin_profiles')
      .select('admin_id, admin_name, role, created_at')
      .eq('admin_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        const state: ProfileState = error
          ? { status: 'error', message: error.message }
          : data
            ? { status: 'ready', profile: data }
            : { status: 'missing' }
        setProfileResult({ userId, state })
      })
    return () => {
      cancelled = true
    }
  }, [userId, profileRequest])

  const profile = useMemo<ProfileState>(() => {
    if (!userId) return { status: 'none' }
    return profileResult?.userId === userId ? profileResult.state : { status: 'loading' }
  }, [userId, profileResult])

  const reloadProfile = useCallback(() => {
    setProfileResult(null)
    setProfileRequest((n) => n + 1)
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    // A global sign-out needs the network; if it fails, still end the session
    // on this device so the button always works.
    if (error) await supabase.auth.signOut({ scope: 'local' })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ session, initializing, profile, reloadProfile, signOut }),
    [session, initializing, profile, reloadProfile, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
