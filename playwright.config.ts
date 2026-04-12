import { defineConfig, devices } from '@playwright/test';
import { LoginPage } from './tests/page-objects/LoginPage';
import { it } from 'node:test';

export default defineConfig({
  // Base directory for all test files
  testDir: './tests',

  // Run tests in files in parallel within each tier
  fullyParallel: false,

  // Fail the build on CI if test.only is left in source
  forbidOnly: !!process.env.CI,

  // Retry once on CI only — not locally
  retries: process.env.CI ? 1 : 0,

  // Single worker on CI for stability, parallel locally
  workers: process.env.CI ? 1 : 1,

  // Reporter: HTML for local review, line for CI
  reporter: process.env.CI ? 'line' : 'html',

  use: {
    // Base URL for UI tests — reads from environment variable
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    headless: true,
    // Capture trace on first retry only — aids debugging without overhead
    trace: 'on-first-retry',

    // Screenshot on failure only
    screenshot: 'only-on-failure',

    // Video on retry only
    video: 'on-first-retry',
  },

  // Test timeout by tier
  timeout: 60_000,

  // Expect timeout for assertions
  expect: {
    timeout: 10_000,
  },

  // Single browser — Chromium only for this submission
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Tier execution order via grep tags
  // Run with: npx playwright test --grep @smoke
  //           npx playwright test --grep @api
  //           npx playwright test --grep @e2e
});
