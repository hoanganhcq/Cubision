import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  ...(process.env.BACKUP_BENCH ? { testMatch: '**/transfer.bench.ts' } : {}),
  testIgnore: process.env.PREVIEW_BUILD
    ? []
    : ['**/production.spec.ts', '**/update.spec.ts'],
  fullyParallel: true,
  workers: 3,
  expect: { timeout: 12000 },
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    ...(process.env.CROSS_BROWSER
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
          {
            name: 'tablet-webkit',
            testMatch: '**/cat-pet.spec.ts',
            use: { ...devices['iPad Pro 11'] },
          },
        ]
      : []),
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: process.env.PREVIEW_BUILD
      ? 'pnpm preview --port 4173 --strictPort'
      : 'pnpm dev --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
