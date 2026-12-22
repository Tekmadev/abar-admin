import { defineConfig, devices } from '@playwright/test';

import { STAND_IN } from './e2e/stand-in.ts';

// Runs against a production build (`pnpm build` first) and a stand-in for Supabase.
const port = 3101;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'phone-390-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'phone-360-chromium', use: { ...devices['Galaxy S8'] } },
    {
      name: 'desktop-1280-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: 'node e2e/stand-in.ts',
      url: `${STAND_IN.url}/health`,
      reuseExistingServer: !isCI,
    },
    {
      command: `pnpm exec next start --port ${port}`,
      env: { SUPABASE_URL: STAND_IN.url, SUPABASE_PUBLISHABLE_KEY: STAND_IN.key },
      url: `http://localhost:${port}/sign-in`,
      reuseExistingServer: !isCI,
    },
  ],
});
