import { ON_STATUS_CSS, OUTLINE_CSS, statusCss } from '../theme/statusCss'
import { GLYPH_PATHS, ICON_VIEWBOX, SHAPE_PATHS, type StatusStyle } from '../lib/statusIcon'

/** The same icon the map draws, as inline SVG, in the theme's status colors. Decorative: pair it with the label. */
export function StatusIcon({ style, size = 20 }: { style: StatusStyle; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${ICON_VIEWBOX} ${ICON_VIEWBOX}`}
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={SHAPE_PATHS[style.shape]} style={{ fill: statusCss(style.color), stroke: OUTLINE_CSS }} strokeWidth={1.5} />
      <path
        d={GLYPH_PATHS[style.glyph]}
        fill="none"
        style={{ stroke: ON_STATUS_CSS }}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
