import { defineConfig } from '@playwright/test'
import os from 'node:os'
import path from 'node:path'
import { API_URL, WEB_PORT } from './e2e/env.js'

// Eigene Ports und eine frische Datenbank pro Lauf – unabhängig von Dev-Servern und echten Daten
const dbPath = path.join(os.tmpdir(), `jobmatch-e2e-${Date.now()}.db`)

// Lokal das installierte Microsoft Edge (kein Browser-Download nötig), in der CI das Chromium von Playwright
const browser = { ...(process.env.CI ? {} : { channel: 'msedge' }), locale: 'de-DE' }

// scripts/run-tests.mjs baut das Backend vorab in einen eigenen Ordner – ein laufender Dev-Server stört dann nicht
const backendCommand = process.env.E2E_BACKEND_DLL
  ? `dotnet "${process.env.E2E_BACKEND_DLL}"`
  : 'dotnet run --no-launch-profile'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: process.env.CI ? 2 : 3, // Dateien laufen parallel, Tests innerhalb einer Datei nacheinander
  timeout: 30_000,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: process.env.E2E_RESULTS || 'e2e-results.json' }],
  ],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // 1. Fragebögen der Demo-Konten füllen (läuft erst, wenn beide Server bereit sind)
    { name: 'setup', testMatch: /seed\.setup\.js/ },
    // 2. Ablauf im Desktop-Browser
    { name: 'desktop', dependencies: ['setup'], testMatch: /desktop\.spec\.js/, use: { ...browser, viewport: { width: 1440, height: 900 } } },
    // 3. Handyansicht (läuft nach dem Desktop-Ablauf, der Swipe-Daten erzeugt)
    { name: 'mobile', dependencies: ['desktop'], testMatch: /mobile\.spec\.js/, use: { ...browser, viewport: { width: 375, height: 812 }, hasTouch: true } },
    // 4. Neue Konten: Registrierung, Unternehmen mit Stelle und reine Tastaturbedienung (nach dem Desktop-Ablauf, der genau einen Kandidaten erwartet)
    { name: 'flows', dependencies: ['desktop'], testMatch: /(registration|company|keyboard)\.spec\.js/, use: { ...browser, viewport: { width: 1440, height: 900 } } },
    // 5. Animation und Ladezeit messen Zeiten und laufen deshalb nacheinander am Schluss, ohne parallele Tests
    { name: 'motion', dependencies: ['mobile', 'flows'], testMatch: /motion\.spec\.js/, use: { ...browser, viewport: { width: 1440, height: 900 } } },
    { name: 'quality', dependencies: ['motion'], testMatch: /quality\.spec\.js/, use: { ...browser, viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: backendCommand,
      cwd: '../backend',
      url: `${API_URL}/swagger/index.html`,
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        ASPNETCORE_ENVIRONMENT: 'Development',
        ASPNETCORE_URLS: API_URL,
        ConnectionStrings__DefaultConnection: `Data Source=${dbPath}`,
        JwtSettings__Key: 'e2e-test-key-only-for-automated-tests-0123456789',
        RateLimiting__AuthAttempts: '1000', // die Tests melden sich sehr oft an; das Limit prüft RateLimitTests im Backend
        Frontend__Urls__1: `http://localhost:${WEB_PORT}`,
      },
    },
    {
      // Geprüft wird der Produktions-Build, also das, was ausgeliefert würde
      command: `npx vite build --outDir node_modules/.e2e-dist --emptyOutDir && npx vite preview --outDir node_modules/.e2e-dist --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      timeout: 60_000,
      reuseExistingServer: false,
      env: { VITE_API_URL: API_URL, VITE_DEV_MAILBOX: 'true' },
    },
  ],
})
