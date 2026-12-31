import { defineConfig, devices } from '@playwright/test'

/**
 * Tests in a real browser, against an Aegis that is already running. They add a few made-up agents
 * to it, so they are meant for a fresh one, as in CI.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.AEGIS_URL ?? 'http://localhost:8080',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      // Wide enough for all panels at once.
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 1000 },
      },
    },
  ],
})
