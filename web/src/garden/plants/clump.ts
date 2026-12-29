import { DoubleSide, MeshLambertMaterial, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { ClumpModel } from '../../plants/schema'
import { blade, tube } from '../core/geometry'
import { color, place, spinTilt, vec } from '../core/math'
import type { Instance } from '../core/stage'
import { ground } from '../world/ground'
import type { Plot } from './plot'
import { buildRoots } from './roots'

export function buildClump(plot: Plot, model: ClumpModel) {
  const { rng, origin } = plot, leaves: Instance[] = [], bracts: Instance[] = [], scapes: BufferGeometry[] = [], sheaths: BufferGeometry[] = [], { leaf, flower } = model
  for (const [dx, dz] of model.shoots) {
    const x = origin.x + dx, z = origin.z + dz, y = ground(x, z)
    for (let i = 0; i < leaf.perShoot; i++)
      leaves.push({
        matrix: place(vec(x, y + 0.1 + i * 0.012, z), spinTilt(i * 2.4 + dx, 0.12 + i * 0.055), rng.in(0.75, 1.12)),
        color: color(leaf.color).offsetHSL(rng.in(-0.02, 0.02), 0, rng.in(-0.05, 0.06)),
      })
    // The stem that carries the flower cone, from the ground to the top bract
    const tall = 0.42 + flower.bracts * 0.015
    scapes.push(tube([0, 0.5, 1].map(t => vec(x, y - 0.02 + t * tall, z)), [0.02, 0.017, 0.008], 6))
    // The leaves wrap each other at the base, which looks like a short thick stem.
    sheaths.push(tube([0, 0.5, 1].map(t => vec(x, y - 0.02 + t * 0.3, z)), [0.05, 0.042, 0.024], 8))
    for (let i = 0; i < flower.bracts; i++) {
      const a = i * 2.399
      bracts.push({
        matrix: place(vec(x + Math.cos(a) * 0.01, y + 0.42 + i * 0.015, z + Math.sin(a) * 0.01),
          spinTilt(-a + Math.PI / 2, 0.95 - i * 0.025), 1.1 - i * 0.015),
        color: color(i > 17 ? flower.upper : i > 9 ? flower.middle : flower.lower),
      })
    }
  }
  const leafSkin = plot.skin('leaf', new MeshLambertMaterial({ side: DoubleSide }), {
    thin: 2.2,
    vertexHead: 'varying vec2 vL;',
    fragmentHead: 'varying vec2 vL;',
    vertex: 'vL=uv;transformed.z+=sin(uTime*1.3+instanceMatrix[3].x*3.+instanceMatrix[0].x*4.)*.07*position.y*position.y*uWind;',
    // Pleats that run out from a pale midrib, darker toward the base
    color: /* glsl */ `
      float ax=abs(vL.x-.5);
      diffuseColor.rgb*=.8+.24*sin((vL.y*1.-ax*.9)*130.)*smoothstep(.02,.1,ax);
      diffuseColor.rgb=mix(vec3(.62,.68,.3),diffuseColor.rgb,smoothstep(.012,.04,ax));
      diffuseColor.rgb*=.55+.6*vL.y;`,
  })
  plot.scatter(blade(leaf.length, leaf.width, { droop: leaf.droop, fold: 0.22, rows: 14, cols: 6 }), leafSkin, leaves)
  plot.scatter(blade(0.12, 0.075, { droop: 0.9, rows: 4, cols: 2 }),
    plot.skin('flower', new MeshLambertMaterial({ side: DoubleSide }), { thin: 1 }), bracts)
  plot.solid(mergeGeometries(sheaths), plot.skin('leaf', new MeshLambertMaterial({ color: leaf.color })))
  plot.solid(mergeGeometries(scapes), plot.skin('flower', new MeshLambertMaterial({ color: flower.lower })))
  const { root } = plot.plant.model
  if (root) buildRoots(plot, root, model.shoots.slice(0, 3).map(([dx, dz]) => vec(origin.x + dx * 0.55, origin.y, origin.z + dz * 0.55)))
}
