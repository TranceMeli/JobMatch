import { test, expect } from '@playwright/test'
import { shot, login } from './helpers.js'

test('Handy: Tab-Leiste unten, kein waagerechtes Scrollen, Fußleiste frei', async ({ page }) => {
  await login(page, 'user@jobmatch.com', 'User123!')

  const tabs = page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button')
  await expect(tabs).toHaveCount(4)
  await tabs.filter({ hasText: 'Fragen' }).click()
  await expect(page.getByRole('heading', { name: 'Deine Antworten' })).toBeVisible()
  await expect(tabs.filter({ hasText: 'Fragen' })).toHaveAttribute('aria-current', 'page')

  const layout = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    const footer = document.querySelector('footer').getBoundingClientRect()
    const tabBar = document.querySelector('nav[aria-label=Hauptnavigation]').getBoundingClientRect()
    return { horizontalScroll: document.documentElement.scrollWidth > window.innerWidth, overlap: footer.bottom > tabBar.top + 1 }
  })
  expect(layout).toEqual({ horizontalScroll: false, overlap: false })

  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, '11-mobil-tab-leiste')
})
