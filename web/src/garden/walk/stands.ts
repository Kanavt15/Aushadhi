import { plantById, PLANTS, type PlantId } from '../../plants'
import type { Spot } from '../../plants/schema'
import { pathDistance } from '../world/ground'
import { BODY, floor, girth, isFree } from './floor'

/** Height of a visitor's eyes. */
export const EYE = 1.6

export interface Facing {
  yaw: number
  /** Positive looks down, as for the orbit camera. */
  pitch: number
}
/** Where a visitor stops to look at a plant, and where its name board is planted. */
export interface Stand extends Facing {
  at: Spot
  board: { at: Spot; yaw: number }
}

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** The direction in which something lies. Looking along -z is 0, as for the cameras. */
export const yawTo = ([x, z]: Spot, [toX, toZ]: Spot) => Math.atan2(x - toX, z - toZ)

export function facing(from: Spot, id: PlantId): Facing {
  const { at, base, view, model } = plantById(id), away = Math.hypot(at[0] - from[0], at[1] - from[1])
  // A tree is taller than the picture from close by, so look at the lower part of its crown.
  const height = (base ?? floor(...at)) + view.lift * (model.form === 'tree' ? 0.72 : 1)
  return { yaw: yawTo(from, at), pitch: Math.atan2(floor(...from) + EYE - height, away) }
}

/** Another plant stands between the two places. */
const hidden = (id: PlantId, [ax, az]: Spot, [bx, bz]: Spot) => PLANTS.some(p => {
  if (p.id === id || p.id === 'lotus') return false
  const [x, z] = p.at, dx = bx - ax, dz = bz - az
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(ax + dx * t - x, az + dz * t - z) < girth(p.id) * 0.8
})

function find(id: PlantId): Stand {
  const { at, base, view, footprint, model } = plantById(id), [x, z] = at
  // Eyes see wider than the orbit camera, so the same picture is seen from nearer.
  const near = girth(id) + BODY + 1.7, ideal = Math.max(near, Math.min(7, view.distance * 0.68)) + (base ? 1.6 : 0)
  let best: Spot | null = null, least = Infinity
  for (let k = 0; k < 36; k++)
    for (let away = near; away <= ideal + 2.5; away += 0.25) {
      const a = (k / 36) * Math.PI * 2, from: Spot = [x + Math.sin(a) * away, z + Math.cos(a) * away]
      if (!isFree(...from)) continue
      // Near a path, on the side from which the plant looks best, and with nothing in front of it
      const score = Math.max(0, pathDistance(...from)) * 0.35 + Math.abs(turn(a - view.yaw)) * 0.7 + Math.abs(away - ideal) * 0.8 + (hidden(id, from, at) ? 6 : 0)
      if (score < least) [best, least] = [from, score]
    }
  if (!best) throw new Error(`There is nowhere to stand near ${id}`)
  const to = yawTo(best, at), away = Math.hypot(best[0] - x, best[1] - z)
  // The board stands at the plant's edge, a little to the right, and never too far away to read.
  const edge = model.form === 'tree' ? 0.75 : footprint + 0.3
  const out = Math.max(edge, away - 2.2), side = to + Math.min(0.6, 0.5 / out)
  const board: Spot = [x + Math.sin(side) * out, z + Math.cos(side) * out]
  return { at: best, ...facing(best, id), board: { at: board, yaw: yawTo(best, board) } }
}

const found = new Map<PlantId, Stand>()
export function standFor(id: PlantId): Stand {
  let stand = found.get(id)
  if (!stand) found.set(id, (stand = find(id)))
  return stand
}
