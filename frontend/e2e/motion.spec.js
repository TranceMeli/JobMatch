// Reduzierte Bewegung (WCAG 2.3.3): Karten springen ohne Zwischenschritte. Schlägt auch fehl, wenn react-spring
// doppelt im Build landet, weil die Einstellung aus main.jsx dann die Karten nicht mehr erreicht.
import { test, expect } from '@playwright/test'
import { api, applicantAnswers, JOB_NAME } from './api.js'

/** Wischt die erste Karte weg und zählt die verschiedenen Positionen auf dem Weg. */
async function positionsWhileSwiping(page, reducedMotion) {
  const email = `bewegung-${reducedMotion}-${Date.now()}@example.com`
  const password = 'Sicher123!'
  await api('/api/auth/register', { body: { firstName: 'Bea', lastName: 'Bewegung', email, password } })
  const { accessToken: token } = await api('/api/auth/login', { body: { email, password } })
  await api('/api/profile', { token, body: { name: 'Bea Bewegung' } })
  await api(`/api/questionnaires/${encodeURIComponent(JOB_NAME)}`, { token, body: { answers: applicantAnswers } })

  await page.emulateMedia({ reducedMotion })
  await page.goto('/')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.getByLabel('Passwort').press('Enter')
  const card = page.getByText('TechBau GmbH').first()
  await expect(card).toBeVisible()

  const positions = card.evaluate((el) => new Promise((resolve) => {
    const seen = new Set()
    const end = performance.now() + 1500
    const sample = () => {
      seen.add(Math.round(el.getBoundingClientRect().x))
      if (performance.now() < end && el.isConnected) requestAnimationFrame(sample)
      else resolve(seen.size)
    }
    sample()
  }))
  await page.keyboard.press('ArrowLeft')
  return positions
}

test('Reduzierte Bewegung: Karten springen, statt zu fliegen', async ({ page }) => {
  expect(await positionsWhileSwiping(page, 'reduce')).toBeLessThanOrEqual(3)
})

test('Normale Bewegung: Karten fliegen sichtbar weg', async ({ page }) => {
  expect(await positionsWhileSwiping(page, 'no-preference')).toBeGreaterThan(5)
})
