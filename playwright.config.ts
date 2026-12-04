import { defineConfig, devices } from '@playwright/test';

// E2E for the demo shop: a real browser signs in and edits by hand (PRD 5.10). Run `npm run build` first. The server
// uses a throwaway state folder and a test-only account made by scripts/e2e-pelayan.mjs; no real credential is involved.
const PORT = Number(process.env.E2E_PORT ?? 3417);

export default defineConfig({
  testDir: 'test/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'list' : 'dot',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: "node scripts/e2e-pelayan.mjs",
    url: `http://localhost:${PORT}/healthz`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { PORT: String(PORT) },
  },
});
