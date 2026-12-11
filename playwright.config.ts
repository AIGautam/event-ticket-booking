import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3100', ...devices['Desktop Chrome'] },
  webServer: { command: 'node scripts/e2e-server.mjs', url: 'http://localhost:3100', reuseExistingServer: false },
});
