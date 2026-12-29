import { PLANTS, plantById } from '../../plants'
import type { Spot } from '../../plants/schema'
import { TREES } from '../world/forest'
import { ground } from '../world/ground'
import { POSTS } from '../world/pergola'

/** Half the width of a visitor. */
export const BODY = 0.3
/** How far from the middle a visitor can walk. */
export const EDGE = 24
/** Where the bank is dry. */
const BANK = 9.15
/** The stones from the south bank to the altar, and the altar's lowest step. */
const STONES = { half: 0.45, from: 3, to: 9.4 }, STEP = 3.2

interface Round {
  x: number
  z: number
  /** How near the middle of a visitor may come. */
  r: number
}

/** The trunk of a tree, or the whole of a smaller plant. */
export const girth = (id: (typeof PLANTS)[number]['id']) => {
  const { footprint, model, base } = plantById(id)
  return base ? 0.95 : model.form === 'tree' ? 0.4 : footprint
}
const BLOCKS: readonly Round[] = [
  ...PLANTS.filter(p => p.id !== 'lotus').map(p => ({ x: p.at[0], z: p.at[1], r: girth(p.id) + BODY })),
  ...TREES.map(({ at: [x, z], scale }) => ({ x, z, r: 0.45 * scale + BODY })),
  ...POSTS.map(([x, z]) => ({ x, z, r: 0.12 + BODY })),
]

/** Height of what a visitor stands on. */
export function floor(x: number, z: number) {
  const r = Math.hypot(x, z)
  if (r < 3.35) return r < 1.88 ? 0.66 : r < 2.58 ? 0.42 : 0.18
  const land = ground(x, z)
  return Math.abs(x) < 0.9 && z > 0 && r < 10 ? Math.max(0.13, land) : land
}

/** The nearest dry place: the bank, the stones, or the altar's steps. */
function onLand(x: number, z: number): Spot {
  const r = Math.hypot(x, z) || 0.001
  if (r >= BANK) return r > EDGE ? [(x * EDGE) / r, (z * EDGE) / r] : [x, z]
  const { half, from, to } = STONES
  const places: Spot[] = [
    [(x * BANK) / r, (z * BANK) / r],
    [Math.min(half, Math.max(-half, x)), Math.min(to, Math.max(from, z))],
    r > STEP ? [(x * STEP) / r, (z * STEP) / r] : [x, z],
  ]
  const far = ([a, b]: Spot) => Math.hypot(a - x, b - z)
  return places.reduce((a, b) => (far(b) < far(a) ? b : a))
}

/** Pushes a visitor out of whatever is in the way. A free place comes back unchanged. */
function settle(x: number, z: number): Spot {
  for (let round = 0; round < 4; round++) {
    const [fromX, fromZ] = [x, z]
    for (const o of BLOCKS) {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz)
      if (d >= o.r) continue
      x = d ? o.x + (dx * o.r) / d : o.x + o.r
      z = d ? o.z + (dz * o.r) / d : o.z
    }
    ;[x, z] = onLand(x, z)
    if (x === fromX && z === fromZ) break
  }
  return [x, z]
}

export const isFree = (x: number, z: number) => {
  const [a, b] = settle(x, z)
  return Math.hypot(a - x, b - z) < 0.01
}

/** One step. It slides along what is in the way, and ends where it began if there is no room, as between two bushes. */
export function step(from: Spot, x: number, z: number): Spot {
  const to = settle(x, z)
  return isFree(...to) ? to : from
}
