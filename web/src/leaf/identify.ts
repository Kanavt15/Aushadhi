import type { InferenceSession } from 'onnxruntime-web/wasm'
import { isPlantId, type PlantId } from '../plants'

export interface Guess {
  plant: PlantId
  /** From 0 to 1. */
  confidence: number
}
export interface Identified {
  /** False when no plant of the garden is likely enough. Then the guesses are only the closest ones. */
  sure: boolean
  /** The three most likely plants, best first. */
  guesses: Guess[]
}

const SIZE = 224
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225]
const FILES = `${import.meta.env.BASE_URL}leaf/`

/** The last step of the model: one column of weights for each class, made by leaf/train.py. */
export interface Head {
  classes: string[]
  limit: number
  weights: Float32Array
}

/** Red, green and blue planes, scaled the way the model expects. */
export function planes(pixels: Uint8ClampedArray): Float32Array {
  const n = pixels.length / 4, out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[c * n + i] = (pixels[i * 4 + c]! / 255 - MEAN[c]!) / STD[c]!
  return out
}

/** Turns the model's output, one row of numbers for each patch of the photo, into guesses. The first row sums up the whole photo. */
export function judge(tokens: Float32Array, width: number, { classes, limit, weights }: Head): Identified {
  const rows = tokens.length / width, x = new Float64Array(width * 2)
  for (let j = 0; j < width; j++) {
    x[j] = tokens[j]!
    for (let r = 1; r < rows; r++) x[width + j]! += tokens[r * width + j]! / (rows - 1)
  }
  const length = Math.hypot(...x)
  const scores = classes.map((_, k) => {
    let sum = weights[x.length * classes.length + k]! // the constant
    for (let j = 0; j < x.length; j++) sum += (x[j]! / length) * 10 * weights[j * classes.length + k]!
    return sum
  })
  const top = Math.max(...scores), shares = scores.map(s => Math.exp(s - top)), total = shares.reduce((a, b) => a + b)
  const guesses = classes
    .flatMap((plant, k) => (isPlantId(plant) ? [{ plant, confidence: shares[k]! / total }] : [])) // "other" is not a plant
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3)
  return { sure: guesses[0]!.confidence >= limit, guesses }
}

/** The middle square of the photo. */
async function pixelsOf(photo: Blob): Promise<Uint8ClampedArray> {
  const image = await createImageBitmap(photo)
  const side = Math.min(image.width, image.height), canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  g.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  image.close()
  return g.getImageData(0, 0, SIZE, SIZE).data
}

/** Keeps the 24 MB model on the device, so that only the first use downloads it. */
async function download(name: string): Promise<Response> {
  const url = FILES + name, cache = await globalThis.caches?.open('leaf-1').catch(() => undefined)
  const kept = await cache?.match(url)
  if (kept) return kept
  const reply = await fetch(url)
  if (!reply.ok) throw new Error(`${name}: ${reply.status}`)
  await cache?.put(url, reply.clone()).catch(() => undefined) // a full disk is no reason to fail
  return reply
}

let loading: Promise<{ session: InferenceSession; head: Head; ort: typeof import('onnxruntime-web/wasm') }> | null = null
function load() {
  loading ??= (async () => {
    const ort = await import('onnxruntime-web/wasm')
    ort.env.wasm.numThreads = 1 // more need special headers, which GitHub Pages does not send
    const [model, weights, about] = await Promise.all([download('model.onnx'), fetch(`${FILES}weights.bin`), fetch(`${FILES}classes.json`)])
    const session = await ort.InferenceSession.create(await model.arrayBuffer())
    return { ort, session, head: { ...((await about.json()) as Pick<Head, 'classes' | 'limit'>), weights: new Float32Array(await weights.arrayBuffer()) } }
  })()
  loading.catch(() => (loading = null)) // so that the next try starts again
  return loading
}

/** Names the plant in a photo. Everything runs in the browser: the photo is not sent anywhere. */
export async function identify(photo: Blob): Promise<Identified> {
  const pixels = await pixelsOf(photo), { ort, session, head } = await load()
  const { last_hidden_state: out } = await session.run({ pixel_values: new ort.Tensor('float32', planes(pixels), [1, 3, SIZE, SIZE]) })
  return judge(out!.data as Float32Array, out!.dims[2]!, head)
}
