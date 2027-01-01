import { expect, test } from '@playwright/test'
import { newAgent } from './agents.ts'

test.use({ viewport: { width: 390, height: 780 }, hasTouch: true })

test('a phone shows one screen at a time, and the back button works', async ({
  page,
  request,
}) => {
  const agent = newAgent(request)
  await agent.report('input.required', { kind: 'approval', tool: 'Bash' })
  const title = page.getByRole('heading', { level: 2 })

  await page.goto('/')
  await expect(title).toHaveText('Status board')

  await page.getByRole('link', { name: 'Attention' }).tap()
  await page.getByText(agent.name).tap()
  await expect(title).toHaveText('Agent profile')
  await expect(page.getByRole('main')).toContainText('Wants to use Bash')

  await page.goBack()
  await expect(title).toHaveText('Needs attention')
  await page.goBack()
  await expect(title).toHaveText('Status board')
})

test('a phone finds an agent and keeps the menu out of the way', async ({
  page,
  request,
}) => {
  const agent = newAgent(request)
  await agent.report('agent.started')
  await page.goto('/')
  await expect(page.getByRole('status').first()).toHaveText('Live')

  const menu = page.getByRole('button', { name: 'Counts and themes' })
  await expect(page.getByText('Dark', { exact: true })).toBeHidden()
  await menu.tap()
  await page.getByText('Dark', { exact: true }).tap()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Dark', { exact: true })).toBeHidden()

  await page.locator('header label[for]').tap()
  await page.getByRole('combobox').fill(agent.name)
  await page.getByRole('option').first().tap()
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(agent.name)
})
