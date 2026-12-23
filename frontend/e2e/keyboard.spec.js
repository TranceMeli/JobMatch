// Kritische Abläufe ausschließlich per Tastatur (WCAG 2.1.1, 2.4.7): keine Maus, kein fill(), kein click().
import { test, expect } from '@playwright/test'
import { api, applicantAnswers, JOB_NAME } from './api.js'

const PASSWORD = 'Sicher123!'

/** Drückt Tab, bis das Ziel den Fokus hat. Schlägt fehl, wenn es nicht erreichbar oder der Fokus unsichtbar ist. */
async function tabTo(page, target, max = 80) {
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
    await page.keyboard.press('Tab')
  }
  throw new Error(`Per Tab nicht erreichbar: ${target}`)
}

async function press(page, target, key = 'Enter') {
  await tabTo(page, target)
  await page.keyboard.press(key)
}

test('Nur Tastatur: Login, Match, Abgleich und Fragebogen', async ({ page }) => {
  // Vorbereitung über die API: neue Bewerberin mit Antworten, das Unternehmen hat schon Interesse gezeigt
  const email = `tastatur-${Date.now()}@example.com`
  await api('/api/auth/register', { body: { firstName: 'Tara', lastName: 'Tastatur', email, password: PASSWORD } })
  const applicant = await api('/api/auth/login', { body: { email, password: PASSWORD } })
  await api('/api/profile', { token: applicant.accessToken, body: { name: 'Tara Tastatur' } })
  await api(`/api/questionnaires/${encodeURIComponent(JOB_NAME)}`, { token: applicant.accessToken, body: { answers: applicantAnswers } })
  const company = await api('/api/auth/login', { body: { email: 'admin@jobmatch.com', password: 'Admin123!' } })
  await api('/api/matching/interest', { token: company.accessToken, body: { targetUserId: applicant.userId, jobType: JOB_NAME, positive: true } })

  await test.step('Login', async () => {
    await page.goto('/')
    await tabTo(page, page.getByLabel('E-Mail'))
    await page.keyboard.type(email)
    await tabTo(page, page.getByLabel('Passwort'))
    await page.keyboard.type(PASSWORD)
    await page.keyboard.press('Enter')
    await expect(page.getByText('TechBau GmbH').first()).toBeVisible()
  })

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

  await test.step('Fragebogen ändern und speichern', async () => {
    await press(page, page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: /Fragebogen/ }))
    await press(page, page.getByRole('button', { name: 'Bearbeiten' }))
    const vue = page.getByRole('group', { name: /Mit welchen Technologien/ }).getByRole('button', { name: 'Vue' })
    await press(page, vue, 'Space')
    await expect(vue).toHaveAttribute('aria-pressed', 'true')

    for (const category of ['Zusammenarbeit', 'Lernen und Entwicklung', 'Rahmenbedingungen', 'Werte', 'Bewerbungsprozess', 'Persönlich']) {
      await press(page, page.getByRole('button', { name: `Weiter: ${category}` }))
      await expect(page.getByRole('heading', { level: 2, name: category })).toBeFocused()
    }
    // Aus einem Textfeld muss man per Tab wieder herauskommen
    await tabTo(page, page.getByLabel(/An welchem Projekt hast du zuletzt/))
    await page.keyboard.type('Eine kleine Web-App.')
    await press(page, page.getByRole('button', { name: 'Antworten speichern' }))
    await expect(page.getByRole('heading', { name: 'Jobs für Junior Developer' })).toBeVisible()
  })

  const saved = await api(`/api/questionnaires/${encodeURIComponent(JOB_NAME)}/answers`, { token: applicant.accessToken })
  expect(saved.technologies).toContain('Vue')
  expect(saved.lastProject).toBe('Eine kleine Web-App.')
})
