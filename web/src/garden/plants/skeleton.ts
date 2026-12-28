import type { BufferGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { BranchingModel } from '../../plants/schema'
import { tube } from '../core/geometry'
import { vec } from '../core/math'
import type { Rng } from '../core/rng'

/** A place on a stem where leaves, flowers or thorns can grow. */
export interface Joint {
  at: Vector3
  /** The way the stem is growing. */
  along: Vector3
  /** The last joint of a twig. */
  tip: boolean
  /** Counts up along the stem, to turn each set of leaves from the last. */
  index: number
}

export interface Skeleton {
  wood: BufferGeometry
  joints: Joint[]
}

/** Grows trunks that split into thinner limbs, and remembers where the twigs are. Starts at (0, 0, 0). */
export function branch(rng: Rng, { trunks, branching }: Pick<BranchingModel, 'trunks' | 'branching'>): Skeleton {
  const { levels, children, spread, lift, crook } = branching, wood: BufferGeometry[] = [], joints: Joint[] = []
  const twigLevel = Math.max(1, levels - 2)
  const limb = (from: Vector3, direction: Vector3, length: number, radius: number, depth: number) => {
    let p = from
    const steps = 5, points = [p.clone()], radii = [radius * (depth ? 1 : 1.45)]
    for (let i = 1; i <= steps; i++) {
      direction.add(vec(rng.in(-crook, crook), lift, rng.in(-crook, crook))).normalize()
      p = p.clone().addScaledVector(direction, length / steps)
      points.push(p)
      radii.push(radius * (1 - (0.42 * i) / steps))
      if (depth >= twigLevel) joints.push({ at: p, along: direction.clone(), tip: depth === levels && i === steps, index: i })
    }
    wood.push(tube(points, radii, depth === 0 ? 9 : depth < 3 ? 5 : 4))
    if (depth === levels) return
    const turn = rng() * 6
    for (let k = 0; k < children; k++) {
      const a = turn + (k * 6.283) / children + rng.in(-0.3, 0.3)
      const next = direction.clone().multiplyScalar(0.95).add(vec(Math.cos(a) * spread, rng.in(-0.05, 0.3), Math.sin(a) * spread)).normalize()
      limb(p, next, length * rng.in(0.64, 0.82), radius * 0.56, depth + 1)
    }
  }
  for (let k = 0; k < trunks.count; k++) {
    const a = k * 2.4 + rng() * 0.5, lean = trunks.count > 1 ? trunks.lean : trunks.lean * 0.4, r = trunks.count > 1 ? trunks.radius * 2 : 0
    limb(vec(Math.cos(a) * r, -0.1, Math.sin(a) * r), vec(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize(),
      trunks.height * (levels > 2 ? 0.36 : 0.46) * rng.in(0.9, 1.1), trunks.radius, 0)
  }
  return { wood: mergeGeometries(wood), joints }
}
