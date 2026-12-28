import { defineConfig } from '@playwright/test'

// PAGE_URL points the browser tests at a deployed site instead of a local build.
const deployed = process.env.PAGE_URL
const local = 'http://localhost:4173/'

export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: process.env.CI ? 180_000 : 45_000,
  reporter: [['list']],
  use: {
    baseURL: deployed ?? local,
    viewport: { width: 1280, height: 720 },
    actionTimeout: process.env.CI ? 30_000 : 10_000,
    channel: 'chromium',
    launchOptions: {
      // CI machines have no GPU, so WebGL runs in software there.
      args: process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--enable-gpu'],
    },
  },
  projects: [
    { name: 'e2e', testDir: 'tests/e2e' },
    { name: 'visual', testDir: 'tests/visual' },
  ],
  ...(deployed || process.env.REFERENCE_ONLY
    ? {}
    : {
        webServer: [
          { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: local, reuseExistingServer: false },
          { command: 'npm run dev -- --port 5174 --strictPort', url: 'http://localhost:5174/', reuseExistingServer: false },
        ],
      }),
})
