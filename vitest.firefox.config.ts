import { defineConfig } from 'vitest/config';

// The Firefox end-to-end tests in tests/firefox, run with Selenium. `npm run test:firefox`
// builds the extension first. Each test starts its own Firefox, so they take a while.
export default defineConfig({
  test: {
    include: ['tests/firefox/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
