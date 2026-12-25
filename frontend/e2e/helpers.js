import path from 'node:path'
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { SCREENSHOT_DIR } from './env.js'

/** Speichert einen Screenshot für test.md – erst wenn die Icon-Schrift geladen ist. */
export async function shot(page, name, options = {}) {
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
  // Ganze Seite: nach oben scrollen, sonst klebt die mitlaufende Navigation mitten im Bild
  if (options.fullPage) await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), ...options })
}

/** Prüft die aktuelle Ansicht mit axe gegen WCAG 2.2 AA. Jeder Verstoß lässt den Test scheitern. */
export async function expectAccessible(page, name) {
  // Erst messen, wenn Überblendungen fertig sind: Zwischenfarben ergeben sonst zufällige Kontrastfehler
  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
    await Promise.allSettled(finite.map((a) => a.finished))
  })
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()

  test.info().annotations.push({ type: 'axe', description: `${name}: ${violations.length}` })
  const summary = violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect.soft(summary, `axe-Verstöße auf „${name}“`).toEqual([])
}

export async function login(page, email, password) {
  await page.goto('/')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort').fill(password)
  await page.locator('button[type=submit]').click()
  await expect(page.locator('button[aria-haspopup=menu]')).toBeVisible()
}

export async function logout(page) {
  await page.locator('button[aria-haspopup=menu]').click()
  await page.getByRole('menuitem', { name: /Abmelden/ }).click()
  await expect(page.getByLabel('E-Mail')).toBeVisible()
}
