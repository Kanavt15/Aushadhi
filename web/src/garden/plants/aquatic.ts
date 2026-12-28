import { CylinderGeometry, DoubleSide, Euler, MeshLambertMaterial, Quaternion, SphereGeometry } from 'three'
import type { AquaticModel } from '../../plants/schema'
import { blade, geometry } from '../core/geometry'
import { color, place, spin, vec } from '../core/math'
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

/** Picks spots for leaves in drifts, clear of each other and of the stepping stones. */
function scatterPads(rng: Rng, { count, distance, size }: AquaticModel['pads']) {
  const spots: [x: number, z: number, size: number][] = []
  for (let tries = 0; spots.length < count && tries < 4000; tries++) {
    const a = rng() * 6.28, d = rng.in(...distance), s = rng.in(...size), x = Math.cos(a) * d, z = Math.sin(a) * d
    const openWater = Math.sin(a * 2.5 + 1) < -0.15, onPath = Math.abs(x) < 1.3 && z > 0
    if (openWater || onPath || spots.some(([ox, oz, os]) => Math.hypot(ox - x, oz - z) < (os + s) * 0.9)) continue
    spots.push([x, z, s])
  }
  return spots
}

export function buildAquatic(plot: Plot, model: AquaticModel) {
  const { rng, origin } = plot, { petal } = model, shape = padShape(), pads: Instance[] = []
  // The first flower is the large one the camera flies to.
  const flowers: [x: number, z: number, scale: number][] = [[origin.x, origin.z, 1.5]]
  scatterPads(rng, model.pads).forEach(([x, z, s], i) => {
    pads.push({
      matrix: place(vec(x, 0.03 + rng() * 0.015, z), spin(rng() * 6), s),
      color: color(model.pads.color).offsetHSL(rng.in(-0.03, 0.03), rng.in(-0.1, 0.05), rng.in(-0.07, 0.05)),
    })
    if (i % 6 === 0) flowers.push([x + s * 0.5, z, rng.in(0.8, 1.15)])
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
  }), pads, 1, false)

  const petals: Instance[] = [], pods: Instance[] = [], stamens: Instance[] = []
  // Three rings of petals: how many, how far open, size and colour
  const rings = [[8, 1.5, 1, petal.outer], [8, 1.12, 0.96, petal.middle], [7, 0.72, 0.8, petal.inner]] as const
  for (const [x, z, s] of flowers) {
    pods.push({ matrix: place(vec(x, 0.34 * s, z), new Quaternion(), s) })
    for (const [count, open, size, tint] of rings)
      for (let i = 0; i < count; i++) {
        const rotation = spin((i / count) * 6.2832 + open * 2).multiply(new Quaternion().setFromEuler(new Euler(open, 0, 0)))
        petals.push({ matrix: place(vec(x, 0.2 * s, z), rotation, s * size), color: color(tint) })
      }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, lean = new Quaternion().setFromAxisAngle(vec(Math.sin(a), 0, -Math.cos(a)), -0.4)
      stamens.push({ matrix: place(vec(x + Math.cos(a) * 0.085 * s, 0.35 * s, z + Math.sin(a) * 0.085 * s), lean, s) })
    }
  }
  const petalShape = blade(0.42, 0.22, {
    droop: -0.75, fold: -0.25, rows: 7, cols: 4,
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
  }), petals, 1)
  plot.scatter(new CylinderGeometry(0.075, 0.04, 0.1, 14), plot.skin('flower', new MeshLambertMaterial({ color: '#c9b23a' })), pods, 1, false)
  plot.scatter(new CylinderGeometry(0.004, 0.004, 0.11, 4),
    plot.skin('flower', new MeshLambertMaterial({ color: '#ffc21a', emissive: '#7a4a00', emissiveIntensity: 0.5 })), stamens, 0, false)

  // Seed pods: a flat-topped cone on a stalk, with seeds set in the top
  const heads: Instance[] = [], seeds: Instance[] = [], stalks: Instance[] = []
  for (const [dx, dz] of model.pods) {
    const x = origin.x + dx, z = origin.z + dz, top = rng.in(0.42, 0.6)
    heads.push({ matrix: place(vec(x, top, z), new Quaternion(), 1) })
    stalks.push({ matrix: place(vec(x, 0, z), new Quaternion(), top) })
    for (let i = 0; i < 15; i++) {
      const r = 0.092 * Math.sqrt(i / 15), a = i * 2.4
      seeds.push({ matrix: place(vec(x + Math.cos(a) * r, top + 0.078, z + Math.sin(a) * r), new Quaternion(), 1) })
    }
  }
  plot.scatter(new CylinderGeometry(0.115, 0.028, 0.15, 18), plot.skin('fruit', new MeshLambertMaterial({ color: '#8fa350' })), heads, 1)
  plot.scatter(new SphereGeometry(0.014, 7, 5), plot.skin('fruit', new MeshLambertMaterial({ color: '#4d5a2a' })), seeds, 0, false)
  plot.scatter(new CylinderGeometry(0.01, 0.012, 1, 6).translate(0, 0.5, 0), plot.skin('stem', new MeshLambertMaterial({ color: '#6f8a45' })), stalks, 1, false)
}
