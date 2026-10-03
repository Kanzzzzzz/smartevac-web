import { useState, type FormEvent } from 'react'
import { Button } from '../components/ui/Button'
import { supabase } from '../lib/supabaseClient'

/**
 * Email/password sign-in. On success it does nothing else: AuthProvider picks
 * the new session up from onAuthStateChange and the login page redirects.
 */
export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setSubmitting(false)
    if (error) setError(describeSignInError(error.message))
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <label htmlFor="email" className="block text-sm font-semibold text-ink">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="block h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="password" className="block text-sm font-semibold text-ink">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="block h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-control border border-status-blocked bg-status-blocked-bg px-3 py-2 text-sm text-ink">
          {error}
        </p>
      )}

      <Button type="submit" variant="primary" size="md" className="w-full" pending={submitting} pendingLabel="Signing in…">
        Sign in
      </Button>
    </form>
  )
}

function describeSignInError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Email or password is incorrect.'
  if (/email not confirmed/i.test(message)) return 'This account’s email has not been confirmed yet.'
  if (/failed to fetch|network/i.test(message)) return 'Cannot reach the server. Check your connection and try again.'
  return message
}
