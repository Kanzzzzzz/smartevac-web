# SmartEvac Command Center (web)

Browser dashboard for MDRRMO Janiuay commanders. It reads the same Supabase
project as the mobile app (`../smartevac-mobile`).

Current slice: sign-in, the admin's name and role (from `admin_profiles`), an
Overview map of Poblacion's road segments and every designated shelter where a
click selects one segment and changes its status, a Roads tab listing named
roads segment by segment, a Centers tab for every evacuation center's status,
occupancy and shelter designation, a Log tab for the audit trail, and an Alerts tab where a
commander sets the municipality-wide active disaster.

## Setup

```
npm install
cp .env.example .env.local   # then fill in the URL and the anon key
npm run dev
```

`.env.local` holds only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` and is
gitignored. Everything prefixed `VITE_` ends up in the browser bundle, so the
**service_role key must never be used in this project**. `supabaseClient.ts`
refuses to start if it is given one.

Sign-in needs a Supabase Auth user **and** a matching `admin_profiles` row
(`admin_id` = the auth user's id). A signed-in user with no profile row sees a
"No admin profile" message instead of the dashboard.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Type-check, then production build to `dist/` |
| `npm run typecheck` | `tsc -b` only |
| `npm run lint` | oxlint |
| `npm test` | Vitest: WCAG contrast for every token pair in both themes, the design-system checks (no arbitrary values, 4px spacing only, no raw palette colors), the residents' banner preview, and the arrival-alert triggers |
| `npm run gen:types` | Regenerate `src/lib/database.types.ts` from the live schema (uses the Supabase CLI login in `../smartevac-mobile`) |

## Database schema

The schema's source of truth is the migration history in
`../smartevac-mobile/supabase/migrations/` (the Supabase project is linked
there). `20260924000000_baseline.sql` captures production as it stood before
migrations existed; it was generated from the live catalog and is recorded as
applied remotely, so it never runs against production again.

Every schema change (table, view, function, policy, grant, index) goes in a
new migration file there and is recorded in the remote history (for example
`supabase db push`, or apply it and run `supabase migration repair <version>
--status applied`). Do not change the schema only in the SQL Editor. After a
change, run `npm run gen:types` here.

## Design system

`DESIGN.md` holds the palette, type, spacing, radius and elevation scales, the
layout concept and the principles; `src/theme/tokens.ts` holds the values. The
Tailwind theme is built from those tokens and *replaces* Tailwind's own colors,
font sizes, radii, shadows and padding/margin/gap scales, so an off-system class
(`slate-500`, `p-2.5`, `rounded-lg`) produces no CSS. Shared pieces live in
`src/components/ui/` (Button, Panel, Stat, Skeleton, EmptyState, ErrorState,
RetryBanner, DataBar, Ring, SegmentedBar, SummaryStrip, RelativeTime, Page and PageHeader). When a new text/ground
combination is added, add its pair to `CONTRAST_PAIRS` or `npm test` fails.

## Layout

```
src/lib/supabaseClient.ts   the only Supabase client
src/lib/database.types.ts   generated from the database; do not edit by hand
src/lib/types.ts            Node, EvacuationCenter, AdminProfile,
                            MapRoadSegment, MapEvacuationCenter (compile-time
                            checked against the generated types)
src/lib/segments.ts         SegmentRow, the named-roads query, way grouping and
                            numbering, and the one set_segment_status call
src/lib/useAdminAction.tsx  the one confirm -> RPC -> feedback -> refresh flow,
                            behind Roads, the map and Centers
src/lib/useSegmentStatusChange.tsx  segment status changes on top of it
src/lib/useFireMarkerActions.tsx    fire marker Clear / Notify on top of it (Alerts, Overview drawer)
src/lib/useDisasterState.ts the shell's active-hazard read (top bar, rail marker)
src/lib/useActiveFireCount.ts the top bar's fire count: one head-only count, re-run on ledger events
src/lib/preferences.ts, usePreference.ts  per-device preferences: one versioned record, validated, synced across tabs (tested)
src/lib/timeFormat.ts, useTimeFormat.ts   every time on screen: en-PH, Asia/Manila, 12/24-hour (tested)
src/lib/permissions.ts      the Settings roles table, checked against the migrations by a test
src/lib/diagnostics.ts      Copy diagnostics text: host only, scrubbed of keys, tokens and emails (tested)
src/lib/useTheme.ts         Appearance: Light default, Dark, System; index.html applies it before paint
src/theme/statusCss.ts      status colors on the page through the theme's CSS variables
src/theme/mapStyles.ts      basemaps: Standard (Liberty), Night (Liberty recolored), Satellite (EOX Sentinel-2) (tested)
src/lib/satelliteImagery.ts Satellite imagery: Esri World Imagery with VITE_ARCGIS_API_KEY (checked once), else Sentinel-2
src/theme/mapPalette.ts     our layers' colors per map style (the map style is separate from the app theme)
src/lib/csv.ts, download.ts the Report's CSV files: BOM, quoting, formula-safe cells (tested)
src/lib/logText.ts          audit entries as plain text (Recent activity, Report, CSV)
src/lib/arrivals.ts         when a toast/chime fires: live only, never first load, catch-up or own actions (tested)
src/lib/useArrivalAlerts.ts, chime.ts  arrival toasts, the tab-title count, the throttled WebAudio chime
src/lib/residentBanner.ts   the residents' home banner for a state (mirrors the mobile app), for Alerts
src/lib/shelter.ts          "Shelter" / "Not a designated shelter" wording
src/lib/centers.ts          Centers tab query + set_center_shelter / set_center_status /
                            adjust_center_occupancy calls
src/lib/admins.ts           admin display names for "last updated by"
src/lib/disaster.ts         active disaster: hazards, levels, labels/icons, the
                            query and the set_active_disaster call
src/lib/incidents.ts        fire markers: label, active-marker query, and the
                            place_incident_marker / clear_incident_marker calls
src/lib/log.ts              Log tab query: cursor-paged log_entries; the latest 8 for the drawer
src/lib/logActions.ts       readable names for the audit log's action codes
src/lib/pagination.ts       fetchAllPages, for reads that can pass the row cap
src/lib/mapData.ts          Overview queries
src/lib/geojson.ts          rows -> GeoJSON (the only place lat/lng becomes [lng, lat])
src/lib/statusIcon.ts       shared shape/glyph vocabulary a status style is built from
src/lib/centerStatus.ts     open/full/closed: label, color, icon shape
src/lib/roadStatus.ts       open/blocked/flooded/damaged: label, color, icon shape
src/auth/                   session context, protected route, login form
src/pages/                  Login, DashboardShell, Overview, Roads, Centers, Alerts, Help, Log, Report, Settings, ComingSoon
src/components/NavRail.tsx, TopBar.tsx  the shell: 64px rail (overlay when expanded), 56px top bar
src/components/Toasts.tsx   arrival toasts (bottom right, View / Dismiss)
src/components/BrandMark.tsx, CommanderOnly.tsx  the shield mark; the "Commander only" tag
src/components/MapView.tsx  MapLibre map (OpenFreeMap tiles, no API key)
src/components/AttentionDrawer.tsx, RecentActivity.tsx, MapLegend.tsx  the Overview's floating panels
src/components/ConfirmDialog.tsx  yes/no confirm for a consequential admin action
src/components/ShelterBadge.tsx   the Centers tab's one shelter badge
src/components/SegmentPanel.tsx   the map's selected-segment panel
src/components/SegmentStatusSelect.tsx, SegmentLastUpdated.tsx, FeedbackBanner.tsx
                            shared by the list and the map panel
```

## Things that are easy to get wrong

- **The map reads two purpose-built views, not the base tables.**
  `map_road_segments` already applies the `source_node_id < target_node_id`
  dedup (each segment is stored once per direction in `edges`) and joins in
  each endpoint's lat/lng; `map_evacuation_centers` joins in each center's
  node lat/lng the same way. `loadMapData` is one `select('*')` per view, no
  pagination, no client-side node lookup. This replaced an earlier version
  that queried the `edges_in_scope` view directly (since dropped, in migration
  `20260925135526`): PostgREST cannot compare two
  columns to each other, so `.lt('source_node_id', 'target_node_id')` would
  have compared against the literal text and matched every row, and the app
  had to page through all 1,972 in-scope edges and dedup them in the browser.
  If `map_road_segments` ever needs to return more than 1,000 rows (Supabase's
  default page size), `fetchInScopeRoadSegments` will need pagination added
  back, the same way `map_evacuation_centers` would if the number of centers
  ever grew past that.
- **`unplaced` should always be empty.** Both views join to `nodes`, whose
  `latitude`/`longitude` are `NOT NULL`, so every row they return already has
  usable coordinates. `roadSegmentsToGeoJSON`/`evacuationCentersToGeoJSON`
  still check for nulls (Postgres reports every view column as nullable) and
  the Overview page still surfaces anything that lands in `unplaced` — if that
  ever fires, it means the view's join guarantee broke, not that scope
  filtering needs revisiting.
- **Coordinate order.** MapLibre and GeoJSON use `[lng, lat]`, while the rest of
  the project uses lat, lng.
- **MapLibre 6 worker.** `MapView.tsx` passes Vite's bundled worker URL to
  `setWorkerUrl`. Without that, the map fails with "Worker failed to load".
- **Status is never shown by color alone.** Each status also has a label and an
  icon shape, drawn from the shared vocabulary in `statusIcon.ts`: centers are
  open ✓ circle, full ! diamond, closed ✕ square; roads are open ✓ circle,
  blocked ✕ square, flooded ! triangle, damaged ! diamond.
- **Status belongs to a segment, not a road.** A segment is one edge between
  two nodes, keyed by `segment_id` = `"<source_node_id>|<target_node_id>"`
  (in the view's canonical `source < target` order). `set_segment_status`
  normalizes whatever it is sent to that order before using it, so a caller
  may give the two nodes either way round and still hit the row the view
  reads; it rejects anything that is not exactly two ids around one `|`.
  A named way has many
  segments (San Pedro Street has 5; one way has 327), and unnamed roads have
  segments too. Every change calls `set_segment_status(p_segment_id, p_status)`
  with exactly one `segment_id`: the Roads list per row, the map per click.
  Nothing ever expands a change to the rest of a way.
- **"Unnamed" means `road_name is null`, not `way_id is null`.** Every current
  segment has a `way_id` (OSM ways always have ids); 17,163 have no name. The
  Roads list filters `road_name is not null` (208 in-scope segments on 37
  roads); the map draws all 986 in-scope segments, named or not.
- **"Segment N of M" is position along the way.** Edge ids were assigned
  walking each way from one end, so ordering by `edge_id` is ordering along
  the road (checked: every consecutive pair shares a node). Numbering is over
  the whole way, so it does not change when the out-of-scope toggle does.
- **Open segments have no status row.** `segment_status` only holds non-open
  segments; `set_segment_status` deletes the row on reopen. So an open
  segment shows "No active change on record" even right after an admin
  reopened it; the audit log (`admin_updates`) still has who and when.
- **The server does the work.** `set_segment_status` writes `segment_status`,
  bumps `ledger_meta.current_version` and inserts the `admin_updates` row
  atomically. The app never replicates that; after a change it reloads from
  the server. The RPC checks `auth.uid()`, so there is no session-less write
  path; there is deliberately no role check beyond that in this slice.
- **Confirm before anything but "open."** `needsConfirmation` gates
  blocked/flooded/damaged behind `ConfirmDialog`, like the mobile app.
  Reopening applies immediately.
- **Map click resolution.** An invisible 16px-wide line under each road is the
  click target; when several segments are under the cursor (an intersection),
  the one nearest the click in screen pixels wins. Open roads are slate, not
  blue: blue is "flooded". Non-open segments also get a status icon at their
  midpoint, so status is never carried by line color alone.
- **Center rules live in the database, not the page.** `set_center_status`
  and `adjust_center_occupancy` (migration `20260925142539`) apply the same
  rules as the mobile app: occupancy is clamped to 0..capacity; reaching
  capacity makes a center Full and dropping below reopens it; Closed is never
  changed automatically; and a center at capacity cannot be set to Open (it
  stays Full). An occupancy change that flips the status writes two audit
  rows, `CENTER_OCCUPANCY_CHANGED` and `CENTER_AUTO_STATUS`, under one ledger
  version. A request that changes nothing writes no audit row. Only signed-in
  admins (a row in `admin_profiles`) can call either; `anon` cannot.
  `set_segment_status` has the identical check (migration `20260925152616`),
  so all three answer a signed-in non-admin with `Not an admin`.
- **Occupancy is sent as a delta.** The Centers tab takes a new total and
  sends `new - current`, so if another admin changed the count meanwhile, the
  delta lands on their value. The page always reports what the server did,
  including clamping. Only closing a center asks for confirmation.
- **Out-of-scope items are hidden, never dropped.** Roads, Centers and the
  Overview map's center markers all load everything and show only the
  Poblacion scope by default; the shared `ScopeToggle` ("Show N … outside
  Poblacion scope") reveals the rest.
- **The audit log is paged by cursor, not offset.** `fetchLogPage` reads
  `log_entries` 50 rows at a time ordered by `(timestamp, update_id)` and asks
  for rows older than the last one shown. An offset would shift every time an
  admin acts while someone is reading, repeating rows on "Load more"; and
  `update_id` breaks ties because rows written in one transaction (an
  occupancy change and its automatic status row) share a timestamp. Action
  codes not listed in `logActions.ts` are shown raw on purpose.
- **`log_entries` is `security_invoker`** (migration `20260925175252`), so
  the RLS on `admin_updates` and `admin_profiles` applies through it. It was
  first created as an ordinary view, which let the anon key read the whole
  audit log.
- **Admin-only means an `admin_profiles` row, checked by the database.**
  `is_admin()` (migration `20261001094919`) is what the policies on
  `admin_updates` and `admin_profiles` call, so a signed-in account with no
  admin profile reads nothing from them or from `log_entries`, and the web app
  shows the "No admin profile" lock. `evacuation_centers` has no write policy
  at all: centers change only through `set_center_status` and
  `adjust_center_occupancy`, as segments change only through
  `set_segment_status`. The policies are `to authenticated` on purpose;
  `anon` cannot execute `is_admin()`, and a policy that evaluated it for `anon`
  would error instead of returning no rows.
- **The API roles cannot write any table.** After migration `20261001101030`,
  `anon` and `authenticated` hold only read-style privileges on everything in
  `public`: no INSERT, UPDATE, DELETE or TRUNCATE on any table or view, and no
  write policies either (the last one, "admins insert audit log", let any
  signed-in user forge audit rows). Row level security is no longer the only
  guard. Every change goes through `set_segment_status`, `set_center_status` or
  `adjust_center_occupancy`: they are `SECURITY DEFINER` and owned by
  `postgres`, so they never needed those privileges, and they write the audit
  rows themselves. A direct write from the browser now fails with
  `42501 permission denied for table …`.
- **New tables start read-only for the API roles.** The migration also
  changed the default privileges of `postgres` (the role migrations run as) in
  `public`. Two things are deliberately not covered: defaults owned by
  `supabase_admin` (`postgres` is not a member of that role and Postgres
  refuses the change with `42501`; they only apply to objects `supabase_admin`
  itself creates, which migrations never do), and the default grants on
  sequences and functions. New tables still get SELECT, so **turn on row level
  security for every new table** and give it a read policy only if it should be
  readable.
- **The active disaster reaches no phone yet.** `disaster_state` (migration
  `20261001104225`) is one row: `hazard_type` (none / typhoon / earthquake /
  fire), `level` (normal / advisory / warning / evacuate), an optional message
  (up to 500 characters), and who set it when. Anyone can read it, anonymous
  included, because residents' phones will need it; nobody writes it directly.
  `set_active_disaster` is the only way to change it and only a **commander**
  may call it (other admins get "Only a commander can change the active
  disaster (your role is …)"). `none` must be paired with `normal`; a hazard at
  `normal` is allowed. Each change bumps the ledger and writes an
  audit row (`target_type` `disaster`, values `hazard/level`); a message-only
  change is `DISASTER_MESSAGE_CHANGED` and the message text itself is not in
  the audit log. The mobile app does not read any of this yet: phones will
  apply it when sync exists, and the Alerts tab says so.
- **A center is a designated shelter or it is not.** `evacuation_centers.is_shelter`
  (default true) is the only per-center hazard flag. Migration
  `20261001234500` renamed it from `serves_typhoon`, keeping every value (3
  places are not shelters: Janiuay Pilot Elementary School, Janiuay Plaza,
  Saint Julian Academy), and dropped `serves_earthquake`; the typhoon /
  earthquake split of migration `20261001134831` is gone. Do not confuse it
  with `nodes.is_shelter`, which marks the road-graph node a center sits on.
  Only a commander can change it, through `set_center_shelter(p_center_id,
  p_is_shelter)` (other admins get "Only a commander can change whether a
  center is a shelter (your role is …)"); a change bumps the ledger and writes
  `CENTER_SHELTER_CHANGED` with `shelter` / `not_shelter`, and a request that
  changes nothing writes nothing. On the Centers tab each center has one badge;
  non-shelters sit in a collapsed "Not designated shelters" section without
  occupancy controls, and commanders get a "Designate as shelter…" / "Remove
  shelter designation…" button that always asks first. The Overview map draws
  only shelters (the drawer's shelter capacity section says how many centers it leaves out). Old
  `CENTER_SUITABILITY_CHANGED` rows from the retired `set_place_suitability`
  stay in the audit log and the Log tab shows them as "What the place serves
  changed (old system)". `disaster_state` still has earthquake and fire: they
  are advisory hazards, not a property of a place. `seed.sql` does not set the
  flag, so a local `supabase db reset` makes every center a shelter.
- **Fire markers are display only.** `incident_markers` (migration
  `20261001144448`) holds points where an admin reported a fire: latitude,
  longitude, an optional note (up to 500 characters), `active`, and who
  created and cleared it when. `hazard_type` can only be `fire` for now.
  Anyone can read it, anonymous included; nobody writes it directly. Any admin
  (not only commanders) can call `place_incident_marker` and
  `clear_incident_marker`; each bumps the ledger and writes an audit row
  (`target_type` `incident`: `INCIDENT_MARKER_PLACED` with `fire at lat, lng`,
  `INCIDENT_MARKER_CLEARED` with `active` → `cleared`). Clearing keeps the row
  as history, and clearing an already-cleared marker changes nothing. Markers
  are independent of `disaster_state`, so a fire during a typhoon is fine, and
  **nothing about routing reads them**. On the Overview, "Mark fire location"
  switches map clicks to picking a spot (segments and centers are not
  selected), then a note and a confirm dialog; the Alerts tab lists active
  markers with Clear (no confirm: it is the back-to-normal direction). The
  mobile app does not show them yet.
