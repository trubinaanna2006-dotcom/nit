import { defineConfig, devices } from '@playwright/test'

const appUrl = 'http://127.0.0.1:5187'

export default defineConfig({
  testDir: './tests/browser',
  testMatch: '**/workspace.spec.js',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: appUrl, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5187 --strictPort',
    url: appUrl,
    env: { VITE_SUPABASE_URL: 'https://nit-test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_isolated' },
  },
})
