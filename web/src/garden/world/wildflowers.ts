import { DoubleSide, Euler, MeshLambertMaterial, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blade } from '../core/geometry'
import { color, place, vec } from '../core/math'
import type { Rng } from '../core/rng'
import { NO_REFLECTION, type Instance, type Stage } from '../core/stage'
import type { Clearing } from './grass'
import { ground, pathDistance } from './ground'

const COLOURS = ['#ff9a1f', '#ffc93c', '#fff3dc', '#d98be0', '#ff6a3d'].map(color)

export function buildWildflowers(stage: Stage, rng: Rng, clearings: readonly Clearing[]) {
  const list: Instance[] = []
  for (let i = 0; i < 1500; i++) {
    const a = rng() * 6.28, d = 10 + Math.pow(rng(), 1.3) * 20, x = Math.cos(a) * d, z = Math.sin(a) * d
    const kind = Math.floor((Math.sin(x * 0.33) + Math.cos(z * 0.37) + 2) * 1.24) // same colours grow together
    if ((Math.abs(x) < 1.6 && z > 0) || pathDistance(x, z) < 0.15 || clearings.some(c => Math.hypot(x - c.at[0], z - c.at[1]) < c.radius * 1.25 + 0.7)) continue
    const position = vec(x, ground(x, z) + rng.in(0.38, 0.74), z)
    const rotation = new Quaternion().setFromEuler(new Euler(rng.in(-0.5, 0.5), rng() * 6, rng.in(-0.5, 0.5)))
    list.push({ matrix: place(position, rotation, rng.in(0.7, 1.4)), color: COLOURS[Math.min(kind, 4)]! })
  }
  const petals = Array.from({ length: 7 }, (_, k) =>
    blade(0.062, 0.042, { droop: -0.5, rows: 2, cols: 2 }).rotateX(1.25).rotateY(k * 0.8976))
  const material = stage.grow(new MeshLambertMaterial({ side: DoubleSide }), {
    thin: 1.5,
    vertexHead: 'uniform vec3 uOpen;',
    vertex: 'transformed.xz+=vec2(sin(uTime*1.7+instanceMatrix[3].x*2.),cos(uTime*1.3+instanceMatrix[3].z))*.035*uWind;transformed*=step(uOpen.z,distance(instanceMatrix[3].xz,uOpen.xy));',
  })
  stage.instances(mergeGeometries(petals), material, list, { layer: NO_REFLECTION })
}
