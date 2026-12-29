import { BoxGeometry, CylinderGeometry, MeshLambertMaterial, type Vector3 } from 'three'
import { vec } from '../core/math'
import type { Rng } from '../core/rng'
import type { Stage } from '../core/stage'
import { ground } from './ground'

const AT = { x: 0, z: -12.3 }, WIDTH = 6, DEPTH = 2.4, HEIGHT = 2.7
export const POSTS = [-1, 0, 1].flatMap(i => [-1, 1].map(j => [AT.x + (i * WIDTH) / 2, AT.z + (j * DEPTH) / 2] as const))
const base = () => Math.max(...POSTS.map(([x, z]) => ground(x, z)))

/** The climbers' pergola behind the altar: six posts, two beams and open slats. */
export function buildPergola(stage: Stage) {
  const wood = stage.grow(new MeshLambertMaterial({ color: '#8a6844' }), {
    color: 'diffuseColor.rgb*=.6+.6*vn(vec2(vWP.x*3.+vWP.z*3.,vWP.y*3.)*vec2(9.,1.3));',
  })
  const top = base() + HEIGHT
  for (const [x, z] of POSTS) stage.mesh(new CylinderGeometry(0.075, 0.095, HEIGHT + 0.4, 9), wood, x, top - (HEIGHT + 0.4) / 2, z)
  for (const j of [-1, 1]) stage.mesh(new BoxGeometry(WIDTH + 0.7, 0.14, 0.11), wood, AT.x, top + 0.05, AT.z + (j * DEPTH) / 2)
  for (let i = 0; i <= 10; i++) stage.mesh(new BoxGeometry(0.07, 0.09, DEPTH + 0.8), wood, AT.x + (i / 10 - 0.5) * (WIDTH + 0.3), top + 0.16, AT.z)
}

/** Paths for vines on one side: around a post to the top, then wandering across the slats. */
export function climbingPaths(rng: Rng, side: 'left' | 'right', count: number): Vector3[][] {
  const sign = side === 'left' ? -1 : 1, bottom = base(), top = bottom + HEIGHT + 0.24
  const posts = POSTS.filter(([x]) => Math.sign(x - AT.x) === sign)
  return Array.from({ length: count }, (_, k) => {
    const [px, pz] = posts[k % posts.length]!, points: Vector3[] = [], turns = rng.in(2.2, 3.4), a0 = rng() * 6.28
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, a = a0 + t * turns * 6.283, r = 0.13 + rng.in(0, 0.05)
      points.push(vec(px + Math.cos(a) * r, bottom + t * (top - bottom), pz + Math.sin(a) * r))
    }
    let x = px, z = pz, heading = rng.in(-1, 1)
    for (let i = 0; i < 24; i++) {
      heading += rng.in(-0.6, 0.6)
      x -= sign * 0.11 * Math.abs(Math.cos(heading))
      z += Math.sin(heading) * 0.13
      z = Math.min(AT.z + DEPTH / 2 + 0.3, Math.max(AT.z - DEPTH / 2 - 0.3, z))
      points.push(vec(x, top + rng.in(-0.02, 0.1), z))
    }
    return points
  })
}
