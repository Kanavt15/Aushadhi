import { create } from 'zustand'
import { perform } from '../garden/actions'
import { useStore } from '../store'
import { add, newAnswer, type Answer } from './answer'
import { askApi, isAwake } from './api'
import type { AskEvent } from './types'

interface AskState {
  open: boolean
  /** `saved` means the API cannot be reached, so only recorded answers are offered. */
  api: 'unknown' | 'waking' | 'live' | 'saved'
  answer: Answer | null
  /** The question being written. */
  draft: string
}
export const useAsk = create<AskState>(() => ({ open: false, api: 'unknown', answer: null, draft: '' }))

export async function openAsk(draft?: string) {
  useAsk.setState({ open: true, ...(draft !== undefined && { draft }) })
  if (useAsk.getState().api === 'live' || useAsk.getState().api === 'waking') return
  useAsk.setState({ api: 'waking' })
  useAsk.setState({ api: (await isAwake()) ? 'live' : 'saved' })
}

let running: AbortController | null = null

function show(event: AskEvent) {
  useAsk.setState(s => ({ answer: s.answer && add(s.answer, event) }))
  const { garden } = useStore.getState()
  if (garden && 'actions' in event && event.actions) perform(garden, event.actions)
}

export async function ask(question: string, plant?: string) {
  running?.abort()
  const mine = (running = new AbortController())
  const viewing = useStore.getState().plant ?? undefined
  useAsk.setState({ answer: newAnswer(question) })
  try {
    for await (const event of askApi(question, { plant, viewing }, mine.signal)) if (!mine.signal.aborted) show(event)
    if (!mine.signal.aborted) show({ event: 'done' })
  } catch {
    if (mine.signal.aborted) return // the visitor asked something else
    show({ event: 'error' })
    useAsk.setState({ api: (await isAwake()) ? 'live' : 'saved' })
  }
}

export function showSaved(question: string, events: readonly AskEvent[]) {
  running?.abort()
  useAsk.setState({ answer: newAnswer(question, true) })
  events.forEach(show)
  show({ event: 'done' })
}
