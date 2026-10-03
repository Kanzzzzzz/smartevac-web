import { Building2, LifeBuoy, Siren, TrafficCone, type LucideIcon } from 'lucide-react'
import { Navigate, useLocation, type Location } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { LoginForm } from '../auth/LoginForm'
import { BrandMark } from '../components/BrandMark'
import { FullPageMessage } from '../components/FullPageMessage'

const WHAT_IT_DOES: { icon: LucideIcon; text: string }[] = [
  { icon: TrafficCone, text: 'Close and reopen road segments; resident routes follow at once.' },
  { icon: Building2, text: 'Keep shelter status and occupancy current.' },
  { icon: Siren, text: 'Set the alert level for Janiuay and notify phones.' },
  { icon: LifeBuoy, text: 'Answer residents’ help requests as they arrive.' },
]

/** Faint survey contours behind the page: decorative only, in the `line` tone, which is light enough that text over it keeps its contrast. */
function Contours() {
  return (
    <svg aria-hidden="true" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full stroke-line" fill="none" strokeWidth="1.5">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path
          key={i}
          d={`M-50 ${120 + i * 60} C 150 ${60 + i * 62}, 300 ${200 + i * 55}, 450 ${130 + i * 60} S 700 ${90 + i * 64}, 860 ${170 + i * 58}`}
        />
      ))}
    </svg>
  )
}

export function LoginPage() {
  const { session, initializing } = useAuth()
  const location = useLocation()

  if (initializing) return <FullPageMessage title="Checking your session…" busy />
  if (session) {
    // Back to the page that sent us here, if any.
    const from = (location.state as { from?: Location } | null)?.from
    return <Navigate to={from ? `${from.pathname}${from.search}` : '/overview'} replace />
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-canvas p-6">
      <Contours />
      <div className="relative grid w-full max-w-page-narrow items-center gap-12 lg:grid-cols-2">
        <section aria-labelledby="login-title">
          <BrandMark className="h-12 w-12" />
          <h1 id="login-title" className="mt-4 text-xl font-bold text-ink">
            SmartEvac command center
          </h1>
          <p className="mt-1 text-base text-ink-muted">For MDRRMO Janiuay staff, Poblacion.</p>
          <ul className="mt-6 flex flex-col gap-3">
            {WHAT_IT_DOES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-ink">
                <Icon aria-hidden="true" className="mt-px h-5 w-5 shrink-0 text-ink-muted" strokeWidth={1.9} />
                {text}
              </li>
            ))}
          </ul>
        </section>

        <div className="rounded-panel border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold text-ink">Sign in</h2>
          <p className="mb-4 mt-1 text-sm text-ink-muted">Use the admin account the system administrator gave you.</p>
          <LoginForm />
          <p className="mt-4 border-t border-line pt-4 text-xs text-ink-muted">
            Residents use the SmartEvac phone app, not this site.
          </p>
        </div>
      </div>
    </main>
  )
}
