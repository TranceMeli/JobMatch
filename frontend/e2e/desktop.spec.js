import { test, expect } from '@playwright/test'
import { shot, login, logout, expectAccessible } from './helpers.js'

// Die Schritte bauen aufeinander auf (Swipe der Bewerberin -> Match beim Unternehmen)
test.describe.configure({ mode: 'serial' })

test('Login: falsches Passwort zeigt verständlichen Fehler am Feld', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('E-Mail').fill('user@jobmatch.com')
  await page.getByLabel('Passwort').fill('falsch12345')
  await page.locator('button[type=submit]').click()

  await expect(page.getByText(/E-Mail oder Passwort stimmt nicht/)).toBeVisible()
  await expect(page.getByLabel('Passwort')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Passwort')).toBeFocused()
  await shot(page, '01-login-fehler')
})

test('Tastatur: sichtbarer Fokusring', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByLabel('E-Mail')).toBeVisible()

  // Per Tab durch die Seite bis ins E-Mail-Feld (Reihenfolge: Anmelden, Registrieren, E-Mail)
  for (let i = 0; i < 6 && !(await page.getByLabel('E-Mail').evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }

  const focused = page.locator(':focus')
  await expect(focused).toHaveAttribute('type', 'email')
  expect(await focused.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
  await shot(page, '02-fokusring')
})

test('Datenschutz und Impressum sind ohne Login erreichbar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Datenschutz' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })).toBeVisible()
  await expect(page.getByText(/nur ein technisch notwendiges Cookie/)).toBeVisible()
  await shot(page, '03-datenschutz')

  await page.getByRole('button', { name: 'Impressum' }).click()
  await expect(page.getByRole('heading', { name: 'Angaben gemäß § 5 DDG' })).toBeVisible()
  await page.getByRole('button', { name: /Zurück/ }).click()
  await expect(page.getByLabel('E-Mail')).toBeVisible()
})

test('Keine Anfragen an Google oder andere Drittanbieter', async ({ page }) => {
  const external = []
  page.on('request', (request) => {
    const host = new URL(request.url()).hostname
    if (host !== 'localhost') external.push(request.url())
  })
  await login(page, 'user@jobmatch.com', 'User123!')
  await page.evaluate(() => document.fonts.ready)

  expect(external).toEqual([])
})

test('Bewerberin: Karte, Passen per Tastatur, Rückgängig und Interesse zeigen', async ({ page }) => {
  await login(page, 'user@jobmatch.com', 'User123!')

  await expect(page.getByText('TechBau GmbH').first()).toBeVisible()
  await expect(page.getByText('1 von 1')).toBeVisible()
  await expect(page.getByText(/Ihr legt beide Wert auf/)).toBeVisible()
  await shot(page, '04-swipe-karte')
  await expectAccessible(page, 'Swipe-Karte')

  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Alles gesehen' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Interesse zeigen/ })).toHaveCount(0)
  // Warten, bis die weggewischte Karte den sichtbaren Bereich verlassen hat
  await page.waitForFunction(() => [...document.querySelectorAll('div[aria-hidden="true"][style*="pointer-events: none"] > div')]
    .every((el) => { const r = el.getBoundingClientRect(); return r.right <= 0 || r.left >= window.innerWidth }))
  await shot(page, '05-alles-gesehen-rueckgaengig')

  await page.getByRole('button', { name: /Rückgängig/ }).click()
  await expect(page.getByText('1 von 1')).toBeVisible()

  await page.getByRole('button', { name: /Interesse zeigen/ }).click()
  await expect(page.getByRole('heading', { name: 'Alles gesehen' })).toBeVisible()
  await logout(page)
})

test('Unternehmen: Match erscheint im Kartenbereich, Kontakt wird freigeschaltet', async ({ page }) => {
  await login(page, 'admin@jobmatch.com', 'Admin123!')
  await expect(page.getByText('Default User').first()).toBeVisible()

  await page.getByRole('button', { name: /Interesse zeigen/ }).click()
  await expect(page.getByRole('heading', { name: 'Match mit Default User' })).toBeVisible()
  await shot(page, '06-match')

  // Vier Bereiche plus Zähler bleiben auf jeder Breite einzeilig
  for (const width of [640, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const size = await page.locator('header').first().evaluate((el) => ({ height: el.offsetHeight, overflow: el.scrollWidth - el.clientWidth }))
    expect(size.height, `Höhe der Navigation bei ${width}px`).toBeLessThanOrEqual(64)
    expect(size.overflow, `Überlauf der Navigation bei ${width}px`).toBeLessThanOrEqual(0)
  }

  // Neben Logo, vier Bereichen und Zähler ist der Firmenname noch ganz zu lesen
  const cut = await page.locator('header').getByText('TechBau GmbH').evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(cut, 'Abgeschnittener Firmenname bei 1440px').toBeLessThanOrEqual(0)

  await page.getByRole('button', { name: 'Kontakt ansehen' }).click()
  await expect(page.getByRole('heading', { name: 'Deine Matches' })).toBeVisible()
  await expect(page.getByText('user@jobmatch.com')).toBeVisible()
  await shot(page, '07-matches-kontakt')
})

test('Abgleich: Antworten Frage für Frage vergleichen, nur Abweichungen filtern', async ({ page }) => {
  await login(page, 'admin@jobmatch.com', 'Admin123!')
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Matches/ }).click()
  await page.getByRole('button', { name: 'Antworten Frage für Frage vergleichen' }).click()

  await expect(page.getByRole('heading', { level: 1, name: /Dein Abgleich mit/ })).toBeVisible()
  await expect(page.getByText(/% Match/).first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Technik' })).toBeVisible()
  await shot(page, '11-abgleich', { fullPage: true })

  await page.getByRole('button', { name: /Nur Abweichungen zeigen/ }).click()
  await expect(page.getByRole('button', { name: 'Alle Fragen zeigen' })).toBeVisible()
  await shot(page, '12-abgleich-abweichungen')
})

test('Spiegelfragen: beide Perspektiven pro Kategorie', async ({ page }) => {
  await login(page, 'admin@jobmatch.com', 'Admin123!')
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Fragebogen/ }).click()
  await page.getByRole('button', { name: 'So werden die Fragen gespiegelt' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Spiegelfragen' })).toBeVisible()
  await page.getByRole('button', { name: 'Ich bin Bewerber:in' }).click()
  await expect(page.getByText('Mit welchen Technologien möchtest du gerne arbeiten?')).toBeVisible()
  await expect(page.getByText('Welche Technologien werden in diesem Team tatsächlich eingesetzt?')).toBeVisible()
  await shot(page, '13-spiegelfragen', { fullPage: true })

  await page.getByRole('button', { name: /Persönlich \(5\)/ }).click()
  await expect(page.getByText('5 Fragenpaare in „Persönlich“')).toBeVisible()
})

test('Fragebogen: Übersicht nach Kategorien und Schritte mit Pflichtprüfung', async ({ page }) => {
  await login(page, 'admin@jobmatch.com', 'Admin123!')
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Fragebogen/ }).click()

  await expect(page.getByRole('heading', { name: 'Eure Antworten' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Technik' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Offen \(\d+\)$/ })).toBeVisible()
  await shot(page, '08-antworten-uebersicht', { fullPage: true })

  await page.getByRole('button', { name: 'Bearbeiten' }).click()
  await expect(page.getByText('Schritt 1 von 7')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Technik' })).toBeVisible()
  await shot(page, '09-fragebogen-schritt')

  // Pflichtfrage leeren -> „Weiter“ hält an und nennt die Frage
  const technologies = page.locator('#q-technologies')
  const selected = technologies.locator('button[aria-pressed=true]')
  while (await selected.count()) await selected.first().click()
  await page.getByRole('button', { name: /Weiter: Zusammenarbeit/ }).click()
  await expect(page.getByRole('alert')).toContainText('Welche Technologien werden in diesem Team tatsächlich eingesetzt?')
  await shot(page, '10-pflichtfrage')
})
