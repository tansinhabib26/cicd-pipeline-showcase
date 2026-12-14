import { defineConfig, devices } from '@playwright/test';

// End-to-end smoke tests. By default they start the built app locally; in CI
// they run against the Docker image instead (BASE_URL points at the container).
const baseURL = process.env.BASE_URL ?? 'http://localhost:8080';

export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'off', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: 'npm run build && npm start', url: `${baseURL}/healthz`, reuseExistingServer: true },
});
