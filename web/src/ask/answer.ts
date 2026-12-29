import { parseAction } from '../garden/actions'
import type { PlantId } from '../plants'
import type { AskEvent, Choice, Claim, Source } from './types'

export interface Answer {
  /** Tells two answers to the same question apart. */
  id: number
  question: string
  /** Who answered: the search on this device, the language model on the server, or a recording of that model. */
  by: 'device' | 'server' | 'saved'
  step: 'understanding' | 'searching' | 'answering' | null
  outcome: Exclude<AskEvent['event'], 'status' | 'safety' | 'urgent' | 'claim' | 'done'> | null
  /** The 112 notice, when the question may be about an emergency but an answer still follows. */
  urgent: string | null
  safety: string | null
  claims: Claim[]
  text: string | null
  /** The closest passages, when nothing answers the question. */
  closest: Source[]
  options: Choice[]
  /** Plants the answer is about, for the buttons that go there. */
  plants: PlantId[]
  /** What the garden did to show the answer, so that it can be shown again. */
  actions: unknown[]
  /** Words of the question that no source about the plant has. */
  missing: string[]
}

let made = 0
export const newAnswer = (question: string, by: Answer['by'] = 'server'): Answer => ({
  id: ++made, question, by, actions: [], missing: [], step: 'understanding', outcome: null, urgent: null, safety: null, claims: [], text: null, closest: [], options: [], plants: [],
})

/** Adds one event to the answer on screen. */
export function add(answer: Answer, e: AskEvent): Answer {
  switch (e.event) {
    case 'status':
      // An answer that finds nothing is still about the plant that was searched for.
      return { ...answer, step: e.step, ...(e.actions && { actions: e.actions, plants: plantsIn(e.actions) }) }
    case 'safety':
      return { ...answer, safety: e.text }
    case 'urgent':
      return { ...answer, urgent: e.text }
    case 'claim':
      return { ...answer, claims: [...answer.claims, e] }
    case 'done':
      // A stream that ends without a result was cut off on the way.
      return { ...answer, step: null, outcome: answer.outcome ?? 'error' }
    default:
      return {
        ...answer,
        step: null,
        outcome: e.event,
        text: 'text' in e ? e.text : null,
        closest: 'sources' in e ? e.sources : [],
        options: 'options' in e ? e.options : [],
        actions: 'actions' in e ? e.actions : answer.actions,
        missing: ('missing' in e && e.missing) || [],
        plants: ('plants' in e && e.plants) || ('actions' in e ? plantsIn(e.actions) : answer.plants),
      }
  }
}

function plantsIn(actions: unknown[]): PlantId[] {
  const known = actions.map(parseAction)
  return [...new Set(known.flatMap(a => (a?.action === 'flyTo' ? [a.plantId] : a?.action === 'compare' ? a.plantIds : [])))]
}
