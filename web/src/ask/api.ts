import type { AskEvent } from './types'

/** Where the API runs. Without it, as on a copy of the site with no server, questions are answered on the device. */
const API = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '')).replace(/\/$/, '')

/** Free hosts put a server to sleep, and waking one takes a while. */
export async function isAwake(): Promise<boolean> {
  if (!API) return false
  try {
    return (await fetch(`${API}/health`, { signal: AbortSignal.timeout(40_000) })).ok
  } catch {
    return false
  }
}

/** Splits a server-sent event stream into events. A piece from the network can end anywhere, even inside a letter. */
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<AskEvent> {
  const reader = body.getReader(), decoder = new TextDecoder()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    text += decoder.decode(value, { stream: !done })
    const blocks = text.split('\n\n')
    text = blocks.pop()!
    for (const block of blocks) if (block.startsWith('data: ')) yield JSON.parse(block.slice(6)) as AskEvent
    if (done) return
  }
}

export async function* askApi(question: string, about: { plant?: string; viewing?: string }, signal: AbortSignal) {
  const reply = await fetch(`${API}/ask`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, ...about }), signal,
  })
  if (!reply.ok || !reply.body) throw new Error(`The API replied ${reply.status}`)
  yield* readEvents(reply.body)
}
