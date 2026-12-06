import { defineConfig } from '@playwright/test';

// Runs the built Chrome extension in Playwright's Chromium. `npm run test:e2e` builds it first.
// Playwright's Firefox can't load extensions, so the Firefox tests in tests/firefox use Selenium.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
