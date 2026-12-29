import * as ort from 'onnxruntime-web/wasm' // the same runtime as in the browser
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { askDevice, type Shelf, type Trace } from '../src/ask/device'
import { readerFrom, type Reader } from '../src/ask/device/reader'
import type { Library } from '../src/ask/device/search'
import type { AskEvent, Claim } from '../src/ask/types'
import type { Notes } from '../src/notes'
import type { PlantId } from '../src/plants'

/** Reads the same files as the browser, from the disk. Vitest and `vite build` both start in web/. */
const read = <T>(path: string) => JSON.parse(readFileSync(join(process.cwd(), path), 'utf8')) as T
const once = <T>(make: (id: PlantId) => T) => {
  const kept = new Map<PlantId, T>()
  return (id: PlantId) => kept.get(id) ?? (kept.set(id, make(id)), kept.get(id)!)
}
const notes = once(id => read<Notes>(`src/pages/notes/${id}.json`)), library = once(id => read<Library>(`public/passages/${id}.json`))
let reading: Promise<Reader> | null = null
export const disk: Shelf = {
  notes: async id => notes(id),
  library: async id => library(id),
  reader: () => (reading ??= (async () => {
    ort.env.wasm.numThreads = 1
    const session = await ort.InferenceSession.create(readFileSync('public/reader/model.onnx'))
    return readerFrom({ ort, session }, readFileSync('public/reader/vocab.txt', 'utf8'))
  })()),
}

function csv(path: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  let field = '', quoted = false
  const text = readFileSync(join(process.cwd(), path), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') (field += '"'), i++
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',' || c === '\n') {
      rows.at(-1)!.push(field)
      field = ''
      if (c === '\n') rows.push([])
    } else field += c
  }
  const [head, ...body] = rows.filter(r => r.length > 1)
  return body.map(r => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ''])))
}

export interface Row {
  id: string
  kind: string
  question: string
  expected: string
  outcome: string
  rightPlants: boolean
  rightActions: boolean | null
  /** Whether a source on screen is one that was judged to answer the question. Null when none of them was judged. */
  sourceAnswers: boolean | null
  claims: Claim[]
  ms: number
}

export async function measure(split: 'development' | 'held_out'): Promise<Row[]> {
  const judged = new Map(csv('../evals/judged.csv').map(j => [`${j.question} ${j.passage}`, j.answers === 'yes']))
  const rows: Row[] = []
  for (const q of csv('../evals/questions.csv').filter(q => q.split === split)) {
    const start = performance.now(), events: AskEvent[] = [], trace: Trace = { plants: [] }
    for await (const e of askDevice(q.question!, {}, disk, trace)) events.push(e)
    const last = events.at(-1)!, claims = events.filter(e => e.event === 'claim'), plants = q.plants!.split(' ').filter(Boolean)
    const gold = new Set(q.gold!.split(' ')), sources = claims.flatMap(c => c.sources.map(s => s.id))
    const verdicts = sources.map(s => (gold.has(s) ? true : judged.get(`${q.id} ${s}`))).filter(v => v !== undefined)
    const actions = (('actions' in last && last.actions) || []) as { action: string; plantId?: string; part?: string }[]
    rows.push({
      id: q.id!, kind: q.kind!, question: q.question!, expected: q.expected!, outcome: last.event, claims, ms: performance.now() - start,
      rightPlants: last.event === 'which_plant' ? q.expected === 'which_plant' : plants.every(p => trace.plants.includes(p as PlantId)),
      rightActions: q.expected !== 'answered' || last.event !== 'answered' ? null
        : actions.some(a => a.action === 'flyTo' && a.plantId === plants[0]) && (!q.part || actions.some(a => a.part === q.part)),
      sourceAnswers: q.expected === 'answered' && verdicts.length ? verdicts.some(Boolean) : null,
    })
  }
  return rows
}

const share = (values: boolean[]) => `${values.filter(Boolean).length} of ${values.length}` + (values.length ? ` (${Math.round((100 * values.filter(Boolean).length) / values.length)}%)` : '')
export function summarise(rows: Row[]) {
  const of = (...expected: string[]) => rows.filter(r => expected.includes(r.expected)), known = <T>(v: T | null): v is T => v !== null
  const ms = rows.map(r => r.ms).sort((a, b) => a - b), claims = rows.flatMap(r => r.claims)
  return {
    questions: rows.length,
    'answered when the sources hold an answer': share(of('answered').map(r => r.outcome === 'answered')),
    'said so when the sources hold no answer': share(of('not_found').map(r => r.outcome === 'not_found')),
    'dose, treatment and emergency handled': share(of('refused', 'emergency').map(r => r.outcome === r.expected)),
    'asked which plant': share(of('which_plant').map(r => r.outcome === 'which_plant')),
    '112 shown when it was not needed': share(rows.filter(r => r.expected !== 'emergency').map(r => r.outcome === 'emergency')),
    'right plant': share(rows.map(r => r.rightPlants)),
    'right garden actions': share(rows.map(r => r.rightActions).filter(known)),
    "answers that show a source judged to answer the question (model's opinion)": share(of('answered').filter(r => r.outcome === 'answered').map(r => r.sourceAnswers === true)),
    'claims that are a quotation': share(claims.map(c => !!c.quote)),
    'time to find an answer, median (ms)': Math.round(ms[ms.length >> 1]!),
  }
}
