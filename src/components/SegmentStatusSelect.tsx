import { ROAD_STATUSES, roadStatusStyle, type RoadStatus } from '../lib/roadStatus'
import { StatusSelect } from './StatusSelect'

const ROAD_OPTIONS = ROAD_STATUSES.map((value) => ({ value, label: roadStatusStyle(value).label }))

/** Status picker for one road segment. Used by both the Roads list and the map's selection panel. */
export function SegmentStatusSelect(props: {
  id: string
  /** Accessible name, e.g. "Change status for Locsin Street, segment 2 of 3". */
  label: string
  status: string
  disabled: boolean
  onChange: (next: RoadStatus) => void
}) {
  return <StatusSelect {...props} options={ROAD_OPTIONS} />
}
