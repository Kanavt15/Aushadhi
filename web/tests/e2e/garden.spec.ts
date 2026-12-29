import { expect, test as base, type Page } from '@playwright/test'
import saved from '../../src/ask/saved.json' with { type: 'json' }
import { AREA_NAMES, plantById, PLANTS, PLANTS_BY_AREA, type PlantId } from '../../src/plants'
import testPhotos from '../photos/photos.json' with { type: 'json' }
import { steppedClock } from './harness'

// Without a GPU a frame takes seconds. In CI the clock is stepped by hand, so only the frames a test
// asks for are drawn. On a normal machine the garden runs live.
const stepped = !!process.env.CI

// Every test also fails on a page error, a console error or a request that did not load.
const test = base.extend<{ garden: Page }>({
  garden: async ({ page }, use) => {
    const problems: string[] = []
    page.on('pageerror', e => problems.push(String(e)))
    // The chat tests make the API fail on purpose.
    page.on('console', m => m.type() === 'error' && !m.location().url.includes('/health') && problems.push(m.text()))
    page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
    if (stepped) await page.addInitScript(steppedClock)
    await page.goto('./')
    await page.locator('canvas').waitFor({ timeout: 60_000 })
    if (stepped) await page.evaluate(() => window.__advance(1, 50))
    await expect(page.getByText('Growing the garden')).toBeHidden({ timeout: 60_000 })
    await use(page)
    expect(problems).toEqual([])
  },
})
// Software rendering in CI is slow, so draw fewer pixels there.
if (stepped) test.use({ viewport: { width: 800, height: 600 } })

test('each area shows its plants, and each plant opens its own card', async ({ garden }) => {
  for (const { name, plants } of PLANTS_BY_AREA) {
    await garden.getByRole('button', { name, exact: true }).click()
    for (const plant of plants) {
      const button = garden.getByRole('button', { name: plant.name, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
      const card = garden.getByRole('region', { name: plant.name, exact: true })
      await expect(card).toContainText(plant.botanicalName)
      await expect(card).toContainText(plant.description)
    }
  }
  await garden.getByRole('button', { name: 'Back to the garden' }).click()
  await expect(garden.getByRole('heading', { level: 2 })).toHaveCount(0)
})

test('a part can be lit, and lighting the root opens the ground', async ({ garden }) => {
  await garden.getByRole('button', { name: AREA_NAMES.shade, exact: true }).click()
  await garden.getByRole('button', { name: 'Turmeric', exact: true }).click()
  const parts = garden.getByRole('group', { name: 'Light up a part' })
  const [leaves, roots] = ['Leaves', 'Roots'].map(name => parts.getByRole('button', { name }))
  await leaves!.click()
  await expect(leaves!).toHaveAttribute('aria-pressed', 'true')
  await roots!.click()
  await expect(roots!).toHaveAttribute('aria-pressed', 'true')
  await expect(leaves!).toHaveAttribute('aria-pressed', 'false')
  if (stepped) await garden.evaluate(() => window.__advance(2, 50)) // draw the open ground; a shader error fails the test
  await roots!.click()
  await expect(roots!).toHaveAttribute('aria-pressed', 'false')
})

test('two plants can be compared from a card, and the monsoon switched on', async ({ garden }) => {
  await garden.getByRole('button', { name: AREA_NAMES.shade, exact: true }).click()
  await garden.getByRole('button', { name: 'Turmeric', exact: true }).click()
  await garden.getByLabel('Compare Turmeric with').selectOption({ label: 'Ginger' })
  const panel = garden.getByRole('region', { name: 'Compare' })
  await expect(panel.getByRole('columnheader')).toHaveText([/Turmeric/, /Ginger/])
  await expect(panel.getByRole('row', { name: /^Trial in people/ })).toBeVisible()
  if (stepped) await garden.evaluate(() => window.__advance(2, 50))
  await panel.getByRole('button', { name: 'Stop comparing' }).click()
  await expect(panel).toBeHidden()
  const monsoon = garden.getByRole('button', { name: 'Monsoon' })
  await monsoon.click()
  await expect(monsoon).toHaveAttribute('aria-pressed', 'true')
  if (stepped) await garden.evaluate(() => window.__advance(2, 50))
})

test('the time slider works from the keyboard and names the time of day', async ({ garden }) => {
  const slider = garden.getByLabel('Time of day')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Golden hour')
  await slider.focus()
  await garden.keyboard.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Night')
  await garden.keyboard.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Dawn')
})

test('every effect, quality and frame rate can be switched', async ({ garden }) => {
  await garden.getByRole('button', { name: 'Effects' }).click()
  for (const box of await garden.getByRole('checkbox').all()) {
    await expect(box).toBeChecked()
    await box.click()
    await expect(box).not.toBeChecked()
  }
  for (const [group, names] of [['Quality', ['High', 'Light', 'Auto']], ['Frames a second', ['30', '60', 'Max', 'Auto']]] as const)
    for (const name of names) {
      const button = garden.getByRole('group', { name: group }).getByRole('button', { name, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
    }
  if (stepped) await garden.evaluate(() => window.__advance(2, 600)) // the numbers appear twice a second
  await expect(garden.getByText(/frames a second · \d+ draw calls/)).toBeVisible({ timeout: 30_000 })
})

test('everything can be reached with Tab', async ({ garden }) => {
  const reached = new Set<string>()
  for (let i = 0; i < 22; i++) {
    await garden.keyboard.press('Tab')
    reached.add(await garden.evaluate(() => {
      const e = document.activeElement!
      return e.tagName === 'CANVAS' ? 'canvas' : e.getAttribute('aria-label') ?? e.textContent ?? ''
    }))
  }
  for (const name of ['canvas', 'Effects', 'Time of day', ...Object.values(AREA_NAMES), ...PLANTS.filter(p => p.area === 'kitchen').map(p => p.name)])
    expect([...reached]).toContain(name)
})

test('on a phone, the controls fit the screen', async ({ garden }) => {
  await garden.setViewportSize({ width: 390, height: 844 })
  await garden.getByRole('button', { name: 'Tulsi', exact: true }).click()
  for (const target of [garden.getByRole('region', { name: 'Tulsi', exact: true }), garden.getByLabel('Time of day'), garden.getByRole('button', { name: 'Effects' })]) {
    const box = (await target.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(box.y + box.height).toBeLessThanOrEqual(844)
  }
})

// The API is played by the test, so these need no server, model or database.
const passage = {
  id: 'PMC1#000', title: 'A trial of ashwagandha root', section: 'Results', passage: 'Adults who took the root slept longer.',
  url: 'https://example.org/PMC1', licence: 'CC BY', year: 2024, evidence: 'human_trial',
}
async function playApi(page: Page, ...events: object[]) {
  await page.route('**/health', route => route.fulfill({ json: { ok: true }, headers: { 'access-control-allow-origin': '*' } }))
  await page.route('**/ask', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    : route.fulfill({ contentType: 'text/event-stream', headers: { 'access-control-allow-origin': '*' }, body: [...events, { event: 'done' }].map(e => `data: ${JSON.stringify(e)}\n\n`).join('') }))
}
async function askQuestion(page: Page, question: string) {
  await page.getByRole('button', { name: 'Ask', exact: true }).first().click()
  await page.getByLabel('Your question').fill(question)
  await page.keyboard.press('Enter')
}
const deployed = !!process.env.PAGE_URL // the live site may have no API

test('an answer shows its evidence and source, and the garden shows the plant and its root', async ({ garden }) => {
  test.skip(deployed)
  await playApi(garden,
    { event: 'claim', text: 'Adults who took the root slept longer.', language: 'en', evidence: 'human_trial', sources: [passage] },
    { event: 'answered', actions: [{ action: 'flyTo', plantId: 'ashwagandha' }, { action: 'highlightPart', plantId: 'ashwagandha', part: 'root' }, { action: 'explode' }] })
  await askQuestion(garden, 'Does ashwagandha help sleep?')
  const panel = garden.getByRole('region', { name: 'Ask the garden' })
  await expect(panel.getByRole('listitem')).toContainText('Trial in people')
  await panel.getByRole('button', { name: 'Source 1: A trial of ashwagandha root' }).click()
  await expect(panel.getByRole('article', { name: 'Source' })).toContainText('Licence: CC BY')
  await expect(panel.getByRole('link', { name: 'Read the article' })).toHaveAttribute('href', passage.url)
  await garden.keyboard.press('Escape')
  await expect(garden.getByRole('region', { name: 'Ashwagandha', exact: true }).getByRole('button', { name: 'Roots' })).toHaveAttribute('aria-pressed', 'true')
})

test('an emergency shows 112 above everything else', async ({ garden }) => {
  test.skip(deployed)
  await playApi(garden, { event: 'emergency', text: 'Call 112 now.' })
  await askQuestion(garden, 'My child swallowed neem oil')
  await expect(garden.getByRole('alert').getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112')
})

test('when the name means two plants, the choice is sent back', async ({ garden }) => {
  test.skip(deployed)
  await playApi(garden, { event: 'which_plant', text: 'Which one?', options: [{ plantId: 'brahmi', name: 'Bacopa monnieri' }, { plantId: 'mandukaparni', name: 'Centella asiatica' }] })
  await askQuestion(garden, 'Does Brahmi improve memory?')
  const sent = garden.waitForRequest(r => r.url().endsWith('/ask') && r.method() === 'POST')
  await garden.getByRole('button', { name: 'Centella asiatica' }).click()
  expect((await sent).postDataJSON()).toMatchObject({ question: 'Does Brahmi improve memory?', plant: 'mandukaparni' })
})

test('without the API, the five saved answers are shown and labelled', async ({ garden }) => {
  await garden.route('**/health', route => route.abort())
  await garden.getByRole('button', { name: 'Ask', exact: true }).click()
  const list = garden.getByRole('list', { name: 'Saved answers' })
  await expect(list.getByRole('listitem')).toHaveCount(5)
  for (const { question } of saved.answers) {
    await list.getByRole('button', { name: question }).click()
    await expect(garden.getByText(`Saved answer from ${saved.recorded}`)).toBeVisible()
    await expect(garden.getByRole('button', { name: /^Source 1:/ }).first()).toBeVisible()
  }
})

test('a photo of a plant is named on the device, and is not sent anywhere', async ({ garden }) => {
  test.slow() // it loads a 24 MB model
  await garden.getByRole('button', { name: 'Ask', exact: true }).first().click()
  await garden.getByRole('button', { name: 'Photo of a plant' }).click()
  await expect(garden.getByText('Never eat or use a plant because of this result.')).toBeVisible()
  const sent: string[] = []
  garden.on('request', r => (r.method() !== 'GET' || r.postData()) && sent.push(r.url()))
  const panel = garden.getByRole('article', { name: 'Identify a plant' }), first = panel.getByRole('listitem').first()
  for (const { file, plant, percent, sure } of testPhotos.photos) {
    const { name } = plantById(plant as PlantId)
    await panel.locator('input[type=file]').setInputFiles(`tests/photos/${file}`)
    await expect(panel.getByRole('heading')).toHaveText(sure ? `This may be ${name}` : 'Not sure', { timeout: 120_000 })
    await expect(panel.getByRole('listitem')).toHaveCount(3)
    await expect(first).toContainText(name)
    // Close to what Python gives. Browsers shrink a photo a little differently; leaf/browser.json has the results of all test photos.
    expect(Math.abs(parseInt((await first.locator('span').textContent())!) - percent)).toBeLessThanOrEqual(10)
  }
  expect(sent).toEqual([])
})

base('the quality page shows the results and the questions that went wrong', async ({ page }) => {
  await page.goto('./evals/')
  await expect(page.getByRole('heading', { name: 'How well does it answer?' })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Claims supported by their citation/ })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(/^\d+ of 50$/)
  await page.locator('details.wrong').first().locator('summary').click()
  await expect(page.getByText(/^Expected .* Got /).first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

base('the plant list finds a plant by its name in any language and leads to its page', async ({ page }) => {
  await page.goto('./plants/')
  const tiles = page.getByRole('main').getByRole('listitem')
  await expect(tiles).toHaveCount(PLANTS.length)
  for (const name of ['कडुलिंब', 'नीम', 'azadirachta', 'Neem']) {
    await page.getByLabel('Find a plant').fill(name)
    await expect(tiles).toHaveCount(1)
  }
  await page.getByLabel('Find a plant').fill('rose')
  await expect(page.getByRole('status')).toHaveText(/plants\.$/)
  await page.getByLabel('Find a plant').fill('no such plant')
  await page.getByRole('button', { name: 'Show all plants' }).click()
  await page.getByLabel('Part of the garden').selectOption(AREA_NAMES.water)
  await expect(tiles).toHaveCount(PLANTS_BY_AREA.find(a => a.area === 'water')!.plants.length)
  await tiles.filter({ hasText: 'Brahmi' }).getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Brahmi' })).toBeVisible()
})

base('a plant page shows risks first, the passage behind each note, and the root', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', e => problems.push(String(e)))
  page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  await page.goto('./plants/ashwagandha/')
  await expect(page).toHaveTitle('Ashwagandha (Withania somnifera), Aushadhi')
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('Risks and interactions')
  const risks = page.getByRole('region', { name: 'Risks and interactions' })
  await expect(risks).toContainText('pregnan')
  await risks.getByText('Read the source').first().click()
  await expect(risks.locator('blockquote').first()).toBeVisible()
  await expect(risks.locator('figcaption').first()).toContainText('Licence:')
  await page.getByRole('button', { name: 'Root' }).click()
  await expect(page.getByAltText('The root of Ashwagandha, with the ground opened')).toHaveCSS('opacity', '1')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(problems).toEqual([])
})

base('every plant has a page of its own, with its picture', async ({ request }) => {
  for (const { id, name, botanicalName } of PLANTS) {
    expect(await (await request.get(`./plants/${id}/`)).text()).toContain(`<title>${name} (${botanicalName}), Aushadhi</title>`)
    for (const file of [id, `${id}-small`]) expect((await request.get(`./photos/${file}.webp`)).headers()['content-type']).toBe('image/webp')
  }
})

test('a plant page leads to that plant in the garden, ready for a question', async ({ garden }) => {
  await garden.goto('./plants/turmeric/')
  await garden.route('**/health', route => route.abort())
  await garden.getByRole('link', { name: 'Ask about Turmeric' }).click()
  await expect(garden.getByRole('region', { name: 'Ask the garden' })).toBeVisible()
  if (stepped) await garden.evaluate(() => window.__advance(1, 50))
  await garden.getByRole('button', { name: 'Close' }).click()
  await expect(garden.getByRole('region', { name: 'Turmeric', exact: true })).toBeVisible({ timeout: 60_000 })
})

base('without WebGL, the plants are shown as a list', async ({ page }) => {
  await page.addInitScript(() => void (HTMLCanvasElement.prototype.getContext = () => null))
  await page.goto('./')
  await expect(page.getByText('The 3D garden could not start')).toBeVisible({ timeout: 30_000 })
  for (const plant of PLANTS) await expect(page.getByRole('heading', { name: plant.name, exact: true })).toBeVisible()
})
