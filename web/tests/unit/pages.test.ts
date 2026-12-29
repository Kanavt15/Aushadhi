import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PLANTS } from '../../src/plants'

const notes = (id: string) => JSON.parse(readFileSync(`src/pages/notes/${id}.json`, 'utf8'))

it('every plant has a picture, and one of its root if the garden shows the root', () => {
  for (const { id, model } of PLANTS) {
    for (const file of [id, `${id}-small`, ...('root' in model && model.root ? [`${id}-root`] : [])]) expect(existsSync(`public/photos/${file}.webp`), file).toBe(true)
  }
})

it('every note on a plant page cites a passage with its article, link and licence', () => {
  for (const { id } of PLANTS) {
    const { topics, articles } = notes(id)
    expect(Object.keys(topics)).toEqual(['risks', 'people', 'lab', 'tradition'])
    const known = new Set(articles.map((a: { id: string }) => a.id))
    for (const topic of Object.values(topics) as { claims: { text: string; sources: Record<string, string>[] }[] }[])
      for (const claim of topic.claims) {
        expect(claim.sources.length, claim.text).toBeGreaterThan(0)
        for (const s of claim.sources) {
          expect(known.has(s.id!.split('#')[0]!), `${id}: ${s.id}`).toBe(true)
          expect(s.passage && s.url?.startsWith('https://') && s.licence, claim.text).toBeTruthy()
        }
      }
  }
})

it('studies in people and studies in animals are never mixed up', () => {
  for (const { id } of PLANTS) {
    const { people, lab } = notes(id).topics
    for (const c of people.claims) expect(['systematic_review', 'human_trial']).toContain(c.evidence)
    for (const c of lab.claims) expect(c.evidence).toBe('animal_or_lab')
  }
})

it('a note that was rejected in the check is on no page', () => {
  const rejected = readFileSync('../evals/notes_rejected.csv', 'utf8')
  for (const { id } of PLANTS)
    for (const topic of Object.values(notes(id).topics) as { claims: { text: string }[] }[])
      for (const { text } of topic.claims) expect(rejected.includes(text.replaceAll('"', '""')), text).toBe(false)
})
