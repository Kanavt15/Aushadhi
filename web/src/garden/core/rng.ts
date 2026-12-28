export interface Rng {
  /** A number from 0 up to 1. */
  (): number
  /** A number from a up to b. */
  in(a: number, b: number): number
}

/**
 * Seeded random numbers (mulberry32). The same seed always grows the same garden,
 * so screenshots can be compared and a plant looks the same on every visit.
 */
export function random(seed: number): Rng {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return Object.assign(next, { in: (a: number, b: number) => a + (b - a) * next() })
}
