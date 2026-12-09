import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function validatePagesEnv(env) {
  const url = URL.parse(env.VITE_SUPABASE_URL?.trim() ?? '')
  if (url?.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' ||
      url.search || url.hash) {
    throw new Error('Для GitHub Pages укажите VITE_SUPABASE_URL — HTTPS URL проекта Supabase.')
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '')) {
    throw new Error('Для GitHub Pages укажите VITE_SUPABASE_PUBLISHABLE_KEY — публичный ключ Supabase.')
  }
}

export default defineConfig(({ command, mode }) => {
  const pages = mode === 'pages'
  if (pages && command === 'build') validatePagesEnv(loadEnv(mode, process.cwd(), 'VITE_'))

  return {
    base: pages ? '/nit/' : '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  }
})
