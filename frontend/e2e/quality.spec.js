// Barrierefreiheit (axe, WCAG 2.2 AA) und Ladezeit (Core Web Vitals).
// Läuft nach dem Desktop-Ablauf, weil Matches und Abgleich ein bestehendes Match brauchen.
import { test, expect } from '@playwright/test'
import { login, expectAccessible } from './helpers.js'

const nav = (page, name) =>
  page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name })

test('Barrierefreiheit: Seiten ohne Anmeldung', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByLabel('E-Mail')).toBeVisible()
  await expectAccessible(page, 'Anmeldung')

  await page.getByRole('button', { name: 'Registrieren' }).click()
  await expectAccessible(page, 'Registrierung')

  await page.getByRole('button', { name: 'Datenschutz' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })).toBeVisible()
  await expectAccessible(page, 'Datenschutz')
})

test('Barrierefreiheit: Profil, Matches und Abgleich', async ({ page }) => {
  await login(page, 'user@jobmatch.com', 'User123!')

  await page.locator('button[aria-haspopup=menu]').click()
  await page.getByRole('menuitem', { name: /Mein Profil/ }).click()
  await expect(page.locator('h1')).toBeVisible()
  await expectAccessible(page, 'Profil')

  await nav(page, /Matches/).click()
  await expect(page.getByRole('button', { name: 'Antworten Frage für Frage vergleichen' })).toBeVisible()
  await expectAccessible(page, 'Matches')

  await page.getByRole('button', { name: 'Antworten Frage für Frage vergleichen' }).click()
  await expect(page.getByRole('region', { name: 'Eckdaten' })).toBeVisible()
  await expectAccessible(page, 'Abgleich')
})

test('Barrierefreiheit: Fragebogen, Antworten und Spiegelfragen', async ({ page }) => {
  await login(page, 'user@jobmatch.com', 'User123!')

  await nav(page, /Fragebogen/).click()
  await expect(page.getByRole('region', { name: 'Technik' })).toBeVisible()
  await expectAccessible(page, 'Antwortenübersicht')

  await page.getByRole('button', { name: 'So werden die Fragen gespiegelt' }).click()
  await expect(page.getByText('8 Fragenpaare in „Technik“')).toBeVisible()
  await expectAccessible(page, 'Spiegelfragen')

  await page.getByRole('button', { name: /Zurück zu deinen Antworten/ }).click()
  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await expect(page.getByText('Schritt 1 von 7')).toBeVisible()
  await expectAccessible(page, 'Fragebogen')
})

/** Lädt die Startseite mit leerem Cache und misst die Core Web Vitals. */
async function measureLoad(browser) {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  // Vierfach gedrosselte CPU und langsames 4G (Profil wie bei Lighthouse Mobile)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })

  await page.addInitScript(() => {
    window.vitals = { lcp: 0, cls: 0 }
    new PerformanceObserver((list) => {
      window.vitals.lcp = list.getEntries().at(-1).startTime
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.vitals.cls += entry.value
    }).observe({ type: 'layout-shift', buffered: true })
  })

  await page.goto('/')
  await expect(page.getByLabel('E-Mail')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500) // späte Layoutverschiebungen mitnehmen
  const vitals = await page.evaluate(() => window.vitals)
  await context.close()
  return vitals
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

test('Ladezeit: LCP und CLS im Budget bei gedrosseltem Gerät', async ({ browser }, testInfo) => {
  const runs = []
  for (let i = 0; i < 3; i++) runs.push(await measureLoad(browser))

  const lcp = median(runs.map((r) => r.lcp))
  const cls = median(runs.map((r) => r.cls))
  testInfo.annotations.push({ type: 'lcp', description: String(Math.round(lcp)) })
  testInfo.annotations.push({ type: 'cls', description: cls.toFixed(3) })
  testInfo.annotations.push({ type: 'lcp-messungen', description: runs.map((r) => Math.round(r.lcp)).join(', ') })

  expect(Math.min(...runs.map((r) => r.lcp)), 'LCP wurde gemessen').toBeGreaterThan(0)
  expect(lcp, 'LCP unter 2,5 s').toBeLessThan(2500)
  expect(cls, 'CLS unter 0,1').toBeLessThan(0.1)
})
