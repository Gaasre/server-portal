import { defineConfig, devices } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

/** End-to-end flows against a running portal, such as the Docker image in CI. Start it fresh: the flows set it up. */
export default defineConfig({
  testDir: '.',
  outputDir: 'test-results',
  timeout: 30_000,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    colorScheme: 'dark',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
