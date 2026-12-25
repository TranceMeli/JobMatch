// Weg eines neuen Unternehmens: Konto, erste Stelle in einer neuen Kategorie, Match, Melden, Export und Löschen.
import { test, expect } from '@playwright/test'
import { api, applicantAnswers, companyAnswers, createAccount, mailLink, saveAnswers } from './api.js'
import { expectAccessible, logout, shot } from './helpers.js'

const PASSWORD = 'Sicher123!'
const QA = 'QA Engineer'
const qa = { technologies: ['Playwright'], developmentFocus: ['Testautomatisierung'], tools: ['Git'] }

const signIn = async (page, email) => {
  await page.getByLabel('E-Mail', { exact: true }).fill(email)
  await page.getByLabel('Passwort').fill(PASSWORD)
  await page.locator('button[type=submit]').click()
}
const nav = (page, name) => page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name })

test('Unternehmen: von der Registrierung über die erste Stelle bis zum Match', async ({ page }) => {
  test.setTimeout(60_000) // langer Ablauf mit zwei Konten und mehreren axe-Prüfungen
  const stamp = Date.now()
  const companyEmail = `firma-${stamp}@example.com`
  const applicantEmail = `quinn-${stamp}@example.com`
  const applicant = await createAccount({ email: applicantEmail, password: PASSWORD, name: 'Quinn Qualität', profile: { salaryExpectation: '50000', experienceLevel: 'Junior' } })
  await saveAnswers(applicant.token, QA, { ...applicantAnswers, ...qa, careerDirection: ['Testautomatisierung'], mustHaves: ['workModel'] }) // Muss: Hybrid, die Stelle ist Remote

  await test.step('Registrieren als Unternehmen und bestätigen', async () => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Registrieren' }).click()
    await page.getByText('Wir stellen ein').click()
    await page.getByLabel('Unternehmen', { exact: true }).fill('Nordlicht GmbH')
    await page.getByLabel('Vorname').fill('Nora')
    await page.getByLabel('Nachname').fill('Nord')
    await page.getByLabel('E-Mail').fill(companyEmail)
    await page.getByLabel('Passwort').fill(PASSWORD)
    await expectAccessible(page, 'Registrierung Unternehmen')
    await shot(page, '14-registrierung-unternehmen')
    await page.getByRole('button', { name: 'Unternehmenskonto erstellen' }).click()
    await expect(page.getByRole('heading', { name: 'Bestätige deine E-Mail' })).toBeVisible()

    await page.goto(await mailLink(companyEmail))
    await page.getByRole('button', { name: 'Zur Anmeldung' }).click()
    await signIn(page, companyEmail)
  })

  await test.step('Erste Stelle anlegen', async () => {
    await expect(page.getByRole('heading', { name: 'Eure Stellen' })).toBeVisible()
    await page.getByRole('button', { name: 'Erste Stelle anlegen' }).click()
    await page.getByLabel('Titel *').fill('Junior QA Engineer')
    await page.getByLabel('Jobkategorie *').selectOption(QA)
    await page.getByLabel('Standort *').fill('Hamburg')
    await page.getByRole('button', { name: 'Remote', exact: true }).click()
    await page.getByLabel('Gehalt von (€ / Jahr)').fill('42000')
    await page.getByLabel('Gehalt bis (€ / Jahr)').fill('48000')
    await page.getByRole('button', { name: 'Junior', exact: true }).click()
    await page.getByLabel('Aufgaben *').fill('Du automatisierst Tests für unsere Web-App.')
    await expectAccessible(page, 'Stelle anlegen')
    await shot(page, '15-stelle-anlegen', { fullPage: true })
    await page.getByRole('button', { name: 'Veröffentlichen' }).click()

    // Danach folgt der Fragebogen der gewählten Kategorie
    await expect(page.getByRole('heading', { name: 'Wie möchtet ihr starten?' })).toBeVisible()
    await page.getByRole('button', { name: /Alle Fragen/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: QA })).toBeVisible()
    await expect(page.getByText(/Welche Testwerkzeuge und Sprachen werden/)).toBeVisible()
  })

  await test.step('Fragebogen über die API füllen, Bewerberin finden', async () => {
    const { accessToken } = await api('/api/auth/login', { body: { email: companyEmail, password: PASSWORD } })
    await saveAnswers(accessToken, QA, { ...companyAnswers, ...qa, careerSupport: ['Testautomatisierung'] })
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Kandidaten für Junior QA Engineer' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Quinn Qualität' })).toBeVisible()
    // Vor dem Match erfährt das Unternehmen weder den Betrag noch die Antwort
    await expect(page.getByText('Das Gehalt passt nur teilweise')).toBeVisible()
    await expect(page.getByText(/Arbeitsmodell ist dem Bewerber wichtig/)).toBeVisible()
    await expect(page.getByText(/50\.000|2\.000/)).toHaveCount(0)
    await page.getByRole('button', { name: /Interesse zeigen/ }).click()
    await expect(page.getByRole('heading', { name: 'Alles gesehen' })).toBeVisible()

    await nav(page, /Stellen/).click()
    await expect(page.getByText('Hamburg · Remote · Junior · 42.000–48.000 € / Jahr')).toBeVisible()
    await expectAccessible(page, 'Eure Stellen')
    await shot(page, '16-eure-stellen')
    await logout(page)
  })

  await test.step('Bewerberin zeigt Interesse, das Unternehmen bekommt eine E-Mail', async () => {
    await signIn(page, applicantEmail)
    await expect(page.getByRole('heading', { name: 'Junior QA Engineer' })).toBeVisible()
    await expect(page.getByText('Nordlicht GmbH')).toBeVisible()
    await expect(page.getByText('Arbeitsmodell: Du möchtest Hybrid. Die Stelle bietet Remote.')).toBeVisible()
    await expect(page.getByText('Dein Gehaltswunsch liegt 2.000 € über der Spanne')).toBeVisible()
    await expect(page.getByText(/\d+ von 44 Kriterien verglichen/)).toBeVisible()
    await expectAccessible(page, 'Karte mit Hinweisen')
    await shot(page, '17-karte-mit-stelle')
    await page.getByRole('button', { name: /Interesse zeigen/ }).click()
    await expect(page.getByRole('heading', { name: 'Match mit Nordlicht GmbH' })).toBeVisible()
    await expect(nav(page, /Matches/)).toContainText('1 neu')
    await logout(page)

    // Link aus der E-Mail führt nach der Anmeldung direkt zu den Matches
    await page.goto(await mailLink(companyEmail))
    await signIn(page, companyEmail)
    await expect(page.getByRole('heading', { name: 'Deine Matches' })).toBeVisible()
    const match = page.getByRole('article', { name: /Quinn Qualität/ })
    await expect(match.getByText('Neu', { exact: true })).toBeVisible()
    await expect(nav(page, /Matches/)).not.toContainText('neu')
    await expectAccessible(page, 'Neues Match')
    await shot(page, '18-neues-match')
    await nav(page, /Stellen/).click()
    await expect(page.getByText('QA Engineer · 1 Match', { exact: true })).toBeVisible()
    await nav(page, /Matches/).click()
  })

  await test.step('Melden und blockieren löst das Match auf', async () => {
    await page.getByRole('button', { name: 'Quinn Qualität melden' }).click()
    const dialog = page.getByRole('dialog', { name: 'Quinn Qualität melden' })
    await dialog.getByLabel('Etwas anderes').check()
    await dialog.getByLabel(/Auch blockieren/).check()
    await expectAccessible(page, 'Melden')
    await shot(page, '19-melden')
    await dialog.getByRole('button', { name: 'Melden' }).click()
    await page.getByRole('button', { name: 'Schließen' }).click()
    await expect(page.getByText('Noch keine gegenseitigen Matches.')).toBeVisible()
  })
})

test('Daten und Konto: Benachrichtigung, Export und Löschen', async ({ page }) => {
  const email = `abschied-${Date.now()}@example.com`
  await createAccount({ email, password: PASSWORD, name: 'Alex Abschied' })
  await page.goto('/')
  await signIn(page, email)
  await page.locator('button[aria-haspopup=menu]').click()
  await page.getByRole('menuitem', { name: /Daten und Konto/ }).click()
  await expect(page.getByRole('heading', { name: 'Daten und Konto' })).toBeVisible()
  await expectAccessible(page, 'Daten und Konto')
  await shot(page, '20-daten-und-konto')

  await page.getByLabel('E-Mail bei einem neuen Match').uncheck()
  await expect(page.getByRole('status')).toContainText('keine E-Mails mehr')

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Daten herunterladen' }).click()])
  expect(download.suggestedFilename()).toBe('jobmatch-daten.json')

  await page.getByRole('button', { name: 'Konto löschen' }).click()
  const dialog = page.getByRole('dialog', { name: 'Konto endgültig löschen?' })
  await dialog.getByLabel('Passwort zur Bestätigung').fill(PASSWORD)
  await expectAccessible(page, 'Konto löschen')
  await dialog.getByRole('button', { name: 'Endgültig löschen' }).click()

  await expect(page.getByLabel('E-Mail', { exact: true })).toBeVisible()
  await signIn(page, email)
  await expect(page.getByText(/E-Mail oder Passwort stimmt nicht/)).toBeVisible()
})
