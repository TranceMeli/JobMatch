import path from 'node:path'
import { expect } from '@playwright/test'
import { SCREENSHOT_DIR } from './env.js'

/** Speichert einen Screenshot für test.md – erst wenn die Icon-Schrift geladen ist. */
export async function shot(page, name, options = {}) {
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), ...options })
}

export async function login(page, email, password) {
  await page.goto('/')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.locator('button[type=submit]').click()
  await expect(page.getByRole('button', { name: /Kontomenü|Default User|TechBau GmbH/ })).toBeVisible()
}

export async function logout(page) {
  await page.locator('button[aria-haspopup=menu]').click()
  await page.getByRole('menuitem', { name: /Abmelden/ }).click()
  await expect(page.getByLabel('E-Mail')).toBeVisible()
}
