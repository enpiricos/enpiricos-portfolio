import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

// `bun x --bun playwright test` makes process.execPath the actual Bun binary,
// including Windows installations where `bun` is absent from PATH.
const runtime = process.env.E2E_BUN_PATH || process.execPath;
const port = Number(process.env.E2E_PORT || 4178);

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  outputDir: './tests/.artifacts/results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 2,
  // End-to-end flows include multiple navigations; each assertion stays at 5s.
  timeout: 60_000,
  expect: { timeout: 5_000 },
  reporter: [['list'], ['json', { outputFile: './tests/.artifacts/report.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `"${runtime}" "${resolve('node_modules/vite/bin/vite.js')}" --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    // Never attach to a developer server that may have real Supabase env vars.
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      VITE_SUPABASE_URL: 'https://portfolio-test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'fake-key',
    },
  },
});
