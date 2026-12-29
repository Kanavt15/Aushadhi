import type { PlantId } from '../plants'

/** What the API sends. api/app/flow.py makes these, and device/index.ts when there is no API. */

export const EVIDENCE = {
  systematic_review: ['Systematic review', 'Several studies in people, looked at together'],
  human_trial: ['Trial in people', 'Tested in people'],
  review: ['Review article', 'An overview that mixes kinds of evidence'],
  case_report: ['Case report', 'What happened to one or a few people'],
  animal_or_lab: ['Animal or lab study', 'Not tested in people'],
  traditional_use: ['Traditional use', 'How it has been used, not proof that it works'],
} as const
export type Evidence = keyof typeof EVIDENCE

export interface Source {
  /** The passage, such as PMC123#004. */
  id: string
  title: string
  section: string
  passage: string
  url: string
  licence: string
  year: number | null
  evidence: Evidence
}

export interface Claim {
  text: string
  language: string
  evidence: Evidence
  sources: Source[]
  /** The plant it is about, when an answer covers several. */
  plant?: PlantId
  /** The text is a sentence of the source, in its own words. */
  quote?: boolean
}

export interface Choice {
  plantId: string
  name: string
}

export type AskEvent =
  | { event: 'status'; step: 'understanding' | 'searching' | 'answering'; actions?: unknown[] }
  | { event: 'safety' | 'urgent'; text: string }
  | ({ event: 'claim' } & Claim)
  | { event: 'answered'; actions: unknown[]; plants?: PlantId[]; /** Words of the question that no source about the plant has. */ missing?: string[] }
  | { event: 'refused'; text: string; actions: unknown[] }
  | { event: 'not_found'; text: string; sources: Source[]; missing?: string[] }
  | { event: 'which_plant'; text: string; options: Choice[] }
  | { event: 'emergency' | 'off_topic'; text: string }
  | { event: 'limit' | 'error' | 'done' }
