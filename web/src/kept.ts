import { create } from 'zustand'
import { EVIDENCE, type Evidence } from './ask/types'
import type { NoteClaim } from './notes'
import { isPlantId, plantById, PLANTS, type PlantId } from './plants'

/** A finding that a visitor keeps, for example to show it to a doctor. The question is not kept: it can say something about their health. */
export interface Kept {
  plant: PlantId
  text: string
  evidence: Evidence
  sources: { title: string; url: string }[]
}
const SHELF = 'aushadhi-kept'

function load(): Kept[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(SHELF) ?? '[]')
    return Array.isArray(kept) ? (kept as Kept[]).filter(k => isPlantId(k?.plant) && k.evidence in EVIDENCE && Array.isArray(k.sources)) : []
  } catch {
    return [] // no storage in this browser, or something else wrote there
  }
}
export const useKept = create<{ kept: Kept[] }>(() => ({ kept: load() }))

function save(kept: Kept[]) {
  useKept.setState({ kept })
  try {
    localStorage.setItem(SHELF, JSON.stringify(kept))
  } catch {
    // Without storage the list lasts until the page closes.
  }
}
export function toggleKept(plant: PlantId, { text, evidence, sources }: Pick<NoteClaim, 'text' | 'evidence' | 'sources'>) {
  const { kept } = useKept.getState()
  const rest = kept.filter(k => k.plant !== plant || k.text !== text)
  save(rest.length < kept.length ? rest : [...kept, { plant, text, evidence, sources: [...new Map(sources.map(s => [s.url, { title: s.title, url: s.url }])).values()] }])
}
export const clearKept = () => save([])

/** By plant, in the order of the garden. */
export const byPlant = (kept: readonly Kept[]) => PLANTS.map(p => ({ id: p.id as PlantId, kept: kept.filter(k => k.plant === p.id) })).filter(p => p.kept.length)

/** A note with its kind of evidence and its sources, as plain text. */
export const asLines = (k: Pick<NoteClaim, 'text' | 'evidence'> & { sources: { title: string; url: string }[] }) =>
  [`- ${k.text}`, `  ${EVIDENCE[k.evidence].join('. ')}.`, ...new Set(k.sources.map(s => `  ${s.title} ${s.url}`))].join('\n')

/** For the clipboard: every note with its kind of evidence and its sources. */
export const asText = (kept: readonly Kept[]) => [
  'Notes from Aushadhi. For education only, not medical advice.',
  ...byPlant(kept).map(({ id, kept }) => [
    `${plantById(id).name} (${plantById(id).botanicalName})`,
    ...kept.map(asLines),
  ].join('\n')),
].join('\n\n')
