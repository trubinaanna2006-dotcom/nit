import { defineConfig, devices } from '@playwright/test'

const previewUrl = 'http://127.0.0.1:4187/nit/'
const smokeUrl = process.env.SMOKE_BASE_URL
const builtDist = process.env.SMOKE_LOCAL_DIST === '1'
const preview = 'npm run preview -- --mode pages --host 127.0.0.1 --port 4187 --strictPort'

export default defineConfig({
  testDir: './tests/browser',
  outputDir: './test-results/smoke',
  testMatch: '**/smoke.spec.js',
  reporter: 'list',
  retries: smokeUrl && process.env.CI ? 2 : 0,
  use: { ...devices['Desktop Chrome'], baseURL: smokeUrl || previewUrl, trace: 'retain-on-failure' },
  ...(smokeUrl ? {} : {
    webServer: {
      command: builtDist ? preview
        : 'npm run build:pages -- --outDir build/playwright-smoke && ' + preview + ' --outDir build/playwright-smoke',
      url: previewUrl,
      env: { VITE_SUPABASE_URL: 'https://nit-test.invalid', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_isolated' },
    },
  }),
})
