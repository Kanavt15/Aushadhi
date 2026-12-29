import type { Claim, Evidence } from './ask/types'
import type { PlantId } from './plants'

/** What the app knows about a plant without being asked. Written by evals/save_notes.py. */
export interface Article {
  id: string
  title: string
  url: string
  licence: string
  year: string
  evidence: Evidence
}
export const TOPICS = ['risks', 'people', 'lab', 'tradition'] as const // risks come first, as in every answer
export type Topic = (typeof TOPICS)[number]
export type NoteClaim = Omit<Claim, 'language'>
export interface Notes {
  recorded: string
  model: string
  /** `rejected` counts the notes that said more than their source. */
  topics: Record<Topic, { questions: string[]; claims: NoteClaim[]; rejected: number }>
  articles: Article[]
}

const FILES = import.meta.glob<{ default: Notes }>('./pages/notes/*.json')
const loaded = new Map<PlantId, Promise<Notes>>()
/** One file for each plant, loaded the first time it is needed. */
export function loadNotes(id: PlantId): Promise<Notes> {
  let notes = loaded.get(id)
  if (!notes) loaded.set(id, (notes = FILES[`./pages/notes/${id}.json`]!().then(m => m.default)))
  notes.catch(() => loaded.delete(id)) // so that it can be tried again
  return notes
}
