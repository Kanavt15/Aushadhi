import type { Evidence } from '../ask/types'
import { inEnglish, type Word } from '../ask/device/words'
import { loadNotes, type NoteClaim, type Topic } from '../notes'
import type { PlantId } from '../plants'
import index from './topics.json'

/** One note: the plant, the topic it stands under, and its place there. Made by tests/unit/find.test.ts. */
export type Place = [plant: PlantId, topic: Topic, at: number]
export interface TopicIndex {
  /** What a plant was studied or traditionally used for. */
  studied: Partial<Record<Word, Place[]>>
  /** What the notes about risks mention. */
  risks: Partial<Record<Word, Place[]>>
}
const { studied, risks } = index as unknown as TopicIndex

export const nameOf = (word: Word) => {
  const name = inEnglish(`#${word}`)
  return name[0]!.toUpperCase() + name.slice(1)
}
const plantsIn = (places: readonly Place[]) => new Set(places.map(([plant]) => plant)).size

/** Health topics that the notes of at least two plants mention, the most common first. */
export const TOPIC_LIST = (Object.entries(studied) as [Word, Place[]][])
  .map(([word, places]) => ({ word, name: nameOf(word), plants: plantsIn(places) }))
  .filter(t => t.plants > 1)
  .sort((a, b) => b.plants - a.plants || a.name.localeCompare(b.name))

/** Situations in which someone should read the risks first. */
export const SITUATIONS = ([
  ['pregnancy', 'Pregnancy'],
  ['milk', 'Breastfeeding'],
  ['child', 'Giving it to a child'],
  ['surgery', 'An operation'],
  ['liver', 'A liver problem'],
  ['kidney', 'A kidney problem'],
  ['heart', 'A heart problem'],
  ['sugar', 'Medicine for blood sugar'],
  ['pressure', 'Medicine for blood pressure'],
  ['bleeding', 'A blood thinner'],
  ['medicine', 'Any other medicine'],
  ['allergy', 'Allergies'],
] as const satisfies readonly (readonly [Word, string])[]).map(([word, name]) => ({ word: word as Word, name, plants: plantsIn(risks[word] ?? []) }))

export interface Noted {
  plant: PlantId
  topic: Topic
  claim: NoteClaim
}
/** From tests in people to tradition. */
const ORDER: Evidence[] = ['systematic_review', 'human_trial', 'review', 'case_report', 'animal_or_lab', 'traditional_use']

/** The notes that mention a word, by plant. Plants with tests in people come first, except for risks, which are in the order of the alphabet. */
export async function notesAbout(word: Word, kind: keyof TopicIndex): Promise<{ plant: PlantId; notes: Noted[] }[]> {
  const places = (kind === 'risks' ? risks : studied)[word] ?? []
  const all = await Promise.all(places.map(async ([plant, topic, at]): Promise<Noted> => ({ plant, topic, claim: (await loadNotes(plant)).topics[topic].claims[at]! })))
  const rank = (n: Noted) => ORDER.indexOf(n.claim.evidence)
  const plants = [...new Set(all.map(n => n.plant))].map(plant => ({ plant, notes: all.filter(n => n.plant === plant).sort((a, b) => rank(a) - rank(b)) }))
  return plants.sort((a, b) => (kind === 'risks' ? 0 : rank(a.notes[0]!) - rank(b.notes[0]!)) || a.plant.localeCompare(b.plant))
}
