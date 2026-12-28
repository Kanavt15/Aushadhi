import { CylinderGeometry, MeshLambertMaterial, SphereGeometry, type BufferGeometry, type Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RootSpec } from '../../plants/schema'
import { tube } from '../core/geometry'
import { vec } from '../core/math'
import type { Rng } from '../core/rng'
import type { Plot } from './plot'

/** A root that wanders downward and gets thinner. */
function wander(rng: Rng, from: Vector3, direction: Vector3, length: number, thickness: number, bend: number, profile = (t: number) => 1 - t * 0.9) {
  let p = from
  const steps = 9, points = [p.clone()], radii = [thickness * profile(0)]
  for (let i = 1; i <= steps; i++) {
    direction.add(vec(rng.in(-bend, bend), -0.06, rng.in(-bend, bend))).normalize()
    p = p.clone().addScaledVector(direction, length / steps)
    points.push(p)
    radii.push(Math.max(0.002, thickness * profile(i / steps)))
  }
  return { shape: tube(points, radii, 7), points }
}

const fine = (rng: Rng, from: Vector3, length: number) =>
  wander(rng, from, vec(rng.in(-1, 1), rng.in(-1, -0.1), rng.in(-1, 1)).normalize(), length, 0.005, 0.35).shape

/** Builds what is under the ground. It stays hidden until the ground opens. */
export function buildRoots(plot: Plot, spec: RootSpec, starts: readonly Vector3[]) {
  const { rng, origin } = plot, body: BufferGeometry[] = [], cut: BufferGeometry[] = [], hair: BufferGeometry[] = []
  for (const start of starts) {
    const top = start.clone().setY(origin.y - 0.05)
    if (spec.kind === 'rhizome') {
      // A chain of swollen joints with fingers; two fingers are cut to show the colour inside
      const finger = (from: Vector3, a: number, length: number, thick: number, level: number) => {
        const lumps = Math.max(2, Math.round(length / (thick * 1.1))), dir = vec(Math.cos(a), level ? rng.in(-0.7, 0.1) : -0.12, Math.sin(a)).normalize()
        let p = from
        for (let i = 0; i < lumps; i++) {
          const r = thick * (1 - (i / lumps) * 0.3) * (1 + rng.in(-1, 1) * 0.14 * spec.knobbly)
          body.push(new SphereGeometry(r, 9, 7).scale(1, 0.86, 1).translate(p.x, p.y, p.z))
          p = p.clone().addScaledVector(dir, r * 1.25)
          if (level < 2 && rng() < 0.5 * spec.knobbly) finger(p, a + rng.in(0.7, 1.5) * (rng() < 0.5 ? 1 : -1), length * 0.5, thick * 0.78, level + 1)
          if (rng() < 0.6) hair.push(fine(rng, p, rng.in(0.15, 0.4)))
        }
        if (level === 1) {
          const face = new CylinderGeometry(thick * 0.72, thick * 0.72, 0.012, 14).rotateZ(-Math.PI / 2).rotateY(-Math.atan2(dir.z, dir.x))
          cut.push(face.translate(p.x + dir.x * 0.01, p.y, p.z + dir.z * 0.01))
        }
      }
      for (const side of [0, 1]) finger(top.clone().add(vec(0, -spec.thickness, 0)), rng() * 0.8 + side * Math.PI, spec.length / 2, spec.thickness, 0)
    } else if (spec.kind === 'bundle') {
      for (let i = 0; i < spec.count; i++) {
        const a = i * 2.4, out = 0.25 + 0.75 * Math.sqrt(i / spec.count)
        const tuber = wander(rng, top.clone(), vec(Math.cos(a) * out, -0.8, Math.sin(a) * out).normalize(), spec.length * rng.in(0.7, 1), spec.thickness, 0.09,
          t => 0.16 + Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02)), 0.7) * 0.84)
        body.push(tuber.shape)
        hair.push(fine(rng, tuber.points.at(-1)!, 0.2))
      }
    } else {
      for (let i = 0; i < spec.count; i++) {
        const a = i * 2.4 + rng(), out = i ? spec.spread : spec.spread * 0.3
        const main = wander(rng, top.clone(), vec(Math.cos(a) * out, -1, Math.sin(a) * out).normalize(), spec.length * rng.in(0.75, 1), spec.thickness * (i ? 0.75 : 1), spec.wander)
        body.push(main.shape)
        for (const p of main.points.slice(2)) for (let k = 0; k < 2; k++) hair.push(fine(rng, p, rng.in(0.1, 0.3)))
      }
    }
  }
  const skin = (color: string) => plot.skin('root', new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.3 }), {
    color: 'diffuseColor.rgb*=.72+.45*vn(vWP.xy*46.+vWP.z*39.);',
  })
  // Smooth shapes share one vertex layout; sphere and cylinder parts merge separately.
  plot.bury(mergeGeometries(body), skin(spec.skin))
  if (cut.length && spec.kind === 'rhizome') plot.bury(mergeGeometries(cut), skin(spec.flesh))
  if (hair.length) plot.bury(mergeGeometries(hair), skin('#8a7352'))
}
