// Kompletter Weg einer neuen Bewerberin: Konto, Profil, Jobkategorie, Fragebogen, erste Karte.
import { test, expect } from '@playwright/test'
import { createAccount, mailLink } from './api.js'
import { expectAccessible, shot } from './helpers.js'

test('Registrierung: vom neuen Konto bis zur ersten Karte', async ({ page }) => {
  const email = `neu-${Date.now()}@example.com`

  await page.goto('/')
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await page.getByLabel('Vorname').fill('Nele')
  await page.getByLabel('Nachname').fill('Neumann')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill('Sicher123!')
  await page.getByRole('button', { name: 'Konto erstellen' }).click()

  // Adresse über das Test-Postfach bestätigen, danach anmelden
  await expect(page.getByRole('heading', { name: 'Bestätige deine E-Mail' })).toBeVisible()
  await expectAccessible(page, 'E-Mail bestätigen')
  await page.getByRole('button', { name: 'Test-Postfach öffnen' }).click()
  await expectAccessible(page, 'Test-Postfach')
  await page.getByRole('listitem').filter({ hasText: email }).getByRole('link', { name: 'E-Mail-Adresse bestätigen' }).click()
  await expect(page.getByRole('heading', { name: 'E-Mail-Adresse bestätigt' })).toBeVisible()
  await page.getByRole('button', { name: 'Zur Anmeldung' }).click()
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill('Sicher123!')
  await page.locator('button[type=submit]').click()

  // Ohne Profil führt die App zuerst zum Profilformular
  await expect(page.getByRole('heading', { level: 1, name: 'Dein Bewerberprofil' })).toBeVisible()
  await expectAccessible(page, 'Profilformular')
  await page.getByLabel('Vollständiger Name *').fill('Nele Neumann')
  await page.getByLabel('Gewünschte Position').fill('Junior Frontend Developer')
  await page.getByRole('button', { name: /Profil erstellen/ }).click()

  await expect(page.getByRole('heading', { name: 'Dein Profil ist gespeichert' })).toBeVisible()
  await page.getByRole('button', { name: /^Weiter/ }).click()

  await expect(page.getByRole('heading', { name: 'Welche Stelle suchst du?' })).toBeVisible()
  await expectAccessible(page, 'Jobkategorie')
  await page.getByRole('button', { name: /Fragen beantworten/ }).click()

  await expect(page.getByRole('heading', { name: 'Wie möchtest du starten?' })).toBeVisible()
  await expectAccessible(page, 'Fragebogen-Einstieg')
  await shot(page, '21-schnellstart')
  await page.getByRole('button', { name: /Schnellstart.*11 Pflichtfragen/ }).click()

  // Nur Pflichtfragen beantworten, Schritt für Schritt
  const choose = (question, option) =>
    page.getByRole('group', { name: question }).getByRole('button', { name: option, exact: true }).click()
  const next = async (category) => {
    await page.getByRole('button', { name: `Weiter: ${category}` }).click()
    await expect(page.getByRole('heading', { level: 2, name: category })).toBeFocused()
  }

  await expect(page.getByText('Schritt 1 von 6')).toBeVisible()
  await choose(/Mit welchen Technologien/, 'React')
  await choose(/Welche Bereiche der Entwicklung/, 'Frontend')
  await next('Zusammenarbeit')
  await choose(/Wie möchtest du am liebsten arbeiten/, 'Mischung aus beidem')
  await choose(/Wie viel Verantwortung/, '3 von 5')
  await next('Lernen und Entwicklung')
  await choose(/strukturierte Einarbeitung/, '4 von 5')
  await choose(/langfristig entwickeln/, 'Frontend')
  await next('Rahmenbedingungen')
  await choose(/In welchem Arbeitsmodell/, 'Hybrid')
  await page.getByRole('button', { name: 'Muss für mich' }).click()
  await expect(page.getByText('1 von 3 Muss vergeben')).toBeVisible()
  await next('Werte')
  await choose(/ersten Arbeitgeber besonders wichtig/, 'Mentoring')
  await next('Persönlich')
  await page.getByLabel(/Warum hast du dich für die Softwareentwicklung/).fill('Ich möchte im Team lernen.')
  await page.getByLabel(/Wie gehst du vor/).fill('Ich versuche es zuerst selbst und frage dann nach Hilfe.')
  await page.getByLabel(/Was erwartest du von deinem ersten Arbeitgeber/).fill('Feedback und Mentoring.')
  await page.getByRole('button', { name: 'Antworten speichern' }).click()

  await expect(page.getByRole('heading', { name: 'Jobs für Junior Developer' })).toBeVisible()
  await expect(page.getByText('TechBau GmbH').first()).toBeVisible()

  // Nach dem Neuladen bleibt die neue Nutzerin angemeldet, Profil und Antworten sind gespeichert
  await page.reload()
  await expect(page.getByText('TechBau GmbH').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Nele Neumann/ })).toBeVisible()
})

test('Passwort vergessen: neues Passwort über den Link aus dem Test-Postfach', async ({ page }) => {
  const email = `vergesslich-${Date.now()}@example.com`
  await createAccount({ email, password: 'Sicher123!', name: 'Vera Vergesslich' })

  await page.goto('/')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByRole('button', { name: 'Passwort vergessen?' }).click()
  await expectAccessible(page, 'Passwort vergessen')
  await page.getByRole('button', { name: 'Link anfordern' }).click()
  await expect(page.getByText(/Falls es ein Konto mit dieser Adresse gibt/)).toBeVisible()

  await page.goto(await mailLink(email))
  await page.getByLabel('Neues Passwort').fill('NochSicherer1!')
  await expectAccessible(page, 'Neues Passwort')
  await page.getByRole('button', { name: 'Passwort speichern' }).click()
  await page.getByRole('button', { name: 'Zur Anmeldung' }).click()

  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill('NochSicherer1!')
  await page.locator('button[type=submit]').click()
  await expect(page.getByRole('heading', { name: 'Welche Stelle suchst du?' })).toBeVisible()
})
