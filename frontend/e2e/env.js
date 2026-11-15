// Gemeinsame Adressen für Playwright-Konfiguration und Tests
export const API_PORT = 5299
export const WEB_PORT = 5199
export const API_URL = `http://localhost:${API_PORT}`
import path from 'node:path'

// Playwright läuft im Ordner frontend/ -> Screenshots landen in docs/test-screenshots/ im Repo
export const SCREENSHOT_DIR = path.resolve(__dirname, '..', '..', 'docs', 'test-screenshots')
