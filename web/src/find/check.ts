import { create } from 'zustand'
import type { Word } from '../ask/device/words'
import { asLines } from '../kept'
import { loadNotes, type NoteClaim } from '../notes'
import { plantById, PLANTS, type PlantId } from '../plants'
import { nameOf, riskPlaces, SITUATIONS } from './topics'

/** What a visitor uses, and what applies to them. It says something about their health, so it is only in memory: never stored, never sent. */
export interface Chosen {
  plants: PlantId[]
  situations: Word[]
}
export const useCheck = create<Chosen>(() => ({ plants: [], situations: [] }))
const flip = <T>(list: T[], item: T) => (list.includes(item) ? list.filter(x => x !== item) : [...list, item])
export const flipPlant = (id: PlantId) => useCheck.setState(s => ({ plants: flip(s.plants, id) }))
export const flipSituation = (word: Word) => useCheck.setState(s => ({ situations: flip(s.situations, word) }))

export interface Checked {
  plant: PlantId
  /** Notes about risks that mention something that applies, and what. */
  fits: { claim: NoteClaim; mentions: Word[] }[]
  /** All other notes about the risks of a chosen plant. */
  others: NoteClaim[]
  /** What applies, but no note about this plant mentions. That is a gap in the sources, not good news. */
  silent: Word[]
}

/** Without a chosen plant it goes through all of them, and returns those with a note that fits. */
export async function check({ plants, situations }: Chosen): Promise<Checked[]> {
  const places = situations.flatMap(word => riskPlaces(word).map(([plant, , at]) => ({ word, plant, at })))
  const all = PLANTS.filter(p => (plants.length ? plants.includes(p.id) : places.some(f => f.plant === p.id)))
  return Promise.all(all.map(async ({ id }): Promise<Checked> => {
    const { claims } = (await loadNotes(id)).topics.risks
    const mentions = claims.map((_, at) => places.filter(p => p.plant === id && p.at === at).map(p => p.word))
    return {
      plant: id,
      fits: claims.flatMap((claim, i) => (mentions[i]!.length ? [{ claim, mentions: mentions[i]! }] : [])),
      others: plants.length ? claims.filter((_, i) => !mentions[i]!.length) : [],
      silent: situations.filter(word => !mentions.some(m => m.includes(word))),
    }
  }))
}

/** Too wide to say anything about two plants. */
const VAGUE: readonly Word[] = ['medicine', 'child']
/** Risks that the notes about more than one of these plants mention, those of the most plants first. */
export const inCommon = (plants: readonly PlantId[]) => riskPlaces()
  .map(([word, places]) => ({ word, name: nameOf(word), plants: plants.filter(p => places.some(([plant]) => plant === p)) }))
  .filter(c => c.plants.length > 1 && !VAGUE.includes(c.word))
  .sort((a, b) => b.plants.length - a.plants.length || a.name.localeCompare(b.name))

export const situationName = (word: Word) => SITUATIONS.find(s => s.word === word)!.name

/** For the clipboard, to send to a doctor. */
export const checkAsText = ({ plants, situations }: Chosen, found: readonly Checked[]) => [
  'What the notes of Aushadhi say about risks. For education only, not medical advice.',
  [plants.length && `Plants: ${plants.map(p => plantById(p).name).join(', ')}`, situations.length && `What applies: ${situations.map(situationName).join(', ')}`].filter(Boolean).join('\n'),
  ...found.map(({ plant, fits, others, silent }) => [
    `${plantById(plant).name} (${plantById(plant).botanicalName})`,
    ...fits.map(f => asLines(f.claim)),
    ...others.map(asLines),
    ...(plants.length && silent.length ? [`No note about it mentions: ${silent.map(situationName).join(', ')}. That does not mean it is safe.`] : []),
  ].join('\n')),
].join('\n\n')
