// Kritische Abläufe ausschließlich per Tastatur (WCAG 2.1.1, 2.4.7): keine Maus, kein fill(), kein click().
import { test, expect } from '@playwright/test'
import { api, applicantAnswers, createAccount, JOB_NAME, saveAnswers } from './api.js'

const PASSWORD = 'Sicher123!'

// Ohne DOM-Abbild pro Tastendruck, das würde die vielen Tab-Schritte vervielfachen
test.use({ trace: { mode: 'retain-on-failure', snapshots: false } })
test.describe.configure({ mode: 'parallel' }) // jeder Test hat sein eigenes Konto

/** Drückt Tab, bis das Ziel den Fokus hat. Schlägt fehl, wenn es nicht erreichbar oder der Fokus unsichtbar ist. */
async function tabTo(page, target, tabKey = 'Tab', max = 80) {
  await expect(target).toBeVisible()
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) {
      const visible = await target.evaluate((el) => {
        const style = getComputedStyle(el)
        return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      })
      expect(visible, `Fokusring sichtbar auf ${target}`).toBe(true)
      return
    }
    await page.keyboard.press(tabKey)
  }
  throw new Error(`Per Tab nicht erreichbar: ${target}`)
}

async function press(page, target, key = 'Enter', tabKey = 'Tab') {
  await tabTo(page, target, tabKey)
  await page.keyboard.press(key)
}

/** Neue Bewerberin mit Antworten, angelegt über die API */
async function createApplicant(prefix) {
  const email = `${prefix}-${Date.now()}@example.com`
  const applicant = await createAccount({ email, password: PASSWORD, name: 'Tara Tastatur' })
  await saveAnswers(applicant.token, JOB_NAME, applicantAnswers)
  return { ...applicant, email }
}

async function loginByKeyboard(page, email) {
  await page.goto('/')
  await tabTo(page, page.getByLabel('E-Mail'))
  await page.keyboard.type(email)
  await tabTo(page, page.getByLabel('Passwort'))
  await page.keyboard.type(PASSWORD)
  await page.keyboard.press('Enter')
  await expect(page.getByText('TechBau GmbH').first()).toBeVisible()
}

test('Nur Tastatur: Login, Match und Abgleich', async ({ page }) => {
  // Das Unternehmen hat schon Interesse gezeigt
  const applicant = await createApplicant('tastatur')
  const company = await api('/api/auth/login', { body: { email: 'admin@jobmatch.com', password: 'Admin123!' } })
  const [job] = await api('/api/jobs', { token: company.accessToken })
  await api('/api/matching/interest', { token: company.accessToken, body: { jobId: job.id, targetUserId: applicant.userId, positive: true } })

  await test.step('Login', () => loginByKeyboard(page, applicant.email))

  await test.step('Interesse zeigen und Match öffnen', async () => {
    await press(page, page.getByRole('button', { name: /Interesse zeigen/ }))
    await expect(page.getByRole('heading', { name: 'Match mit TechBau GmbH' })).toBeFocused()
    await press(page, page.getByRole('button', { name: 'Kontakt ansehen' }))
    await expect(page.getByRole('heading', { name: 'Deine Matches' })).toBeVisible()
  })

  await test.step('Abgleich öffnen, filtern und zurück', async () => {
    await press(page, page.getByRole('button', { name: 'Antworten Frage für Frage vergleichen' }))
    await expect(page.getByRole('heading', { name: 'Dein Abgleich mit TechBau GmbH' })).toBeVisible()
    await press(page, page.getByRole('button', { name: /Nur Abweichungen zeigen/ }), 'Space')
    await expect(page.getByRole('button', { name: 'Alle Fragen zeigen' })).toBeFocused()
    await press(page, page.getByRole('button', { name: /Zurück zu den Matches/ }))
    await expect(page.getByRole('heading', { name: 'Deine Matches' })).toBeVisible()
  })
})

test('Nur Tastatur: Fragebogen ändern, Muss setzen und speichern', async ({ page }) => {
  const applicant = await createApplicant('fragebogen')
  await loginByKeyboard(page, applicant.email)

  await press(page, page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Fragebogen/ }))
  await press(page, page.getByRole('button', { name: 'Bearbeiten' }))
  const vue = page.getByRole('group', { name: /Mit welchen Technologien/ }).getByRole('button', { name: 'Vue' })
  await press(page, vue, 'Space')
  await expect(vue).toHaveAttribute('aria-pressed', 'true')

  await press(page, page.getByRole('button', { name: /^Muss für mich: Mit welchen Technologien/ }), 'Space', 'Shift+Tab')
  await expect(page.getByText('1 von 3 Muss vergeben')).toBeVisible()

  for (const category of ['Zusammenarbeit', 'Lernen und Entwicklung', 'Rahmenbedingungen', 'Werte', 'Bewerbungsprozess', 'Persönlich']) {
    await press(page, page.getByRole('button', { name: `Weiter: ${category}` }))
    await expect(page.getByRole('heading', { level: 2, name: category })).toBeFocused()
  }
  // Aus einem Textfeld muss man per Tab wieder herauskommen
  await tabTo(page, page.getByLabel(/An welchem Projekt hast du zuletzt/))
  await page.keyboard.type('Eine kleine Web-App.')
  await press(page, page.getByRole('button', { name: 'Antworten speichern' }))
  await expect(page.getByRole('heading', { name: 'Jobs für Junior Developer' })).toBeVisible()

  const saved = await api(`/api/questionnaires/${encodeURIComponent(JOB_NAME)}/answers`, { token: applicant.token })
  expect(saved.technologies).toContain('Vue')
  expect(saved.mustHaves).toEqual(['technologies'])
  expect(saved.lastProject).toBe('Eine kleine Web-App.')
})
