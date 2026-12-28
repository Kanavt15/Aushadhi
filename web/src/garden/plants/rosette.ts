import { ConeGeometry, DoubleSide, MeshLambertMaterial, MeshPhongMaterial, Quaternion, Vector3 } from 'three'
import type { RosetteModel } from '../../plants/schema'
import { geometry } from '../core/geometry'
import { color, place, spinTilt, vec } from '../core/math'
import { random } from '../core/rng'
import type { Instance, Stage } from '../core/stage'
import { ground } from '../world/ground'

const LENGTH = 0.85
const halfWidth = (t: number) => 0.085 * Math.pow(1 - t, 0.7)

/** A thick leaf: a closed ring at each step along its length, flatter on top and curving back. */
function fleshyLeaf() {
  const P: number[] = [], I: number[] = [], uv: number[] = [], rows = 12, sides = 10
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, w = halfWidth(t) + 0.001, thick = 0.036 * (1 - t) + 0.001, curve = 0.5 * t * t * 0.34
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * 6.2832, x = Math.cos(a) * w, s = Math.sin(a)
      P.push(x, t * LENGTH, -curve + (s > 0 ? s * thick * 0.25 : s * thick) + x * x * 3.2)
      uv.push(k / sides, t)
    }
  }
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * (sides + 1) + k
      I.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2)
    }
  return geometry(P, I, null, uv)
}

export function buildRosette(stage: Stage, model: RosetteModel) {
  const rng = random(model.seed), shape = fleshyLeaf(), leaves: Instance[] = [], teeth: Instance[] = [], { leaf } = model
  for (const { offset: [dx, dz], scale } of model.rosettes) {
    const x = model.at[0] + dx, z = model.at[1] + dz, y = ground(x, z)
    for (let i = 0; i < leaf.perRosette; i++) {
      // Older leaves lie flatter; the newest stand up in the middle.
      const matrix = place(vec(x, y + 0.06, z), spinTilt(i * 2.399, 1.2 - i * 0.052), scale * (0.72 + 0.28 * Math.sin((i / 20) * 3)))
      leaves.push({ matrix, color: color(leaf.color).offsetHSL(rng.in(-0.02, 0.02), 0, rng.in(-0.05, 0.04)) })
      for (let j = 1; j < 11; j++)
        for (const side of [-1, 1]) {
          const t = j / 12, w = halfWidth(t)
          const outward = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -side * 1.2)
          teeth.push({ matrix: matrix.clone().multiply(place(vec(side * w, t * LENGTH, -0.17 * t * t + w * w * 3.2), outward, 1)) })
        }
    }
  }
  const skin = stage.grow(new MeshPhongMaterial({ side: DoubleSide, shininess: 38, specular: '#445548' }), {
    vertexHead: 'varying vec2 vL;',
    fragmentHead: 'varying vec2 vL;',
    vertex: 'vL=uv;',
    // Pale flecks scattered over a leaf that darkens toward its base
    color: /* glsl */ `
      vec2 ac=vL*vec2(22.,34.);
      float af=step(.8,h21(floor(ac)))*smoothstep(.5,.2,length(fract(ac)-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.6*vL.y),vec3(.72,.85,.66),af*.5);`,
  })
  stage.instances(shape, skin, leaves, { cast: true })
  stage.instances(new ConeGeometry(0.006, 0.026, 4), stage.grow(new MeshLambertMaterial({ color: leaf.toothColor })), teeth)
}
