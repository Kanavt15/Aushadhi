import type { Spot } from '../../plants/schema'
import { pathDistance } from '../world/ground'
import { EDGE, isFree, step } from './floor'

const CELL = 0.5, SIDE = (EDGE / CELL) * 2 + 1
/** Grass costs more than a path, so a route keeps to the paths unless that is a long way round. */
const GRASS = 1.8
const spotOf = (cell: number): Spot => [(cell % SIDE) * CELL - EDGE, Math.floor(cell / SIDE) * CELL - EDGE]

/** What it costs to cross each cell. 0 means that something is in the way. */
let costs: Float32Array | null = null
const map = () => (costs ??= Float32Array.from({ length: SIDE * SIDE }, (_, cell) => {
  const [x, z] = spotOf(cell)
  return isFree(x, z) ? (pathDistance(x, z) < 0.1 ? 1 : GRASS) : 0
}))

const NEXT = [-1, 0, 1].flatMap(dz => [-1, 0, 1].map(dx => ({ dx, dz, far: Math.hypot(dx, dz) }))).filter(n => n.far)

function nearestFree([x, z]: Spot) {
  let best = -1, least = Infinity
  map().forEach((cost, cell) => {
    if (!cost) return
    const [a, b] = spotOf(cell), d = Math.hypot(a - x, b - z)
    if (d < least) [best, least] = [cell, d]
  })
  return best
}

/** The cheapest way between two places, found with A*. It ends at the place asked for, or as near as a visitor can stand. */
export function route(from: Spot, to: Spot): Spot[] {
  const cost = map(), start = nearestFree(from), end = nearestFree(to), [endX, endZ] = spotOf(end)
  const spent = new Float32Array(SIDE * SIDE).fill(Infinity), came = new Int32Array(SIDE * SIDE).fill(-1)
  const guess = (cell: number) => Math.hypot(spotOf(cell)[0] - endX, spotOf(cell)[1] - endZ)
  const open = new Heap()
  spent[start] = 0
  open.push(start, guess(start))
  for (let cell = open.pop(); cell !== undefined && cell !== end; cell = open.pop()) {
    const column = cell % SIDE
    for (const { dx, dz, far } of NEXT) {
      const next = cell + dz * SIDE + dx
      if (column + dx < 0 || column + dx >= SIDE || !cost[next]) continue
      if (dx && dz && !(cost[cell + dx] && cost[cell + dz * SIDE])) continue // no squeezing past a corner
      const total = spent[cell]! + ((cost[cell]! + cost[next]!) / 2) * far * CELL
      if (total >= spent[next]!) continue
      spent[next] = total
      came[next] = cell
      open.push(next, total + guess(next))
    }
  }
  const points = [step(spotOf(end), ...to)]
  if (spent[end] !== Infinity) for (let cell = came[end]!; cell !== -1 && cell !== start; cell = came[cell]!) points.push(spotOf(cell))
  return points.reverse()
}

/** Gives back the cell with the lowest number first. */
class Heap {
  private readonly items: [cell: number, by: number][] = []
  push(cell: number, by: number) {
    const { items } = this
    let i = items.push([cell, by]) - 1
    for (let up = (i - 1) >> 1; i > 0 && items[up]![1] > by; i = up, up = (i - 1) >> 1) [items[i], items[up]] = [items[up]!, items[i]!]
  }
  pop() {
    const { items } = this, first = items[0], last = items.pop()
    if (!first || !last || !items.length) return first?.[0]
    items[0] = last
    for (let i = 0; ; ) {
      const left = i * 2 + 1, right = left + 1
      let least = i
      if (left < items.length && items[left]![1] < items[least]![1]) least = left
      if (right < items.length && items[right]![1] < items[least]![1]) least = right
      if (least === i) return first[0]
      ;[items[i], items[least]] = [items[least]!, items[i]!]
      i = least
    }
  }
}
