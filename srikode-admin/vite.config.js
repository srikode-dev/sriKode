import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { getAppVersion } from './appVersion.mjs'

// https://vite.dev/config/
export default defineConfig(async () => {
  const app = await getAppVersion()
  return {
    plugins: [react(), tailwindcss()],
    define: {
      // Shown in the sidebar; changes with every deployment
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(app),
    },
  }
})
