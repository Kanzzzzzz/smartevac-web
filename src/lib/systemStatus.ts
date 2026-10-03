import { useSyncExternalStore } from 'react'
import { supabase } from './supabaseClient'

export interface LedgerMeta {
  currentVersion: number
  graphVersion: string
  lastPublishedAt: string | null
}

/** The ledger's version and the road graph's version (ledger_meta, readable by anyone). */
export async function loadLedgerMeta(): Promise<LedgerMeta> {
  const { data, error } = await supabase.from('ledger_meta').select('current_version, graph_version, last_published_at').single()
  if (error) throw new Error(`Could not read ledger_meta: ${error.message}`)
  return { currentVersion: data.current_version, graphVersion: data.graph_version, lastPublishedAt: data.last_published_at }
}

/** The browser's online state (navigator.onLine), following the online/offline events. */
export function useBrowserOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener('online', onChange)
      window.addEventListener('offline', onChange)
      return () => {
        window.removeEventListener('online', onChange)
        window.removeEventListener('offline', onChange)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}
