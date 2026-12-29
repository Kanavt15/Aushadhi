import { expect, test as base, type Locator, type Page } from '@playwright/test'
import saved from '../../src/ask/saved.json' with { type: 'json' }
import { AREA_NAMES, plantById, PLANTS, PLANTS_BY_AREA, type PlantId } from '../../src/plants'
import testPhotos from '../photos/photos.json' with { type: 'json' }
import { steppedClock } from './harness'

// Without a GPU a frame takes seconds. In CI the clock is stepped by hand, so only the frames a test
// asks for are drawn. On a normal machine the garden runs live.
const stepped = !!process.env.CI

/** Waits until the garden is on screen. Call it after every new address. */
async function grown(page: Page) {
  await page.locator('canvas').waitFor({ timeout: 60_000 })
  if (stepped) await page.evaluate(() => window.__advance(1, 50))
  await expect(page.getByText('Growing the garden')).toBeHidden({ timeout: 60_000 })
}

// Every test also fails on a page error, a console error or a request that did not load.
const test = base.extend<{ garden: Page }>({
  garden: async ({ page }, use) => {
    const problems: string[] = []
    page.on('pageerror', e => problems.push(String(e)))
    // Some tests make the API fail on purpose.
    page.on('console', m => m.type() === 'error' && !/\/(health|ask)$/.test(m.location().url) && problems.push(m.text()))
    page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
    if (stepped) await page.addInitScript(steppedClock)
    await page.goto('./')
    await grown(page)
    await use(page)
    expect(problems).toEqual([])
  },
})
// Software rendering in CI is slow, so draw fewer pixels there.
if (stepped) test.use({ viewport: { width: 800, height: 600 } })

/** Draws a few frames where the clock is stepped. A shader error then fails the test. */
const draw = async (page: Page, frames = 2, ms = 50) => {
  if (stepped) await page.evaluate(([n, ms]) => window.__advance(n!, ms!), [frames, ms])
}
const tools = (page: Page) => page.getByRole('navigation', { name: 'Garden' })
const sheet = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const close = (page: Page) => page.getByRole('button', { name: 'Close' }).click()
/** Finds a plant through the Ask bar, as a visitor who knows its name would. */
async function openPlant(page: Page, name: string) {
  await page.getByLabel('Your question').fill(name)
  await page.getByRole('list', { name: 'Suggestions' }).getByRole('button', { name: new RegExp(`^${name}`) }).first().click()
  await expect(sheet(page, name)).toBeVisible()
}
async function askQuestion(page: Page, question: string) {
  await page.getByLabel('Your question').fill(question)
  await page.keyboard.press('Enter')
}
const answer = (page: Page) => sheet(page, 'Ask the garden').getByRole('article').last()

test('the list shows every plant by its place, and each opens its own sheet', async ({ garden }) => {
  const list = sheet(garden, 'Plants')
  for (const { name, plants } of PLANTS_BY_AREA) {
    await tools(garden).getByRole('button', { name: 'Plants' }).click()
    await expect(list.getByRole('region', { name, exact: true }).getByRole('listitem')).toHaveCount(plants.length)
    const plant = plants[0]!
    await list.getByRole('button', { name: new RegExp(`^${plant.name} `) }).click()
    await expect(sheet(garden, plant.name)).toContainText(plant.botanicalName)
    await expect(sheet(garden, plant.name)).toContainText(plant.description)
  }
  await close(garden)
  await expect(garden.locator('.sheet')).toHaveCount(0)
})

test('a plant sheet has the risks first, the other notes, and every source', async ({ garden }) => {
  await openPlant(garden, 'Ashwagandha')
  const plant = sheet(garden, 'Ashwagandha')
  await expect(plant.getByRole('region', { name: 'Risks and interactions' })).toContainText('pregnan')
  const titles = await plant.getByRole('heading', { level: 2 }).allTextContents()
  expect(titles[1]).toBe('Risks and interactions') // the first is the name of the plant
  await plant.getByRole('navigation', { name: 'On this sheet' }).getByRole('link', { name: /^Sources/ }).click()
  await expect(plant.getByRole('heading', { name: /^All \d+ sources about Ashwagandha$/ })).toBeInViewport()
})

test('a part can be lit, and lighting the root opens the ground', async ({ garden }) => {
  await openPlant(garden, 'Turmeric')
  const parts = garden.getByRole('group', { name: 'Light up a part' })
  const [leaves, roots] = ['Leaves', 'Roots'].map(name => parts.getByRole('button', { name }))
  await leaves!.click()
  await expect(leaves!).toHaveAttribute('aria-pressed', 'true')
  await roots!.click()
  await expect(roots!).toHaveAttribute('aria-pressed', 'true')
  await expect(leaves!).toHaveAttribute('aria-pressed', 'false')
  await draw(garden)
  await roots!.click()
  await expect(roots!).toHaveAttribute('aria-pressed', 'false')
})

test('two plants can be compared, and stay side by side until that is closed', async ({ garden }) => {
  await openPlant(garden, 'Turmeric')
  await garden.getByLabel('Compare Turmeric with').selectOption({ label: 'Ginger' })
  const compare = sheet(garden, 'Compare')
  await expect(compare.getByRole('columnheader')).toHaveText([/Turmeric/, /Ginger/])
  await expect(compare.getByRole('row', { name: /^Trial in people/ })).toBeVisible()
  await expect(compare.getByRole('region', { name: 'Risks and interactions' }).getByRole('listitem').first()).toBeVisible()
  await draw(garden)
  await tools(garden).getByRole('button', { name: 'Notes' }).click()
  await close(garden)
  await expect(compare).toBeVisible()
  await close(garden)
  await expect(garden.locator('.sheet')).toHaveCount(0)
})

test('the hour and the monsoon can be changed from the keyboard', async ({ garden }) => {
  const slider = garden.getByLabel('Time of day')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Golden hour')
  await slider.focus()
  await garden.keyboard.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Night')
  await garden.keyboard.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Dawn')
  const monsoon = garden.getByRole('button', { name: 'Monsoon' })
  await monsoon.press('Enter')
  await expect(monsoon).toHaveAttribute('aria-pressed', 'true')
  await draw(garden)
})

test('every effect, quality and frame rate can be switched', async ({ garden }) => {
  await tools(garden).getByRole('button', { name: 'Picture' }).click()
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
  await draw(garden, 2, 600) // the numbers appear twice a second
  await expect(garden.getByText(/frames a second, \d+ draw calls/)).toBeVisible({ timeout: 30_000 })
})

test('everything can be reached with Tab, and a slash leads to the question', async ({ garden }) => {
  const reached = new Set<string>(), focused = () => garden.evaluate(() => {
    const e = document.activeElement!
    return e.tagName === 'CANVAS' ? 'canvas' : e.getAttribute('aria-label') ?? e.textContent ?? ''
  })
  for (let i = 0; i < 16; i++) {
    await garden.keyboard.press('Tab')
    reached.add(await focused())
  }
  for (const name of ['canvas', 'Walk', 'Tour', 'Plants', 'Notes', 'Picture', 'Open the large map', 'Time of day', 'Monsoon', 'Your question'])
    expect([...reached]).toContain(name)
  await tools(garden).getByRole('button', { name: 'Walk' }).focus()
  await garden.keyboard.press('/')
  expect(await focused()).toBe('Your question')
  await expect(garden.getByRole('list', { name: 'Suggestions' }).getByRole('listitem')).toHaveCount(6)
  await garden.keyboard.press('ArrowDown')
  expect(await focused()).toBe('Does ashwagandha help people sleep?')
})

test('on foot, the keys walk through the garden', async ({ garden }) => {
  const you = () => garden.locator('.map-you').first().getAttribute('transform')
  await tools(garden).getByRole('button', { name: 'Walk' }).click()
  await expect(garden.getByText('Walk with W A S D')).toBeVisible()
  await draw(garden)
  const before = await you()
  await garden.keyboard.down('w')
  if (stepped) await draw(garden, 8, 100)
  else await garden.waitForTimeout(700)
  await garden.keyboard.up('w')
  expect(await you()).not.toBe(before)
  await tools(garden).getByRole('button', { name: 'Walk' }).click()
  await expect(garden.getByText('Walk with W A S D')).toBeHidden()
})

test.describe('with reduced motion, a visitor on foot is there at once', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('the tour goes from stop to stop, and the visitor can stay at one', async ({ garden }) => {
    await tools(garden).getByRole('button', { name: 'Tour' }).click()
    const tour = sheet(garden, 'Guided tour')
    await expect(tour.getByRole('heading', { name: 'The altar in the middle' })).toBeVisible()
    await expect(tour.getByText('Read the source').first()).toBeVisible()
    await tour.getByRole('button', { name: 'Next: Turmeric' }).click()
    await expect(tour.getByRole('heading', { name: 'The part that is used is under the ground' })).toBeVisible()
    await draw(garden)
    await tour.getByRole('button', { name: /^Stop 8/ }).click()
    await expect(tour.getByRole('button', { name: 'End the tour' }).last()).toHaveText('End the tour')
    await tour.getByRole('button', { name: 'All about Ashwagandha' }).click()
    await expect(tour).toBeHidden()
    await expect(sheet(garden, 'Ashwagandha')).toBeVisible()
    await expect(tools(garden).getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('on foot, a plant chosen on the map is walked to', async ({ garden }) => {
    await tools(garden).getByRole('button', { name: 'Walk' }).click()
    await garden.getByRole('button', { name: 'Open the large map' }).click()
    await sheet(garden, 'Map').getByRole('button', { name: 'Neem' }).press('Enter')
    await expect(sheet(garden, 'Neem')).toBeVisible()
    await expect(tools(garden).getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true')
    await draw(garden)
  })
})

test('a health topic leads to the notes that mention it', async ({ garden }) => {
  await tools(garden).getByRole('button', { name: 'Plants' }).click()
  const list = sheet(garden, 'Plants')
  await list.getByRole('button', { name: 'By health topic' }).click()
  await list.getByRole('button', { name: /^Blood sugar/ }).click()
  await expect(list.getByRole('region', { name: 'Ginger' }).getByRole('listitem').first()).toContainText('sugar')
})

test('the risks of several plants can be checked at once, and nothing of it is stored or sent', async ({ garden }) => {
  await openPlant(garden, 'Turmeric')
  const sent: string[] = []
  garden.on('request', r => sent.push(r.url() + (r.postData() ?? '')))
  await sheet(garden, 'Turmeric').getByRole('button', { name: 'Check it with my medicines' }).click()
  const list = sheet(garden, 'Plants')
  await list.getByLabel('Add a plant').selectOption('ashwagandha')
  await list.getByRole('button', { name: 'A liver problem' }).click()
  await list.getByRole('button', { name: 'An operation' }).click()
  await expect(list.getByRole('heading', { name: 'Ashwagandha and Turmeric' }).or(list.getByRole('heading', { name: 'Turmeric and Ashwagandha' }))).toBeVisible()
  await expect(list).toContainText('ask a doctor or a pharmacist')
  await expect(list.getByRole('region', { name: 'Turmeric' }).getByRole('listitem').first()).toContainText('liver')
  await expect(list.getByRole('region', { name: 'Turmeric' })).toContainText('No note about Turmeric mentions “an operation”. That does not mean it is safe.')
  await expect(list).toContainText('The notes about more than one of your plants mention:')
  await list.getByRole('button', { name: 'Remove Turmeric' }).click()
  await expect(list.getByRole('region', { name: 'Turmeric' })).toHaveCount(0)
  expect(sent.filter(url => /liver|operation|surgery/i.test(url))).toEqual([])
  expect(await garden.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/liver|surgery/)
})

test('a medical word opens its explanation, with a link to the dictionary', async ({ garden }) => {
  await openPlant(garden, 'Turmeric')
  const risks = sheet(garden, 'Turmeric').getByRole('region', { name: 'Risks and interactions' })
  const word = risks.getByRole('button', { name: 'anticoagulants' })
  await word.click()
  await expect(risks.getByRole('status').filter({ hasText: 'anticoagulants:' })).toContainText('prevent and treat blood clots')
  await expect(risks.getByRole('link', { name: 'NCI Dictionary, National Cancer Institute' })).toHaveAttribute('href', /^https:\/\/www\.cancer\.gov\//)
  await word.click()
  await expect(risks.getByRole('status').filter({ hasText: 'anticoagulants:' })).toHaveCount(0)
})

test('photographs show the living plant, each with its photographer and licence', async ({ garden }) => {
  await openPlant(garden, 'Neem')
  const real = sheet(garden, 'Neem').getByRole('region', { name: 'Neem in real life' })
  await expect(real.getByRole('img')).toHaveCount(3)
  await sheet(garden, 'Neem').getByRole('link', { name: 'Photographs 3' }).click()
  await expect(real.getByRole('heading')).toBeInViewport()
  await expect(real.getByRole('img').first()).toHaveJSProperty('naturalWidth', 640)
  await expect(real.getByRole('link', { name: /^CC/ })).toHaveCount(3)
})

test('a finding can be kept, is there after a reload, and can be removed', async ({ garden }) => {
  await openPlant(garden, 'Neem')
  const first = sheet(garden, 'Neem').getByRole('listitem').filter({ has: garden.getByRole('button', { name: 'Keep' }) }).first()
  const text = (await first.locator('p').first().textContent())!
  await first.getByRole('button', { name: 'Keep' }).click()
  await garden.reload()
  await grown(garden)
  await expect(tools(garden).getByRole('button', { name: 'Notes' })).toContainText('1')
  await tools(garden).getByRole('button', { name: 'Notes' }).click()
  const notes = sheet(garden, 'Kept notes')
  await expect(notes).toContainText(text)
  await expect(notes.getByRole('link').first()).toHaveAttribute('href', /^https:/)
  await notes.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(notes).toContainText('Nothing kept yet.')
})

test('on a phone, everything fits the screen', async ({ garden }) => {
  await garden.setViewportSize({ width: 390, height: 844 })
  const inside = async (target: Locator) => {
    const box = (await target.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(box.y + box.height).toBeLessThanOrEqual(844)
  }
  for (const name of ['Walk', 'Tour', 'Plants', 'Notes', 'Map']) await inside(tools(garden).getByRole('button', { name }))
  await inside(garden.getByRole('button', { name: 'Ask', exact: true }))
  await openPlant(garden, 'Tulsi')
  await inside(sheet(garden, 'Tulsi'))
  await inside(garden.getByLabel('Your question'))
  await close(garden)
  await tools(garden).getByRole('button', { name: 'Map' }).click()
  await inside(sheet(garden, 'Map').getByLabel('Map of the garden'))
  expect(await garden.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

// The API is played by the test, so these need no server, model or database.
const deployed = !!process.env.PAGE_URL // the live site has no API to play
const passage = {
  id: 'PMC1#000', title: 'A trial of ashwagandha root', section: 'Results', passage: 'Adults who took the root slept longer.',
  url: 'https://example.org/PMC1', licence: 'CC BY', year: 2024, evidence: 'human_trial',
}
const anyone = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
async function playApi(page: Page, ...events: object[]) {
  await page.route('**/health', route => route.fulfill({ json: { ok: true }, headers: anyone }))
  await page.route('**/ask', route => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: anyone })
    : route.fulfill({ contentType: 'text/event-stream', headers: anyone, body: [...events, { event: 'done' }].map(e => `data: ${JSON.stringify(e)}\n\n`).join('') }))
}

test('an answer shows its evidence and source, and the garden shows the plant and its root', async ({ garden }) => {
  test.skip(deployed)
  await playApi(garden,
    { event: 'claim', text: 'Adults who took the root slept longer.', language: 'en', evidence: 'human_trial', plant: 'ashwagandha', sources: [passage] },
    { event: 'answered', actions: [{ action: 'flyTo', plantId: 'ashwagandha' }, { action: 'highlightPart', plantId: 'ashwagandha', part: 'root' }, { action: 'explode' }] })
  await askQuestion(garden, 'Does ashwagandha help sleep?')
  const finding = answer(garden).getByRole('list').first().getByRole('listitem')
  await expect(finding).toContainText('Trial in people')
  await finding.getByText('Read the source').click()
  await expect(finding.locator('figcaption')).toContainText('Licence: CC BY')
  await expect(finding.getByRole('link', { name: passage.title })).toHaveAttribute('href', passage.url)
  await expect(answer(garden)).toContainText('Written by a language model')
  await answer(garden).getByRole('button', { name: 'All about Ashwagandha' }).click()
  await expect(sheet(garden, 'Ashwagandha').getByRole('button', { name: 'Roots' })).toHaveAttribute('aria-pressed', 'true')
})

test('an emergency shows 112 at once, even while the server is still waking', async ({ garden }) => {
  await garden.route('**/health', () => {}) // it never replies
  await askQuestion(garden, 'My child swallowed neem oil')
  await expect(garden.getByRole('alert').getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112', { timeout: 2000 })
})

test('when the name means two plants, the choice is sent back', async ({ garden }) => {
  test.skip(deployed)
  await playApi(garden, { event: 'which_plant', text: 'Which one?', options: [{ plantId: 'brahmi', name: 'Bacopa monnieri' }, { plantId: 'mandukaparni', name: 'Centella asiatica' }] })
  await askQuestion(garden, 'Does Brahmi improve memory?')
  const choice = garden.getByRole('button', { name: 'Centella asiatica' })
  await expect(choice).toBeVisible()
  const sent = garden.waitForRequest(r => r.url().endsWith('/ask') && r.method() === 'POST')
  await choice.click()
  expect((await sent).postDataJSON()).toMatchObject({ question: 'Does Brahmi improve memory?', plant: 'mandukaparni' })
})

test('without a server, the device answers in the words of a source, in three languages', async ({ garden }) => {
  await garden.route('**/health', route => route.abort())
  const sent: string[] = []
  garden.on('request', r => (r.method() !== 'GET' || r.postData()) && sent.push(r.url()))
  for (const question of ['Does ashwagandha help people sleep?', 'क्या गिलोय से लिवर को नुकसान हो सकता है?', 'तुळस खोकल्यासाठी वापरतात का?']) {
    await askQuestion(garden, question)
    await expect(answer(garden).getByRole('heading', { level: 3 })).toHaveText(question)
    await expect(answer(garden)).toContainText('Your question was not sent anywhere.', { timeout: 60_000 })
    const finding = answer(garden).getByRole('list').first().getByRole('listitem').first()
    await finding.getByText(/^Read the/).click()
    await expect(finding.locator('blockquote').first()).toBeVisible()
  }
  await askQuestion(garden, 'How much ashwagandha should I take?')
  await expect(answer(garden)).toContainText('doctor')
  await askQuestion(garden, 'My child swallowed neem oil')
  await expect(garden.getByRole('alert').getByRole('link', { name: 'Call 112' })).toBeVisible()
  expect(sent.filter(url => !url.includes('/health'))).toEqual([])
})

test('a shared link asks the same question about the same plant, and its address does not go to any server', async ({ garden }) => {
  await garden.route('**/health', route => route.abort())
  const sent: string[] = []
  garden.on('request', r => sent.push(r.url()))
  await garden.goto('./plants/')
  await garden.goto('./#ask=Is+it+safe+in+pregnancy%3F&about=neem')
  await grown(garden)
  await expect(answer(garden)).toContainText('Is it safe in pregnancy?')
  await expect(answer(garden).getByRole('button', { name: 'All about Neem' })).toBeVisible({ timeout: 60_000 })
  await expect(answer(garden).getByRole('button', { name: 'Share this question' })).toBeVisible()
  expect(sent.filter(url => /pregnan|neem=|ask=/.test(url))).toEqual([])
})

test('when the server fails, the device answers instead', async ({ garden }) => {
  test.skip(deployed)
  await playApi(garden)
  await garden.unroute('**/ask')
  await garden.route('**/ask', route => route.abort())
  await askQuestion(garden, 'Can turmeric harm the liver?')
  await expect(answer(garden)).toContainText('Found on your device', { timeout: 60_000 })
})

test('the five answers of the language model can be read, and are labelled', async ({ garden }) => {
  await garden.route('**/health', route => route.abort())
  await garden.goto('./?ask=1')
  await grown(garden)
  const list = garden.getByRole('list', { name: 'Saved answers' })
  await garden.getByText('Five answers that a language model wrote earlier').click()
  await expect(list.getByRole('listitem')).toHaveCount(5)
  for (const { question } of saved.answers) {
    if (!(await list.isVisible())) await garden.getByText('Five answers that a language model wrote earlier').click()
    await list.getByRole('button', { name: question }).click()
    await expect(answer(garden)).toContainText(`Saved answer from ${saved.recorded}`)
    await expect(answer(garden).getByText(/^Read the/).first()).toBeVisible()
  }
})

test('a photo of a plant is named on the device, and is not sent anywhere', async ({ garden }) => {
  test.slow() // it loads a 24 MB model
  await garden.getByRole('button', { name: 'Name a plant from a photo' }).click()
  await expect(garden.getByText('Never eat or use a plant because of this result.')).toBeVisible()
  const sent: string[] = []
  garden.on('request', r => (r.method() !== 'GET' || r.postData()) && sent.push(r.url()))
  const panel = sheet(garden, 'Name a plant from a photo'), first = panel.getByRole('listitem').first()
  for (const { file, plant, percent, sure } of testPhotos.photos) {
    const { name } = plantById(plant as PlantId)
    await panel.locator('input[type=file]').setInputFiles(`tests/photos/${file}`)
    await expect(panel.getByRole('heading', { level: 3 })).toHaveText(sure ? `This may be ${name}` : 'Not sure', { timeout: 120_000 })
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
  await expect(page.getByRole('row', { name: /^Answered when the sources hold an answer/ }).first()).toContainText('28 of 36 (78%)') // the first run on the device
  await expect(page.getByRole('status')).toHaveText(/^\d+ of 50$/)
  for (const run of ['On the device, held out, first time', 'Language model, held out']) {
    await page.getByLabel('Which answers').selectOption(run)
    await page.locator('details.wrong').first().locator('summary').click()
    await expect(page.getByText(/^Expected .* Got /).first()).toBeVisible()
  }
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
  await expect(tiles).toHaveCount(PLANTS.length)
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

base('the sources page explains the evidence, asks, and lists every source', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', e => problems.push(String(e)))
  page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  await page.goto('./plants/')
  await page.getByRole('link', { name: 'Sources', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where the answers come from')
  const quiz = page.locator('.quiz')
  for (let i = 0; i < 9; i++) {
    await quiz.getByRole('button', { name: 'Not tested in people' }).click()
    await expect(quiz.getByRole('status')).toContainText(/^(Right|No)\./)
    await quiz.getByRole('button', { name: i < 8 ? 'Next note' : 'See how many you got' }).click()
  }
  await expect(quiz).toContainText('You got 3 of 9')
  const list = page.locator('.source-list > li'), all = page.getByRole('region', { name: /^All \d+ sources$/ })
  await expect(list).toHaveCount(25)
  await all.getByRole('button', { name: /^Show the other/ }).click()
  const total = await list.count()
  await expect(all.getByRole('heading')).toHaveText(`All ${total} sources`)
  const year = all.getByRole('button', { name: /^2013: 8 sources/ })
  await year.click()
  await expect(list).toHaveCount(8)
  await year.click()
  await all.getByLabel('Plant').selectOption('lotus')
  await all.getByLabel('Kind of evidence').selectOption('animal_or_lab')
  for (const line of await list.all()) await expect(line).toContainText('Animal or lab study')
  await all.getByLabel('Find a source').fill('no such words')
  await expect(all.getByRole('status')).toHaveText('0 sources')
  await all.getByRole('button', { name: 'Show all' }).click()
  await expect(list).toHaveCount(25)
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
  await grown(garden)
  await expect(sheet(garden, 'Ask the garden')).toBeVisible()
  await expect(garden.getByLabel('Your question')).toHaveAttribute('placeholder', 'Ask about Turmeric', { timeout: 60_000 })
  await garden.goto('./plants/turmeric/')
  await garden.getByRole('link', { name: 'Stand in front of it' }).click()
  await grown(garden)
  await expect(sheet(garden, 'Turmeric')).toBeVisible({ timeout: 60_000 })
  await expect(tools(garden).getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true')
})

base('without WebGL, the plants are shown as a list, and questions are still answered', async ({ page }) => {
  await page.addInitScript(() => void (HTMLCanvasElement.prototype.getContext = () => null))
  await page.goto('./')
  await expect(page.getByText('The 3D garden could not start')).toBeVisible({ timeout: 30_000 })
  for (const plant of PLANTS) await expect(page.getByRole('heading', { name: plant.name, exact: true })).toBeVisible()
  await page.route('**/health', route => route.abort())
  await askQuestion(page, 'Can turmeric harm the liver?')
  await expect(answer(page)).toContainText('Found on your device', { timeout: 60_000 })
})
