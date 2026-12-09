import { defineConfig, devices } from '@playwright/test'

const appBase = process.env.PLAYWRIGHT_PAGES === '1' ? '/nit/' : '/'
const appUrl = 'http://127.0.0.1:5187' + appBase

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './test-results/e2e',
  testMatch: '**/workspace.spec.js',
  reporter: 'list',
  use: { baseURL: appUrl, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5187 --strictPort --base ' + appBase,
    url: appUrl,
    env: { VITE_SUPABASE_URL: 'https://nit-test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_isolated' },
  },
})
