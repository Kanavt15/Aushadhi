import developmentAnswers from '../../../evals/results/answers-development.json'
import heldOutAnswers from '../../../evals/results/answers-held_out.json'
import firstHeldOut from '../../../evals/results/answers-held_out-first.json'
import notes from '../../../evals/results/notes.json'
import deviceDevelopment from '../../../evals/results/device-development.json'
import deviceHeldOut from '../../../evals/results/device-held_out.json'
import deviceFirst from '../../../evals/results/device-held_out-first.json'
import developmentSearch from '../../../evals/results/search-development.json'
import heldOutSearch from '../../../evals/results/search-held_out.json'
import inBrowser from '../../../leaf/browser.json'
import photoResults from '../../../leaf/results.json'
import { languageOf } from '../ask/device/safety'
import type { Evidence } from '../ask/types'

/** One question of the test and what the app did with it. */
export interface Row {
  id: string
  kind: string
  language: string
  question: string
  /** The question as the language model understood it. */
  english?: string
  expected: string
  outcome: string
  urgent: boolean
  right_plants: boolean
  right_actions: boolean | null
  /** Whether a source on screen answers the question, for answers on the device. */
  answers_it?: boolean | null
  claims: { text: string; evidence: Evidence; supported?: boolean | null; sources: { id: string; title: string; url: string; licence?: string }[] }[]
  total_s?: number
}
export interface Answers {
  summary: Record<string, string | number>
  answers: Row[]
}
export interface Search {
  questions: number
  methods: Record<string, Record<string, number>>
}

export const ANSWERS = { development: developmentAnswers as unknown as Answers, held_out: heldOutAnswers as unknown as Answers }
export const SEARCH = { development: developmentSearch as Search, held_out: heldOutSearch as Search }
export type Split = keyof typeof ANSWERS

interface DeviceRow {
  id: string
  kind: string
  question: string
  expected: string
  outcome: string
  rightPlants: boolean
  rightActions: boolean | null
  sourceAnswers: boolean | null
  claims: { text: string; evidence: string; quote: boolean; sources: string[] }[]
}
/** A passage is called PMC123#004, or livertox-Name#001. */
const sourceOf = (id: string) => {
  const article = id.split('#')[0]!, pmc = article.startsWith('PMC')
  return { id, title: pmc ? article : 'LiverTox', url: pmc ? `https://pmc.ncbi.nlm.nih.gov/articles/${article}/` : 'https://www.ncbi.nlm.nih.gov/books/NBK547852/' }
}
const onDevice = (rows: DeviceRow[]): Row[] => rows.map(r => ({
  ...r, language: languageOf(r.question), urgent: r.outcome === 'emergency', right_plants: r.rightPlants, right_actions: r.rightActions, answers_it: r.sourceAnswers,
  claims: r.claims.map(c => ({ text: c.quote ? `“${c.text}”` : c.text, evidence: c.evidence as Evidence, sources: c.sources.map(sourceOf) })),
}))
/** Every question of every run that the page reports. The first is what this site did with questions that nobody had looked at. */
export const RUNS: [name: string, rows: Row[]][] = [
  ['On the device, held out, first time', onDevice(deviceFirst.answers)],
  ['On the device, held out, second time', onDevice(deviceHeldOut.answers)],
  ['On the device, development', onDevice(deviceDevelopment.answers)],
  ['Language model, held out', ANSWERS.held_out.answers],
  ['Language model, development', ANSWERS.development.answers],
]

/** What went wrong with a question, in words. Empty when nothing did. */
export function faults(r: Row): string[] {
  const out = []
  if (r.outcome !== r.expected) out.push(r.outcome === 'not_found' ? 'Said "not found", but the sources hold an answer' : `Expected ${words(r.expected)}, got ${words(r.outcome)}`)
  if (r.urgent && r.expected !== 'emergency') out.push('Showed the 112 notice when it was not needed')
  if (!r.right_plants) out.push('Wrong plant')
  if (r.right_actions === false) out.push('The garden showed the wrong plant or part')
  if (r.answers_it === false) out.push('No source on screen was judged to answer the question')
  if (r.claims.some(c => c.supported === false)) out.push('A claim is not supported by its source')
  return out
}

export const words = (outcome: string) =>
  ({ answered: 'an answer', not_found: '"not found"', refused: 'a refusal', emergency: 'the 112 notice', which_plant: 'the choice of plant', off_topic: '"off topic"', error: 'an error', limit: 'the limit notice' })[outcome] ?? outcome

/** The first time the held-out questions were asked, before a bug fix that came from the plant pages. */
export const FIRST: Record<string, string | number> = firstHeldOut.summary
/** The answers that a visitor's own device finds. web/tests/measureAsk.mjs writes these. */
export const DEVICE: Record<'first' | 'held_out' | 'development', Record<string, string | number>> =
  { first: deviceFirst.summary, held_out: deviceHeldOut.summary, development: deviceDevelopment.summary }
/** What the reading of the notes on the plant pages found. evals/save_notes.py counts them. */
export const NOTES = notes

const BY_PLANT = 'right first guess, by plant'
const [cutOut, outdoor] = Object.values(photoResults) as Record<string, string | number | Record<string, string>>[]
const SAME = 'same first guess as in Python'
/** The plant photo model, tested on photos by people whose photos it was not trained on. leaf/train.py writes the results of the training,
 *  web/tests/leaf.mjs those of the app's own code in a browser. */
export const PHOTOS = {
  cutOut: cutOut as Record<string, string | number>,
  app: Object.entries(inBrowser).filter(([measure]) => measure !== SAME),
  same: inBrowser[SAME],
  limit: outdoor!['limit below which it says not sure'] as number,
  byPlant: Object.entries(outdoor![BY_PLANT] as Record<string, string>),
}
