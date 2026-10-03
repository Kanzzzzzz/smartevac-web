import { Building2, FileText, LifeBuoy, Map, ScrollText, Settings, Siren, TrafficCone, type LucideIcon } from 'lucide-react'

/** Dashboard sections, in sidebar order. */
export const TABS: readonly { path: string; label: string; icon: LucideIcon }[] = [
  { path: 'overview', label: 'Overview', icon: Map },
  { path: 'roads', label: 'Roads', icon: TrafficCone },
  { path: 'centers', label: 'Centers', icon: Building2 },
  { path: 'alerts', label: 'Alerts', icon: Siren },
  { path: 'help', label: 'Help', icon: LifeBuoy },
  { path: 'log', label: 'Log', icon: ScrollText },
  { path: 'report', label: 'Report', icon: FileText },
]

/** Pinned to the bottom of the rail, apart from the destinations above. */
export const SETTINGS_TAB: { path: string; label: string; icon: LucideIcon } = { path: 'settings', label: 'Settings', icon: Settings }

/** What the shell hands its pages through <Outlet context>. */
export interface ShellContext {
  /** The latest data from the server (the top bar's "Updated …"). */
  lastRefresh: Date | null
}
