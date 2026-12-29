import { CylinderGeometry, DoubleSide, MeshLambertMaterial, Quaternion, SphereGeometry, type BufferGeometry, type Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { AquaticModel, Spot } from '../../plants/schema'
import { blade, geometry, tube } from '../core/geometry'
import { color, place, spin, spinTilt, vec } from '../core/math'
import type { Rng } from '../core/rng'
import type { Instance } from '../core/stage'
import type { Plot } from './plot'

/** A round leaf with a narrow notch and a raised wavy rim. */
function padShape() {
  const steps = 44, P = [0, 0, 0], I: number[] = [], uv = [0.5, 0.5]
  for (let i = 0; i <= steps; i++) {
    const a = 0.14 + (i / steps) * (6.2832 - 0.28)
    for (const [d, y] of [[0.6, 0.015], [1, 0.05 + 0.03 * Math.sin(a * 5)]] as const) {
      P.push(Math.cos(a) * d, y, Math.sin(a) * d)
      uv.push(d, a)
    }
  }
  for (let i = 0; i < steps; i++) {
    const a = 1 + i * 2
    I.push(0, a + 2, a, a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  return geometry(P, I, null, uv)
}

/** Picks spots for leaves in drifts, clear of each other, of the stepping stones and of the `stalks` that rise from the water. */
function scatterPads(rng: Rng, { count, distance, size }: AquaticModel['pads'], stalks: readonly Spot[]) {
  const spots: [x: number, z: number, size: number][] = []
  for (let tries = 0; spots.length < count && tries < 4000; tries++) {
    const a = rng() * 6.28, d = rng.in(...distance), s = rng.in(...size), x = Math.cos(a) * d, z = Math.sin(a) * d
    const openWater = Math.sin(a * 2.5 + 1) < -0.15, onPath = Math.abs(x) < 1.3 && z > 0
    if (openWater || onPath || spots.some(([ox, oz, os]) => Math.hypot(ox - x, oz - z) < (os + s) * 0.9)) continue
    if (stalks.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < s + 0.05)) continue
    spots.push([x, z, s])
  }
  return spots
}

/** Besides the large one that the camera flies to. */
const MOST_FLOWERS = 16

/** One flower on its stalk. `base` is where the stalk ends and the petals begin. */
interface Flower {
  base: Vector3
  scale: number
}

export function buildAquatic(plot: Plot, model: AquaticModel) {
  const { rng, origin } = plot, { petal } = model, shape = padShape(), pads: Instance[] = [], stalks: BufferGeometry[] = []
  /** A stalk that rises from under the water and leans a little on its way up. Returns its upper end. */
  const stalk = (x: number, z: number, height: number, radius: number, lean: number) => {
    const a = rng() * 6.28, points = [-0.12, 0, 0.35, 0.7, 1].map(t => vec(x + Math.cos(a) * lean * t * t, origin.y + t * height, z + Math.sin(a) * lean * t * t))
    stalks.push(tube(points, points.map((_, i) => radius * (1.25 - i * 0.08)), 7))
    return points.at(-1)!
  }
  // The first flower is the large one the camera flies to.
  const flowers: Flower[] = [{ base: stalk(origin.x, origin.z, 0.5, 0.02, 0.05), scale: 1.2 }]
  const podSpots = model.pods.map(([dx, dz]): Spot => [origin.x + dx, origin.z + dz])
  const spots = scatterPads(rng, model.pads, [[origin.x, origin.z], ...podSpots])
  spots.forEach(([x, z, s], i) => {
    const y = 0.03 + rng() * 0.015, turn = rng() * 6
    pads.push({
      matrix: place(vec(x, y, z), spin(turn), s),
      color: color(model.pads.color).offsetHSL(rng.in(-0.03, 0.03), rng.in(-0.1, 0.05), rng.in(-0.07, 0.05)),
    })
    // Some leaves have a flower. Its stalk comes up through the notch of the leaf, where no other leaf covers the water.
    if (i % 2 || flowers.length > MOST_FLOWERS) return
    const fx = x + Math.cos(turn) * s * 0.8, fz = z - Math.sin(turn) * s * 0.8
    const covered = spots.some(([ox, oz, os], k) => k !== i && Math.hypot(ox - fx, oz - fz) < os)
    const crowded = flowers.some(({ base }) => Math.hypot(base.x - fx, base.z - fz) < 1)
    if (!covered && !crowded) flowers.push({ base: stalk(fx, fz, rng.in(0.24, 0.42), 0.014, 0.05), scale: rng.in(0.8, 1.05) })
  })
  plot.scatter(shape, plot.skin('leaf', new MeshLambertMaterial({ side: DoubleSide }), {
    vertexHead: 'varying vec2 vPd;',
    fragmentHead: 'varying vec2 vPd;',
    vertex: 'vPd=position.xz;transformed.y+=sin(uTime*.9+instanceMatrix[3].x*2.)*.02;',
    fragmentNormal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);',
    // Pale veins from the centre and a brown rim
    color: /* glsl */ `
      float pr=length(vPd),pa=atan(vPd.y,vPd.x);
      diffuseColor.rgb*=.72+.4*pr;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.55,.2),(1.-smoothstep(.0,.1,abs(sin(pa*8.))*pr))*.45);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.12,.06),smoothstep(.93,1.,pr)*.6);`,
  }), pads, false)

  const petals: Instance[] = [], pods: Instance[] = [], stamens: Instance[] = []
  // Three rings of petals: how many, how far open, size and colour. Each ring fills the gaps of the one outside it.
  const rings = [[8, 1.62, 1, petal.outer], [8, 1.3, 0.94, petal.middle], [7, 1, 0.78, petal.inner]] as const
  for (const { base, scale: s } of flowers) {
    const { x, y, z } = base
    pods.push({ matrix: place(vec(x, y + 0.095 * s, z), new Quaternion(), s) })
    rings.forEach(([count, open, size, tint], ring) => {
      for (let i = 0; i < count; i++)
        petals.push({ matrix: place(base, spinTilt(((i + ring / 2) / count) * 6.2832, open), s * size), color: color(tint) })
    })
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, lean = new Quaternion().setFromAxisAngle(vec(Math.sin(a), 0, -Math.cos(a)), -0.4)
      stamens.push({ matrix: place(vec(x + Math.cos(a) * 0.085 * s, y + 0.15 * s, z + Math.sin(a) * 0.085 * s), lean, s) })
    }
  }
  const petalShape = blade(0.42, 0.22, {
    droop: -0.7, fold: -0.25, rows: 7, cols: 4,
    profile: t => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.8),
  })
  plot.scatter(petalShape, plot.skin('flower', new MeshLambertMaterial({ side: DoubleSide, emissive: '#5a1530', emissiveIntensity: 0.25 }), {
    thin: 1.6,
    vertexHead: 'varying float vT;',
    fragmentHead: 'varying float vT;',
    vertex: 'vT=uv.y;',
    // Cream at the base, deep pink at the tip
    color: /* glsl */ `
      diffuseColor.rgb=mix(vec3(1.,.9,.82),diffuseColor.rgb,smoothstep(.05,.75,vT));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.12,.36),smoothstep(.75,1.,vT)*.55);`,
  }), petals)
  // The heart of the flower sits on the end of the stalk, so it is long enough to reach down between the petals.
  plot.scatter(new CylinderGeometry(0.075, 0.022, 0.19, 14), plot.skin('flower', new MeshLambertMaterial({ color: '#c9b23a' })), pods, false)
  plot.scatter(new CylinderGeometry(0.004, 0.004, 0.11, 4),
    plot.skin('flower', new MeshLambertMaterial({ color: '#ffc21a', emissive: '#7a4a00', emissiveIntensity: 0.5 })), stamens, false)

  // Seed pods: a flat-topped cone on a stalk, with seeds set in the top
  const heads: Instance[] = [], seeds: Instance[] = []
  for (const [px, pz] of podSpots) {
    const { x, y, z } = stalk(px, pz, rng.in(0.36, 0.52), 0.011, 0.04)
    heads.push({ matrix: place(vec(x, y + 0.07, z), new Quaternion(), 1) })
    for (let i = 0; i < 15; i++) {
      const r = 0.092 * Math.sqrt(i / 15), a = i * 2.4
      seeds.push({ matrix: place(vec(x + Math.cos(a) * r, y + 0.148, z + Math.sin(a) * r), new Quaternion(), 1) })
    }
  }
  plot.scatter(new CylinderGeometry(0.115, 0.018, 0.15, 18), plot.skin('fruit', new MeshLambertMaterial({ color: '#8fa350' })), heads)
  plot.scatter(new SphereGeometry(0.014, 7, 5), plot.skin('fruit', new MeshLambertMaterial({ color: '#4d5a2a' })), seeds, false)
  plot.solid(mergeGeometries(stalks), plot.skin('stem', new MeshLambertMaterial({ color: '#6f8a45' })))
}
