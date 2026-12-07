import { defineConfig, devices } from '@playwright/test'

const previewUrl = 'http://127.0.0.1:4187'
const smokeUrl = process.env.SMOKE_BASE_URL

export default defineConfig({
  testDir: './tests/browser',
  testMatch: '**/smoke.spec.js',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: smokeUrl || previewUrl, trace: 'retain-on-failure' },
  ...(smokeUrl ? {} : {
    webServer: {
      command: 'npm run build -- --outDir build/playwright-smoke && npm run preview -- --outDir build/playwright-smoke --host 127.0.0.1 --port 4187 --strictPort',
      url: previewUrl,
      env: { VITE_SUPABASE_URL: 'https://nit-test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_isolated' },
    },
  }),
})
