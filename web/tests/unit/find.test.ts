import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { terms, type Word } from '../../src/ask/device/words'
import { matches, plantsLike } from '../../src/find/names'
import { check, checkAsText, inCommon } from '../../src/find/check'
import { notesAbout, riskPlaces, SITUATIONS, TOPIC_LIST, type Place, type TopicIndex } from '../../src/find/topics'
import { loadNotes, TOPICS } from '../../src/notes'
import { PLANTS } from '../../src/plants'

const FILE = 'src/find/topics.json'
/** Words that matter only in a note about risks, besides those that the search knows. */
const RISKY: Partial<Record<Word, RegExp>> = {
  pregnancy: /\bteratogen/i, allergy: /\banaphyla/i, bleeding: /\bplatelet/i, sugar: /\bantidiabetic/i, medicine: /\binteract|\bpharmaceutical/i,
}

test('the index of topics fits the notes', async () => {
  const index = { studied: {}, risks: {} } as { studied: Record<string, Place[]>; risks: Record<string, Place[]> }
  for (const { id } of PLANTS) {
    const { topics } = await loadNotes(id)
    for (const topic of TOPICS)
      topics[topic].claims.forEach(({ text }, at) => {
        const words = new Set(terms(text).filter(t => t[0] === '#').map(t => t.slice(1) as Word))
        if (topic === 'risks') for (const [word, pattern] of Object.entries(RISKY)) if (pattern.test(text)) words.add(word as Word)
        for (const word of words) ((topic === 'risks' ? index.risks : index.studied)[word] ??= []).push([id, topic, at])
      })
  }
  // After the notes or the table of words have changed: WRITE_TOPICS=1 npx vitest run tests/unit/find.test.ts
  if (process.env.WRITE_TOPICS) writeFileSync(FILE, JSON.stringify(index).replace(/("[a-z]+":\[\[)/g, '\n $1') + '\n')
  expect(JSON.parse(readFileSync(FILE, 'utf8')) as TopicIndex).toEqual(index)
})

/** Parts of words that are wider than the index, and the notes in which they mean something else. */
const WIDER: [Word, RegExp, notMeant: string[]][] = [
  ['pregnancy', /pregnan|abort|miscarr|f(o)?etal|teratogen|uter(us|ine)/i, []],
  ['milk', /lactat|breast|milk/i, []],
  ['child', /child|infant|pa?ediatr|newborn|neonat|toddler/i, []],
  ['surgery', /surg|operation|ana?esth/i, []],
  ['liver', /liver|hepat/i, []],
  ['kidney', /kidney|renal|nephro/i, []],
  ['heart', /heart|cardi|arr?hythm|palpitat/i, ['ginger: heartburn']],
  ['sugar', /glyca?em|glucos|diabet|insulin|sugar/i, ['hibiscus: In non-diabetic pregnant rats']],
  ['pressure', /blood pressure|hypotens|hypertens/i, []],
  ['bleeding', /bleed|coagul|platelet|warfarin|ha?emorrhag|aspirin|clot/i, []],
  ['medicine', /interact|drug|medicat|pharmac(?!op)|cytochrome/i, []],
  ['allergy', /allerg|anaphyl|hypersens|\brash|urticaria/i, []],
]
test('"No note mentions it" is never said about a plant with a note that does', async () => {
  const missed: string[] = []
  for (const { id } of PLANTS)
    (await loadNotes(id)).topics.risks.claims.forEach(({ text }, at) => {
      for (const [word, pattern, notMeant] of WIDER)
        if (pattern.test(text) && !riskPlaces(word).some(([plant, , i]) => plant === id && i === at) && !notMeant.some(n => id === n.split(': ')[0] && text.includes(n.split(': ')[1]!)))
          missed.push(`${word}, ${id}: ${text}`)
    })
  expect(WIDER.map(([word]) => word).sort()).toEqual(SITUATIONS.map(s => s.word).sort())
  expect(missed).toEqual([])
})

test('every situation leads to all notes about risks that mention it, and to no others', async () => {
  for (const { word } of SITUATIONS) {
    const found = await check({ plants: [], situations: [word] })
    expect(new Set(found.map(f => f.plant))).toEqual(new Set(riskPlaces(word).map(([plant]) => plant)))
    for (const { plant, fits, others } of found) {
      expect(fits.length).toBeGreaterThan(0)
      expect(others).toEqual([])
      const { risks } = (await loadNotes(plant)).topics
      for (const { claim, mentions } of fits) expect([risks.claims.includes(claim), mentions]).toEqual([true, [word]])
    }
  }
  // Some have no note at all, as for children. The app then says so.
  expect(SITUATIONS.filter(s => riskPlaces(s.word).length > 0).length).toBeGreaterThan(8)
})

test('a check of chosen plants shows every risk note of each, and says what no note mentions', async () => {
  const [ginger, turmeric] = await check({ plants: ['turmeric', 'ginger'], situations: ['liver', 'surgery'] })
  expect([ginger!.plant, turmeric!.plant].sort()).toEqual(['ginger', 'turmeric'])
  for (const { plant, fits, others, silent } of [ginger!, turmeric!]) {
    expect(fits.length + others.length, plant).toBe((await loadNotes(plant)).topics.risks.claims.length)
    expect(silent).toContain('surgery')
  }
  const found = [ginger!, turmeric!].find(f => f.plant === 'turmeric')!
  expect(found.fits.length).toBeGreaterThan(0)
  expect(found.silent).not.toContain('liver')
})

test('risks in common are only those that the notes of at least two chosen plants mention', () => {
  expect(inCommon(['turmeric'])).toEqual([])
  const common = inCommon(['turmeric', 'ashwagandha', 'giloy'])
  expect(common.find(c => c.word === 'liver')?.plants).toEqual(['turmeric', 'ashwagandha', 'giloy'])
  for (const { word, plants } of common) for (const plant of plants) expect(riskPlaces(word).some(([p]) => p === plant)).toBe(true)
})

test('the text of a check names its sources, and never calls a gap safe', async () => {
  const chosen = { plants: ['neem' as const], situations: ['surgery' as const] }
  const text = checkAsText(chosen, await check(chosen))
  expect(text).toContain('Plants: Neem\nWhat applies: An operation')
  expect(text).toContain('No note about it mentions: An operation. That does not mean it is safe.')
  expect(text).toMatch(/https:\/\//)
})

test('a topic shows tests in people before other evidence', async () => {
  expect(TOPIC_LIST.length).toBeGreaterThan(20)
  const kinds = (await notesAbout('sugar')).map(p => p.notes[0]!.claim.evidence)
  expect(kinds[0]).toBe('systematic_review')
  expect(kinds.lastIndexOf('systematic_review')).toBeLessThan(kinds.indexOf('animal_or_lab'))
})

test('plants are found by any of their names, in any script', () => {
  for (const text of ['हल्दी', 'हळ', 'turm', 'curcuma']) expect(plantsLike(text)).toEqual(['turmeric'])
  expect(plantsLike('t')).toEqual([])
  expect(plantsLike('brahmi')).toContain('brahmi')
  expect(matches('methi', 'FENUGREEK')).toBe(true)
})
