# SmartEvac command center: design system

An operations console for MDRRMO staff, read under stress on a 1366×768 laptop or a wall
display. It answers, in order: what is happening and what needs me now, where it is, then
details. Source of truth for values: `src/theme/tokens.ts` (Tailwind theme + CSS variables).

## Color

Interface colors carry no meaning. Light by default; Dark/System in Settings > Appearance (set before paint).

| Token         | Light     | Dark      | Use                                                        |
| ------------- | --------- | --------- | ---------------------------------------------------------- |
| `canvas`      | `#E9ECE7` | `#111618` | Page and rail ground (Survey)                              |
| `surface`     | `#FBFCFA` | `#192023` | Panels, tables, dialogs, top bar; icon outlines (Sheet)    |
| `sunken`      | `#E0E5DF` | `#232B2F` | Table headers, selected choices, skeletons                 |
| `ink`         | `#1A1F21` | `#E7ECEA` | Text, primary buttons, active nav pill (Basalt)            |
| `ink-muted`   | `#4D5759` | `#A9B3B1` | Secondary text, meta (Lichen)                              |
| `line-strong` | `#737D78` | `#7D898C` | Control borders, 3:1; `line` (`#D2D8D1` / `#2E373B`) decorative |
| `accent`      | `#00707F` | `#4CC3D2` | Focus ring only, never a fill (Signal)                     |
| `on-status`   | `#FFFFFF` | `#111618` | Glyphs and counts on a status fill                         |

Status colors keep one meaning in both themes and always come with an icon shape and a label;
dark variants are lighter so labels read on dark grounds, with dark tints (`status-*-bg`):

| Status (meanings)                       | Light     | Dark      |
| --------------------------------------- | --------- | --------- |
| open / normal / resolved                | `#0B6B3A` | `#5CCB8A` |
| full / warning / acknowledged           | `#8A4B00` | `#EFB54A` |
| blocked / evacuate / new                | `#A51D1D` | `#FF8C82` |
| flooded / advisory / responding         | `#0B4F9C` | `#80B6FF` |
| damaged                                 | `#5B3FA8` | `#C3AAFF` |
| closed / cancelled                      | `#454F59` | `#AEB8C2` |
| help request                            | `#9D174D` | `#FF86B6` |

Styles name a status by its light hex; components draw it through `statusCss()` (the theme's
CSS variable). `tests/contrast.test.ts` checks every pair in use in both themes (4.5:1 text, 3:1
UI). Print always uses the light set: paper is white. The **map style** is its own preference,
not the theme (Settings > Map, or the map toolbar): Standard (OpenFreeMap Liberty), Night (Liberty
recolored blue-grey like Google's dark map, barangay names brightest) and Satellite (Esri World
Imagery with `VITE_ARCGIS_API_KEY`, else Sentinel-2 at 10 m; Liberty's names in white on top);
`src/theme/mapStyles.ts`, tested. `mapPalette(style)` recolors our layers per basemap, never
dims them; shapes and glyphs keep blocked, flooded, damaged, shelter, fire and SOS apart.

## Type

Atkinson Hyperlegible Next (400 to 700) for everything, Atkinson Hyperlegible Mono for
coordinates, IDs and codes; self-hosted, `font-display: swap`, numbers `tabular-nums`. Steps:
`text-xs` 12/16 meta, `text-sm` 14/20 most UI, `text-base` 16/24 messages, `text-lg` 20/28
section titles, `text-xl` 24/32 page titles, `text-2xl` 32/36 figures only. Sentence case; no
uppercase eyebrows or letter-spaced labels.

## Space, radius, elevation

- Spacing: 4, 8, 12, 16, 24, 32, 48 (`1 2 3 4 6 8 12`), in rem like type, so Text size scales both.
- Radius: `control` 6px (buttons, inputs, chips), `panel` 10px (panels, dialogs),
  `full` (status badges, counts, the rail's active pill and the Legend pill only).
  Page cards and tables never get a shadow, not even for emphasis.
- Elevation: flat panels use a 1px `line` border and no shadow. `raised` is for things
  floating over the map (toolbar, panels, drawer, banners); `overlay` is for the expanded
  rail, dialogs and popups.
- Controls: 32px (`h-8`) dense, 40px (`h-10`) default. Focus: 2px Signal ring, 2px offset.

## Layout

- **Rail.** Reserves 64px, never more; Settings (gear) is pinned to its bottom below a rule. The
  232px expanded state is an overlay (transform and opacity, 200ms, none under reduced motion). Hover opens after 120ms, closes 250ms after
  leaving; keyboard focus opens it, Esc or focus leaving closes it; a menu button toggles it on
  touch. Labels stay in the DOM. Active page: filled ink pill plus `aria-current`. Help's count
  and Alerts' level icon stay visible collapsed. Hidden overflow is `pointer-events-none`.
- **Top bar (56px)** on every page: Live and "Updated…" left; hazard and level centered (calm
  "No active alert"; tint only at Warning and Evacuate) with chips for new help requests and
  active fires above zero (a size container: narrow, they read "2 new", "1 fire" and "Set … ago"
  hides); name, role, Sign out right. The
  fire count is one head-only count of active `incident_markers`, re-run on ledger events.
- **Overview: the map fills everything** right of the rail, below the top bar. All else floats
  at a 12px inset and 12px gaps: the toolbar row, then three tracks that cannot overlap (320px
  left column with the selection panel and the Legend pill, the banner track, the right gutter
  with zoom controls and drawer tab). The **attention drawer** (340px, opens on click, Esc
  closes, `inert` while closed, remembered per browser, open by default at ≥1600px) holds new
  help by waiting time, active fires, shelter capacity, closures, help by status and the latest
  8 audit entries; MapLibre's right controls shift beside it. **Focus map** hides every panel
  except the zoom controls; server banners stay. Map sources are made once and updated with
  `setData`; inputs keep their identity while their content is unchanged.

## Pages

Every non-map page is `Page` + `PageHeader` (`src/components/ui/PageHeader.tsx`): 24px gutters,
24px between tiers, and a width that suits the data: `narrow` 48rem (single forms), `medium`
64rem (Centers), `wide` 90rem (Help, Alerts, Roads, Log). The header is the title, one line on what
the page is for, and Reload (quiet). The scroller is `relative`, so `sr-only` inputs scroll with
it and focusing one never scrolls the shell. Tiers, top to bottom:

| Page    | 1. Needs action now                     | 2. Main content                         | 3. Details                     |
| ------- | --------------------------------------- | --------------------------------------- | ------------------------------ |
| Help    | Status strip (counts + bar)             | Board: New, Acknowledged, Responding    | Closed requests, folded        |
| Alerts  | In force now + what residents see; fires | Commander controls: change, notify     | Rate limit, sync notes         |
| Centers | Shelter totals: ring, open/full/closed  | Designated shelters with capacity bars  | Non-shelters, folded           |
| Roads   | Status strip (open/blocked/…)           | Search, then the segment table          | Last updated, OSM ids          |
| Log     | Sticky filters                          | Entries grouped by day (sticky headings) | Load more (cursor paging)     |

- **Help**: longest-waiting first per column (heavier type, stronger border, "Waiting longest",
  clock icon + "Waiting 12 min"); no alarm tints; the one primary is that request's first action.
- **Alerts**: 3:2 workspace from 1280px. Left: state in force, then the form beside its live
  "After saving" banner (`residentBanner()`, mirrors the mobile app). Right: fires, Send
  notification (not sticky). "Commander only" tags; "Notify phones" starts unchecked.
- **Login**: brand, who it is for, what it does, the sign-in card, faint `line` contours.
- **Long lists** (Roads, Log, closed help) are `div` ARIA tables (`content-visibility` skips
  table rows): each row group is `.cv-auto` with `contain-intrinsic-size` at its real height.

## States (every page)

Skeletons repeat the final geometry (same rows, same heights, the usual empty case where the
count is unknown), so nothing shifts. Empty states say what will appear and where it comes from
("New requests from residents' phones appear here live"). No data: an error with Try again. A
failed background refresh keeps the last data under a stale banner with Try again.

## Principles

1. **Three tiers, one primary action.** Needs-action first, then the map or main content, then
   details, ranked by size, weight and position. At most one ink-filled button per screen.
2. **Color is for status**, always with an icon shape and a label. Chrome stays neutral.
3. **Calm until it matters.** Quiet states are untinted; tint and weight go to decisions.
4. **Deliberate, honest actions.** Consequential changes ask first (Cancel focused), are
   commander-gated where the database is, and show only the server's own result.
5. **Plain words, one name per action** ("Set active disaster…", "Active disaster set"). Errors
   say what happened and what to do next.

## Settings and preferences

Settings (48rem): Appearance, Alerts and sound, Display, Map (device only), Reset, Account, System
status, roles table. Preferences: `usePreference` only (one versioned, validated localStorage
record, synced across tabs); defaults never from the OS. Times: `timeFormat.ts` (en-PH, Manila).

## Report and print

Report (rail, after Log; 64rem) is a snapshot (Refresh takes a new one) of the loaders the app
already has. Help requests appear as counts only. Print: `data-print="hide"` (rail, top bar,
toasts) and `"flow"` (shell, main, scroller) give white paper, the whole page, a page break per
`.report-section`, and exact dated times (`ReportTime`). CSV (`src/lib/csv.ts`, tested): BOM,
CRLF, RFC 4180 quoting, cells starting `= + - @`, tab or CR get a leading apostrophe.

## Arrival alerts

A new help request, or a fire marker another admin placed, raises a toast (bottom right, stays
until dismissed or viewed, "View" goes to Help or Alerts) and counts in the tab title: "(2)
SmartEvac · Help" = new requests + unread fire toasts. Only Realtime changes and the fallback
poll announce; the first load, a reconnect catch-up, Reload and the admin's own actions never do
(`src/lib/arrivals.ts`, tested). "Sound alerts" (Settings) is off by default; turning it on, or
"Play sample", plays the WebAudio chime, at most one per 10 seconds.
