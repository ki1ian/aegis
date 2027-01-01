import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { newAgent } from './agents.ts'

const SIZES = [
  { name: 'small phone', width: 320, height: 640 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'wide monitor', width: 2560, height: 1440 },
]

async function expectNoProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(
    violations.map(({ id, nodes }) => [id, ...nodes.map(({ html }) => html)]),
  ).toEqual([])

  const sideways = await page
    .locator('html')
    .evaluate((html) => html.scrollWidth - html.clientWidth)
  expect(sideways, 'pixels that stick out at the side').toBeLessThanOrEqual(0)
}

async function open(page: Page, address: string) {
  await page.goto(address)
  await expect(page.getByRole('status')).toHaveText('Live')
}

test.beforeEach(async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const agent = newAgent(request)
  await agent.report('task.failed', { reason: 'rate_limit' })
  await open(page, '/')
  await page
    .getByRole('list', { name: 'Needs attention' })
    .getByText(agent.name)
    .click()
})

for (const { name, ...size } of SIZES) {
  test(`everything can be used on a ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    await expectNoProblems(page)

    await page.keyboard.press('/')
    await expect(page.getByRole('listbox', { name: 'Results' })).toBeVisible()
    await expectNoProblems(page)
    await page.keyboard.press('Escape')

    await page.keyboard.press('l')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoProblems(page)
    await page.keyboard.press('Escape')

    for (const address of ['/#map', '/#attention', '/#activity']) {
      await open(page, address)
      await expectNoProblems(page)
    }
  })
}

for (const theme of ['Dark', 'Light']) {
  test(`the ${theme} theme can be read by everyone`, async ({ page }) => {
    await page.getByText(theme, { exact: true }).click()
    await expectNoProblems(page)
  })
}

test('the names of agents are readable on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const name = page.getByRole('row').getByRole('button').first()
  // The board is built anew for the new size, so the first look can find nothing.
  await expect
    .poll(async () => (await name.boundingBox())?.width)
    .toBeGreaterThan(100)
})
