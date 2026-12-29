import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { terms, type Word } from '../../src/ask/device/words'
import { matches, plantsLike } from '../../src/find/names'
import { notesAbout, SITUATIONS, TOPIC_LIST, type Place, type TopicIndex } from '../../src/find/topics'
import { loadNotes, TOPICS } from '../../src/notes'
import { PLANTS } from '../../src/plants'

const FILE = 'src/find/topics.json'

test('the index of topics fits the notes', async () => {
  const index = { studied: {}, risks: {} } as { studied: Record<string, Place[]>; risks: Record<string, Place[]> }
  for (const { id } of PLANTS) {
    const { topics } = await loadNotes(id)
    for (const topic of TOPICS)
      topics[topic].claims.forEach(({ text }, at) => {
        const words = new Set(terms(text).filter(t => t[0] === '#').map(t => t.slice(1) as Word))
        for (const word of words) ((topic === 'risks' ? index.risks : index.studied)[word] ??= []).push([id, topic, at])
      })
  }
  // After the notes or the table of words have changed: WRITE_TOPICS=1 npx vitest run tests/unit/find.test.ts
  if (process.env.WRITE_TOPICS) writeFileSync(FILE, JSON.stringify(index).replace(/("[a-z]+":\[\[)/g, '\n $1') + '\n')
  expect(JSON.parse(readFileSync(FILE, 'utf8')) as TopicIndex).toEqual(index)
})

test('a situation leads to notes about risks, and only to those', async () => {
  for (const { word, plants } of SITUATIONS) {
    const found = await notesAbout(word, 'risks')
    expect(found).toHaveLength(plants)
    for (const { notes } of found) for (const n of notes) expect(n.topic).toBe('risks')
  }
  // Some have no note at all, as for children. The app then says so.
  expect(SITUATIONS.filter(s => s.plants > 0).length).toBeGreaterThan(8)
})

test('a topic shows tests in people before other evidence', async () => {
  expect(TOPIC_LIST.length).toBeGreaterThan(20)
  const kinds = (await notesAbout('sugar', 'studied')).map(p => p.notes[0]!.claim.evidence)
  expect(kinds[0]).toBe('systematic_review')
  expect(kinds.lastIndexOf('systematic_review')).toBeLessThan(kinds.indexOf('animal_or_lab'))
})

test('plants are found by any of their names, in any script', () => {
  for (const text of ['हल्दी', 'हळ', 'turm', 'curcuma']) expect(plantsLike(text)).toEqual(['turmeric'])
  expect(plantsLike('t')).toEqual([])
  expect(plantsLike('brahmi')).toContain('brahmi')
  expect(matches('methi', 'FENUGREEK')).toBe(true)
})
