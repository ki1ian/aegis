import { expect, test, type Page } from '@playwright/test'
import { newAgent } from './agents.ts'

const board = (page: Page) => page.getByRole('table', { name: 'Agents' })
const line = (page: Page, name: string) =>
  board(page).getByRole('row').filter({ hasText: name })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText('Live')
})

test('an agent is followed from its start to its end, without a reload', async ({
  page,
  request,
}) => {
  const agent = newAgent(request)
  const attention = page.getByRole('list', { name: 'Needs attention' })

  await agent.report('agent.started')
  await expect(line(page, agent.name)).toContainText('Idle')

  await agent.report('task.started')
  await expect(line(page, agent.name)).toContainText('Active')

  await agent.report('input.required', { kind: 'approval', tool: 'Bash' })
  await expect(line(page, agent.name)).toContainText('Waiting')
  await expect(attention).toContainText(agent.name)

  await agent.report('tool.finished', { tool: 'Bash', outcome: 'ok' })
  await expect(line(page, agent.name)).toContainText('Active')
  await expect(attention.getByText(agent.name)).toHaveCount(0)

  await agent.report('agent.stopped')
  await expect(line(page, agent.name)).toContainText('Offline')
})

test('a click on an agent shows its profile, where it can be renamed', async ({
  page,
  request,
}) => {
  const agent = newAgent(request)
  await agent.report('task.failed', { reason: 'rate_limit' })

  await line(page, agent.name).click()
  const profile = page.getByRole('region', { name: 'Agent profile' })
  await expect(profile).toContainText('Fault')
  await expect(profile).toContainText('browser-test')

  const newName = `${agent.name} renamed`
  await profile.getByRole('button', { name: 'Rename' }).click()
  await profile.getByRole('textbox').fill(newName)
  await page.keyboard.press('Enter')
  await expect(line(page, newName)).toBeVisible()

  // The name is kept by the server, not only by the page.
  await page.reload()
  await expect(line(page, newName)).toBeVisible()
})

test('an agent that is over can be deleted for good', async ({
  page,
  request,
}) => {
  const agent = newAgent(request)
  await agent.report('agent.started')
  await line(page, agent.name).click()
  const profile = page.getByRole('region', { name: 'Agent profile' })
  await expect(profile).toContainText(agent.name)
  await expect(profile.getByRole('button', { name: 'Delete' })).toBeHidden()

  await agent.report('agent.stopped')
  await profile.getByRole('button', { name: 'Delete' }).click()
  await profile.getByRole('button', { name: 'Delete for good' }).click()
  await expect(profile).toContainText('Select an agent')
  await expect(line(page, agent.name)).toBeHidden()

  await page.reload()
  await expect(page.getByRole('status')).toHaveText('Live')
  await expect(line(page, agent.name)).toBeHidden()
})

test('the page says when the server is gone, and catches up when it is back', async ({
  page,
  request,
  context,
}) => {
  const agent = newAgent(request)
  await agent.report('task.started')
  await expect(line(page, agent.name)).toContainText('Active')

  await context.route('**/api/v1/stream', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Connection lost')

  await agent.report('task.completed')
  await context.unroute('**/api/v1/stream')
  await expect(page.getByRole('status')).toHaveText('Live', { timeout: 15_000 })
  await expect(line(page, agent.name)).toContainText('Idle')
})

test('the event log finds what an agent did', async ({ page, request }) => {
  const agent = newAgent(request)
  await agent.report('tool.started', { tool: 'Unusual' })

  await page.keyboard.press('l')
  const log = page.getByRole('dialog', { name: 'Event log' })
  await log.getByLabel('Search for').fill('Unusual')
  await expect(log.getByLabel('Events found')).toContainText(agent.name)
})

test('the large map has an address of its own', async ({ page }) => {
  await page.keyboard.press('m')
  await expect(page.getByRole('heading', { name: 'Network map' })).toBeVisible()
  await expect(page).toHaveURL(/#map$/)

  await page.reload()
  await expect(page.getByLabel('Agents on the map')).toBeVisible()

  await page.goBack()
  await expect(board(page)).toBeVisible()
})

test('the chosen theme is still there after a reload', async ({ page }) => {
  await page.getByText('Light', { exact: true }).click()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked()
})

test('the telemetry fits without scrolling in a window of usual height', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 880 })
  const hidden = await page
    .getByRole('region', { name: 'Telemetry' })
    .getByText('Events per minute as a table')
    .evaluate((summary) => {
      const body = summary.closest('section')!.lastElementChild!
      return body.scrollHeight - body.clientHeight
    })
  expect(hidden, 'pixels to scroll').toBe(0)
})
