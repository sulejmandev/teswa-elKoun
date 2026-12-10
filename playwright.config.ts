import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 150_000,
  use: {
    baseURL: 'http://localhost:3000',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'pnpm dev --strictPort',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
  },
})

