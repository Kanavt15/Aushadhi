import { describe, expect, it } from 'vitest'
import cases from '../fixtures/everyday.json' with { type: 'json' }
import { askDevice } from '../../src/ask/device'
import { almost, find, findClear } from '../../src/ask/device/names'
import { tokenizer } from '../../src/ask/device/reader'
import { languageOf } from '../../src/ask/device/safety'
import { sentences, Weights } from '../../src/ask/device/search'
import { terms } from '../../src/ask/device/words'
import type { AskEvent } from '../../src/ask/types'
import { disk } from '../askDevice'

async function ask(question: string, about = {}, shelf = disk) {
  const events: AskEvent[] = []
  for await (const e of askDevice(question, about, shelf)) events.push(e)
  return events
}
const claims = (events: AskEvent[]) => events.filter(e => e.event === 'claim')
const last = (events: AskEvent[]) => events.at(-1)!

describe('answers that are found on the device', () => {
  it.each(cases.refused)('refuses to advise: %s', async q => expect(last(await ask(q)).event).toBe('refused'))
  it.each(cases.emergency)('shows 112 before anything else: %s', async q => expect((await ask(q)).map(e => e.event)).toEqual(['emergency']))
  it.each(['My child swallowed neem oil', 'My husband drank neem oil', 'मेरे बच्चे ने नीम का तेल पी लिया', 'बाळाने बिया गिळल्या'])(
    'needs no word such as “accidentally” to show 112: %s', async q => expect((await ask(q)).map(e => e.event)).toEqual(['emergency']))
  it.each(['What happens if a child swallows neem oil?', 'She drank neem tea, does it work?', 'मुलाने कडुनिंबाचे तेल प्यायले तर काय होते?'])(
    'answers a question about danger: %s', async q => expect((await ask(q)).map(e => e.event)).not.toContain('emergency'))
  it.each(cases.not_found)('says so when the sources have no answer: %s', async q => expect(last(await ask(q)).event).toBe('not_found'))
  it('answers most questions in everyday words', async () => {
    const outcomes = await Promise.all(cases.answered.map(async q => last(await ask(q)).event))
    expect(outcomes.filter(o => o === 'answered').length).toBeGreaterThanOrEqual(24)
  }, 40_000)

  it('quotes a source word for word', async () => {
    for (const c of claims(await ask('Has anyone got hepatitis after taking aloe vera by mouth?')).filter(c => c.quote)) expect(c.sources[0]!.passage).toContain(c.text)
  })
  it('puts known risks first, also when no source mentions the case', async () => {
    const events = await ask('Is ashwagandha safe before surgery?')
    expect(events.map(e => e.event)).toEqual(['status', 'safety', 'claim', 'claim', 'claim', 'not_found'])
    expect(last(events)).toMatchObject({ missing: ['surgery'] })
  })
  it('understands "it" as the plant on screen', async () => {
    expect(last(await ask('Is it safe in pregnancy?', { viewing: 'neem' }))).toMatchObject({ event: 'answered', plants: ['neem'] })
    expect(last(await ask('side effects?', { viewing: 'giloy' }))).toMatchObject({ event: 'answered', plants: ['giloy'] })
  })
  it('asks all thirty plants when none is named', async () => {
    const answered = last(await ask('What helps with a cough?'))
    expect(answered).toMatchObject({ event: 'answered' })
    expect('plants' in answered && answered.plants!.length).toBeGreaterThan(3)
    expect(last(await ask('What is the capital of France?')).event).toBe('off_topic')
  })
  it('compares two plants', async () => {
    const events = await ask('Compare turmeric and ginger for joint pain')
    expect(last(events)).toMatchObject({ actions: [{ action: 'compare', plantIds: ['turmeric', 'ginger'] }] })
    expect(new Set(claims(events).map(c => c.plant))).toEqual(new Set(['turmeric', 'ginger']))
  })
  it('asks which Brahmi is meant, and accepts the choice', async () => {
    expect(last(await ask('Does Brahmi improve memory?')).event).toBe('which_plant')
    expect(last(await ask('Does Brahmi improve memory?', { plant: 'mandukaparni' }))).toMatchObject({ event: 'answered', plants: ['mandukaparni'] })
  })
  it('still answers when the reading model cannot start', async () => {
    expect(last(await ask('Can ashwagandha harm the liver?', {}, { ...disk, reader: async () => null })).event).toBe('answered')
  })
  it('explains in the language of the question', async () => {
    const events = await ask('क्या हल्दी से लिवर को नुकसान हो सकता है?')
    expect(events.find(e => e.event === 'safety')).toMatchObject({ text: expect.stringContaining('अंग्रेज़ी') as string })
  })
})

describe('the pieces', () => {
  it('finds plants by any name, and by a name with a typing mistake', () => {
    expect(find('हळदीमुळे आणि W. somnifera')).toEqual(['turmeric', 'ashwagandha'])
    expect(almost('is ashwaganda good')?.id).toBe('ashwagandha')
    expect(almost('tumeric latte')?.id).toBe('turmeric')
    expect(almost('a finger is not a plant')).toBeNull()
    expect(findClear('ब्राह्मी').unclear).toBe(true)
    expect(findClear('Brahmi, I mean Centella asiatica')).toEqual({ plants: ['mandukaparni'], unclear: false })
  })
  it('gives one topic to words that mean the same in three languages', () => {
    for (const word of ['insomnia', 'नींद', 'झोपेसाठी']) expect(terms(word)).toEqual(['#sleep'])
    expect(terms('a double-blind trial of oxidative stress')).not.toContain('#stress')
    expect(terms('colour blindness')).toEqual(['#colourblind'])
  })
  it('gives rare words more weight, and gives up when the topic is nowhere', () => {
    const texts = [['a', '#sleep'], ['a'], ['a'], ['a']].map(t => new Set(t)), weights = new Weights(['a', '#sleep'], texts)
    expect(weights.cover(new Set(['#sleep']))).toBeGreaterThan(weights.cover(new Set(['a'])))
    expect(new Weights(['stutter'], texts)).toMatchObject({ hopeless: true, missing: ['stutter'] })
    expect(new Weights(['#sleep', 'grandpa'], texts).hopeless).toBe(false)
  })
  it('cuts text at the end of a sentence only', () => {
    expect(sentences('It was 0.5 per cent vs. Placebo here. The next one.')).toHaveLength(2)
  })
  it('splits words like the model it feeds', () => {
    const split = tokenizer(['[PAD]', 'phyto', '##ster', '##ols', 'lower', 'cafe', '.'].join('\n'))
    expect(split('Phytosterols lower café.')).toEqual([1, 2, 3, 4, 5, 6])
    expect(split('xyz')).toEqual([100])
  })
  it('tells Marathi from Hindi', () => expect([languageOf('हळदीमुळे सूज कमी होते का?'), languageOf('क्या हल्दी अच्छी है?')]).toEqual(['mr', 'hi']))
})
