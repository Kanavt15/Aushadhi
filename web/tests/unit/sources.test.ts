import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import counts from '../../../data/evidence_counts.json'
import { EVIDENCE } from '../../src/ask/types'
import { countOf, filtered, KINDS, parseCsv, SOURCES, YEARS } from '../../src/sources/list'
import { QUIZ } from '../../src/sources/questions'
import { TESTED } from '../../src/ui/Evidence'

const NOTHING = { text: '', plant: '', kind: '', year: null } as const

it('a value in quotation marks may hold commas, quotation marks and line breaks', () => {
  expect(parseCsv('a,b,c\r\n1,"x, ""y""\nz",\r\n,2,3\n')).toEqual([{ a: '1', b: 'x, "y"\nz', c: '' }, { a: '', b: '2', c: '3' }])
  expect(parseCsv('a,b\n1,2')).toEqual([{ a: '1', b: '2' }])
})

it('every source is complete, and is counted once in the kinds and once in the years', () => {
  expect(new Set(SOURCES.map(s => s.id)).size).toBe(SOURCES.length)
  for (const s of SOURCES) {
    expect(s.url, s.id).toMatch(/^https:\/\//)
    expect(EVIDENCE[s.evidence], s.id).toBeDefined()
    expect(s.plants.length, s.id).toBeGreaterThan(0)
    expect(s.licence, s.id).not.toBe('')
  }
  expect(KINDS.reduce((sum, k) => sum + countOf(k), 0)).toBe(SOURCES.length)
  expect(YEARS.reduce((sum, y) => sum + y.people + y.mixed + y.none, 0)).toBe(SOURCES.length)
})

it('the list agrees with the counts that the plant pages show', () => {
  for (const [plant, kinds] of Object.entries(counts))
    for (const [kind, n] of Object.entries(kinds)) expect(filtered({ ...NOTHING, plant, kind } as Parameters<typeof filtered>[0]), `${plant} ${kind}`).toHaveLength(n)
})

it('sources are found by a word of the title or a name of the plant', () => {
  const turmeric = filtered({ ...NOTHING, plant: 'turmeric' })
  expect(filtered({ ...NOTHING, text: 'हल्दी' })).toEqual(turmeric)
  expect(filtered({ ...NOTHING, text: ' PLACEBO ' }).every(s => /placebo/i.test(s.title))).toBe(true)
  expect(filtered({ ...NOTHING, year: 2024 })).toHaveLength(YEARS.find(y => y.year === 2024)!.all)
})

it('each question of the quiz is one real note, three of each answer, and the note does not give it away', () => {
  const answers = QUIZ.map(([plant, topic, words]) => {
    const notes = JSON.parse(readFileSync(`src/pages/notes/${plant}.json`, 'utf8')) as { topics: Record<string, { claims: { text: string; evidence: keyof typeof TESTED }[] }> }
    const found = notes.topics[topic]!.claims.filter(c => c.text.includes(words))
    expect(found, words).toHaveLength(1)
    expect(found[0]!.text, words).not.toMatch(/\b(rats?|mice|animals?|in vitro|patients?|participants?|trials?|placebo|volunteers?|cells?|case reports?|traditional\w*|Ayurved\w*)\b/i)
    return TESTED[found[0]!.evidence]
  })
  expect(answers.toSorted()).toEqual(['mixed', 'mixed', 'mixed', 'none', 'none', 'none', 'people', 'people', 'people'])
})
