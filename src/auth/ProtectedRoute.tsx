import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './authContext'
import { FullPageMessage } from '../components/FullPageMessage'

/** Renders its children only with a session; otherwise sends the user to /login. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, initializing } = useAuth()
  const location = useLocation()

  if (initializing) return <FullPageMessage title="Checking your session…" busy />
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />
  return children
}
