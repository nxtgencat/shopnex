import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright against the running storefront. The app is expected on `STOREFRONT_URL` (default :4321); the API on :3000.
 * These specs are the flow evidence — the SSR contract, a guest COD purchase, the cart's edges, the account and the
 * responsive shells — and they read the sign-in code from the local mail sink, never from a fixture.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.STOREFRONT_URL ?? 'http://localhost:4321',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
})
