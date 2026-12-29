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
export const SITUATIONS: readonly { word: Word; name: string }[] = [
  { word: 'pregnancy', name: 'Pregnancy' },
  { word: 'milk', name: 'Breastfeeding' },
  { word: 'child', name: 'Giving it to a child' },
  { word: 'surgery', name: 'An operation' },
  { word: 'liver', name: 'A liver problem' },
  { word: 'kidney', name: 'A kidney problem' },
  { word: 'heart', name: 'A heart problem' },
  { word: 'sugar', name: 'Medicine for blood sugar' },
  { word: 'pressure', name: 'Medicine for blood pressure' },
  { word: 'bleeding', name: 'A blood thinner' },
  { word: 'medicine', name: 'Any other medicine' },
  { word: 'allergy', name: 'Allergies' },
]

/** Where the notes about risks mention a word, or every word they mention. */
export function riskPlaces(word: Word): Place[]
export function riskPlaces(): [Word, Place[]][]
export function riskPlaces(word?: Word) {
  return word ? (risks[word] ?? []) : (Object.entries(risks) as [Word, Place[]][])
}

export interface Noted {
  plant: PlantId
  topic: Topic
  claim: NoteClaim
}
/** From tests in people to tradition. */
const ORDER: Evidence[] = ['systematic_review', 'human_trial', 'review', 'case_report', 'animal_or_lab', 'traditional_use']

/** What the notes say about a health topic, by plant. Plants with tests in people come first. */
export async function notesAbout(word: Word): Promise<{ plant: PlantId; notes: Noted[] }[]> {
  const places = studied[word] ?? []
  const all = await Promise.all(places.map(async ([plant, topic, at]): Promise<Noted> => ({ plant, topic, claim: (await loadNotes(plant)).topics[topic].claims[at]! })))
  const rank = (n: Noted) => ORDER.indexOf(n.claim.evidence)
  const plants = [...new Set(all.map(n => n.plant))].map(plant => ({ plant, notes: all.filter(n => n.plant === plant).sort((a, b) => rank(a) - rank(b)) }))
  return plants.sort((a, b) => rank(a.notes[0]!) - rank(b.notes[0]!) || a.plant.localeCompare(b.plant))
}
