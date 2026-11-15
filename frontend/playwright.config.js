import { defineConfig } from '@playwright/test'
import os from 'node:os'
import path from 'node:path'
import { API_URL, WEB_PORT } from './e2e/env.js'

// Eigene Ports und eine frische Datenbank pro Lauf – unabhängig von Dev-Servern und echten Daten
const dbPath = path.join(os.tmpdir(), `jobmatch-e2e-${Date.now()}.db`)

const edge = { channel: 'msedge', locale: 'de-DE' } // installiertes Microsoft Edge, kein Browser-Download nötig

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list'], ['json', { outputFile: 'e2e-results.json' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // 1. Fragebögen der Demo-Konten füllen (läuft erst, wenn beide Server bereit sind)
    { name: 'setup', testMatch: /seed\.setup\.js/ },
    // 2. Ablauf im Desktop-Browser
    { name: 'desktop', dependencies: ['setup'], testMatch: /desktop\.spec\.js/, use: { ...edge, viewport: { width: 1440, height: 900 } } },
    // 3. Handyansicht (läuft nach dem Desktop-Ablauf, der Swipe-Daten erzeugt)
    { name: 'mobile', dependencies: ['desktop'], testMatch: /mobile\.spec\.js/, use: { ...edge, viewport: { width: 375, height: 812 }, hasTouch: true } },
  ],
  webServer: [
    {
      command: 'dotnet run --project ../backend --no-launch-profile',
      url: `${API_URL}/swagger/index.html`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        ASPNETCORE_ENVIRONMENT: 'Development',
        ASPNETCORE_URLS: API_URL,
        ConnectionStrings__DefaultConnection: `Data Source=${dbPath}`,
        JwtSettings__Key: 'e2e-test-key-only-for-automated-tests-0123456789',
        Frontend__Urls__1: `http://localhost:${WEB_PORT}`,
      },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      timeout: 60_000,
      reuseExistingServer: false,
      env: { VITE_API_URL: API_URL },
    },
  ],
})
