import { createContext, useContext } from 'react'
import type { HelpRequest } from './helpRequests'

export interface HelpRequestsValue {
  /** null until the first load. */
  requests: HelpRequest[] | null
  error: string | null
  loading: boolean
  /** Requests not yet acknowledged: what the tab's count shows. */
  newCount: number
  refresh: () => Promise<void>
  /** Open requests that just arrived through the live channel (never on the first load or a catch-up). */
  onArrivals: (listener: (requests: HelpRequest[]) => void) => () => void
}

export const HelpRequestsContext = createContext<HelpRequestsValue | null>(null)

export function useHelpRequests(): HelpRequestsValue {
  const value = useContext(HelpRequestsContext)
  if (!value) throw new Error('useHelpRequests must be used inside HelpRequestsProvider')
  return value
}
