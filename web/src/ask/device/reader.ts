import type { Tensor } from 'onnxruntime-web/wasm'

/** Says how well each text answers a question. Higher is better; above 0 is more likely than not. */
export type Reader = (question: string, texts: readonly string[]) => Promise<number[]>

const LONGEST = 128, BATCH = 12
const CLS = 101, SEP = 102, UNKNOWN = 100

/** Splits text into the pieces of words that the model was trained on: "phytosterols" becomes phyto, ##ster, ##ols. */
export function tokenizer(vocabulary: string) {
  const ids = new Map(vocabulary.split('\n').map((word, i) => [word.replace('\r', ''), i]))
  return (text: string): number[] => {
    const out: number[] = []
    for (const word of text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '').match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []) {
      const pieces: number[] = []
      for (let start = 0; start < word.length; ) {
        let end = word.length, id: number | undefined
        while (end > start && (id = ids.get((start ? '##' : '') + word.slice(start, end))) === undefined) end--
        if (id === undefined) {
          pieces.splice(0, pieces.length, UNKNOWN)
          break
        }
        pieces.push(id)
        start = end
      }
      out.push(...pieces)
    }
    return out
  }
}

interface Model {
  ort: Pick<typeof import('onnxruntime-web/wasm'), 'Tensor'>
  session: { run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>> }
}

/** A small language model that was trained to match questions with passages (TinyBERT, 4.5 MB). It scores texts and writes nothing. */
export function readerFrom({ ort, session }: Model, vocabulary: string): Reader {
  const tokens = tokenizer(vocabulary)
  return async (question, texts) => {
    const asked = [CLS, ...tokens(question).slice(0, 40), SEP], scores: number[] = []
    for (let from = 0; from < texts.length; from += BATCH) {
      const rows = texts.slice(from, from + BATCH).map(t => [...asked, ...tokens(t).slice(0, LONGEST - asked.length - 1), SEP])
      const width = Math.max(...rows.map(r => r.length)), shape = [rows.length, width]
      const grid = (value: (row: number[], i: number) => number) => new ort.Tensor('int64', BigInt64Array.from(rows.flatMap(r => Array.from({ length: width }, (_, i) => BigInt(value(r, i))))), shape)
      const out = await session.run({ input_ids: grid((r, i) => r[i] ?? 0), attention_mask: grid((r, i) => +(i < r.length)), token_type_ids: grid((r, i) => +(i >= asked.length && i < r.length)) })
      scores.push(...(Object.values(out)[0]!.data as Float32Array))
      await new Promise(done => setTimeout(done)) // lets the garden draw a frame between two batches
    }
    return scores
  }
}
