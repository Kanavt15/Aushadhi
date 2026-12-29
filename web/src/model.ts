import type { InferenceSession } from 'onnxruntime-web/wasm'

/** What the two models share, the one for photos and the one for questions. Both run in the browser, so nothing is sent anywhere. */
type Runtime = typeof import('onnxruntime-web/wasm')

/** Keeps a model on the device, so that only the first use downloads it. */
async function download(url: string, shelf: string): Promise<ArrayBuffer> {
  const cache = await globalThis.caches?.open(shelf).catch(() => undefined)
  const kept = await cache?.match(url)
  if (kept) return kept.arrayBuffer()
  const reply = await fetch(url)
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`)
  await cache?.put(url, reply.clone()).catch(() => undefined) // a full disk is no reason to fail
  return reply.arrayBuffer()
}

/** `shelf` names the version of the model in the browser's storage. A new model needs a new name. */
export async function openModel(url: string, shelf: string): Promise<{ ort: Runtime; session: InferenceSession }> {
  const [ort, model] = await Promise.all([import('onnxruntime-web/wasm'), download(url, shelf)])
  ort.env.wasm.numThreads = 1 // more need special headers, which GitHub Pages does not send
  return { ort, session: await ort.InferenceSession.create(model) }
}
