import { create } from 'zustand'
import { perform } from '../garden/actions'
import { isPlantId } from '../plants'
import { useStore } from '../store'
import { add, newAnswer, type Answer } from './answer'
import { askApi, isAwake } from './api'
import { askDevice, online } from './device'
import { EMERGENCY } from './device/safety'
import type { AskEvent } from './types'

interface AskState {
  /** `none` means that no server answers, so every question is answered on this device. */
  server: 'unknown' | 'waking' | 'live' | 'none'
  /** Newest last. They are gone when the page closes. */
  answers: Answer[]
  /** The question being written. */
  draft: string
}
export const useAsk = create<AskState>(() => ({ server: 'unknown', answers: [], draft: '' }))
/** More than this many answers are not kept. */
const KEEP = 20

let waking: Promise<void> | null = null
/** Call when a visitor is about to ask: it wakes the server, and loads what this device needs to answer without one. */
export const getReady = () => (waking ??= wake())
async function wake() {
  useAsk.setState({ server: 'waking' })
  const live = await isAwake()
  useAsk.setState({ server: live ? 'live' : 'none' })
  if (!live) void online.reader()
}

let running: AbortController | null = null

function show(event: AskEvent) {
  useAsk.setState(s => ({ answers: s.answers.map((a, i) => (i === s.answers.length - 1 ? add(a, event) : a)) }))
  const { garden } = useStore.getState()
  if (garden && 'actions' in event && event.actions) perform(garden, event.actions)
}
const begin = (answer: Answer) => useAsk.setState(s => ({ answers: [...s.answers.slice(1 - KEEP), answer] }))
/** Starts the last answer again, without what has arrived so far. */
const restart = (question: string, by: Answer['by']) => useAsk.setState(s => ({ answers: [...s.answers.slice(0, -1), newAnswer(question, by)] }))

/** `plant` is the one the question was chosen at or shared with, for "Is it safe?" and for a name that two plants share. */
export async function ask(question: string, plant?: string) {
  running?.abort()
  const { signal } = (running = new AbortController())
  const viewing = plant ?? useStore.getState().plant ?? lastPlant()
  const run = async (events: AsyncIterable<AskEvent>) => {
    for await (const event of events) {
      if (signal.aborted) return // the visitor asked something else
      show(event)
    }
    if (!signal.aborted) show({ event: 'done' })
  }
  begin(newAnswer(question, 'device'))
  // A sleeping server may take long to wake, and this device can answer meanwhile. An emergency waits for nothing.
  const urgent = EMERGENCY.test(question)
  if (!urgent) await Promise.race([getReady(), new Promise(late => setTimeout(late, 2500))])
  if (signal.aborted) return
  if (!urgent && useAsk.getState().server === 'live')
    try {
      restart(question, 'server')
      return await run(askApi(question, { plant, viewing }, signal))
    } catch (error) {
      if (signal.aborted) return
      console.warn('The server did not answer, so this device does.', error)
      useAsk.setState({ server: 'none' })
      restart(question, 'device')
    }
  try {
    await run(askDevice(question, { plant, viewing }))
  } catch (error) {
    if (signal.aborted) return
    console.warn('This device could not answer.', error)
    show({ event: 'error' })
  }
}

/** "Is it safe?" can also be about the plant of the answer before. */
function lastPlant() {
  const plants = useAsk.getState().answers.at(-1)?.plants
  return plants?.length === 1 && isPlantId(plants[0]) ? plants[0] : undefined
}

/** Shows an answer that the language model gave earlier. */
export function showSaved(question: string, events: readonly AskEvent[]) {
  running?.abort()
  begin(newAnswer(question, 'saved'))
  events.forEach(show)
  show({ event: 'done' })
}
