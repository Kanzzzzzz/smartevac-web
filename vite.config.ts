import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // MapLibre starts its worker as a module worker (see MapView.tsx).
  worker: { format: 'es' },
  // The web build version shown on Settings > System status: package version plus build time.
  define: {
    __APP_BUILD__: JSON.stringify(`${version} (built ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`),
  },
})
