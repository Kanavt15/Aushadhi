import { describe, expect, it, vi } from 'vitest'
import { add, newAnswer } from '../../src/ask/answer'
import { readEvents } from '../../src/ask/api'
import type { AskEvent, Claim } from '../../src/ask/types'
import { parseAction, perform } from '../../src/garden/actions'
import type { Garden } from '../../src/garden/types'

const claim: Claim = { text: 'हल्दी…', language: 'hi', evidence: 'review', sources: [] }

describe('garden actions from the API', () => {
  it.each([
    { action: 'flyTo', plantId: 'neem' },
    { action: 'highlightPart', plantId: 'ginger', part: 'root' },
    { action: 'showRoots', on: true },
    { action: 'setTime', value: 0.5 },
    { action: 'compare', plantIds: ['neem', 'tulsi'] },
  ])('accepts $action', action => expect(parseAction(action)).toEqual(action))

  it.each([
    null, 'flyTo', {}, { action: 'deleteEverything' }, { action: 'flyTo', plantId: 'hemlock' }, { action: 'flyTo', plantId: '__proto__' },
    { action: 'highlightPart', plantId: 'neem', part: 'soul' }, { action: 'showRoots', on: 'yes' }, { action: 'setTime', value: 7 },
    { action: 'setTime', value: NaN }, { action: 'compare', plantIds: ['neem'] }, { action: 'compare', plantIds: ['neem', 'hemlock'] },
  ])('ignores %j', action => expect(parseAction(action)).toBeNull())

  it('sends a comparison to the garden', () => {
    const garden = { compare: vi.fn() } as unknown as Garden
    perform(garden, [{ action: 'compare', plantIds: ['ginger', 'turmeric'] }])
    expect(garden.compare).toHaveBeenCalledWith(['ginger', 'turmeric'])
  })

  it('runs the good ones in order and skips the rest', () => {
    const garden = { flyTo: vi.fn(), highlightPart: vi.fn(), showRoots: vi.fn() } as unknown as Garden
    perform(garden, [{ action: 'flyTo', plantId: 'ginger' }, { action: 'nonsense' }, { action: 'highlightPart', plantId: 'ginger', part: 'root' }])
    expect(garden.flyTo).toHaveBeenCalledWith('ginger')
    expect(garden.highlightPart).toHaveBeenCalledWith('ginger', 'root')
    expect(garden.showRoots).not.toHaveBeenCalled()
  })
})

describe('the event stream', () => {
  it('is read correctly when it is cut anywhere, even inside a Hindi letter', async () => {
    const bytes = new TextEncoder().encode(`data: ${JSON.stringify({ event: 'claim', ...claim })}\n\ndata: {"event":"done"}\n\n`)
    for (const size of [1, 7, 1000]) {
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size))
          c.close()
        },
      })
      const events: AskEvent[] = []
      for await (const e of readEvents(body)) events.push(e)
      expect(events).toEqual([{ event: 'claim', ...claim }, { event: 'done' }])
    }
  })
})

describe('the answer on screen', () => {
  const after = (...events: AskEvent[]) => events.reduce(add, newAnswer('?'))
  it('grows claim by claim and ends with the plants it is about', () => {
    const answer = after({ event: 'status', step: 'answering' }, { event: 'claim', ...claim }, { event: 'answered', actions: [{ action: 'flyTo', plantId: 'neem' }, { action: 'flyTo', plantId: 'x' }] }, { event: 'done' })
    expect(answer).toMatchObject({ step: null, outcome: 'answered', plants: ['neem'] })
    expect(answer.claims).toHaveLength(1)
  })
  it('keeps the 112 notice while the answer goes on', () => {
    const answer = after({ event: 'urgent', text: 'Call 112' }, { event: 'status', step: 'searching' }, { event: 'claim', ...claim })
    expect(answer).toMatchObject({ urgent: 'Call 112', step: 'searching', outcome: null })
  })
  it('is an error when the stream stops early', () => expect(after({ event: 'status', step: 'searching' }, { event: 'done' }).outcome).toBe('error'))
})
