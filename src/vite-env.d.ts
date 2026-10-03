/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** ArcGIS Location Platform key for the Satellite map; without it Sentinel-2 is used. */
  readonly VITE_ARCGIS_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** "0.0.0 (built 2026-10-03 04:00 UTC)", injected by vite.config.ts. */
declare const __APP_BUILD__: string
