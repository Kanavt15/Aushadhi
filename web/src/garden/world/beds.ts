import { BoxGeometry, MeshLambertMaterial } from 'three'
import { PLANTS } from '../../plants'
import type { Stage } from '../core/stage'
import { ground } from './ground'

/** Low brick edging and dark soil around the kitchen plants. */
export function buildBeds(stage: Stage) {
  const brick = stage.grow(new MeshLambertMaterial({ color: '#a4623f' }), {
    color: `vec2 b=vec2((abs(vWP.x)+abs(vWP.z))*5.,vWP.y*13.);b.x+=step(1.,mod(b.y,2.))*.5;
      vec2 m=abs(fract(b)-.5);diffuseColor.rgb*=(.7+.5*h21(floor(b)))*mix(1.,.62,step(.44,max(m.x,m.y)));`,
  })
  const soil = stage.grow(new MeshLambertMaterial({ color: '#3d2a1c' }), { color: 'diffuseColor.rgb*=.7+.6*vn(vWP.xz*19.);' })
  for (const plant of PLANTS) {
    if (plant.area !== 'kitchen' || 'base' in plant) continue
    const [x, z] = plant.at, half = plant.footprint * 0.86, turn = Math.atan2(x, z), reach = half * 1.45
    // The ground slopes, so the bed is level with its highest corner.
    const y = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map(k => ground(x + Math.cos(k * 0.785) * reach, z + Math.sin(k * 0.785) * reach))) + 0.02
    const add = (w: number, h: number, d: number, dx: number, dz: number, m: MeshLambertMaterial) => {
      const o = stage.mesh(new BoxGeometry(w, h + 0.5, d), m, x + Math.cos(turn) * dx + Math.sin(turn) * dz, y + h / 2 - 0.35, z - Math.sin(turn) * dx + Math.cos(turn) * dz)
      o.rotation.y = turn
    }
    add(half * 2, 0.13, half * 2, 0, 0, soil)
    for (const s of [-1, 1]) {
      add(half * 2 + 0.2, 0.24, 0.1, 0, s * (half + 0.05), brick)
      add(0.1, 0.24, half * 2, s * (half + 0.05), 0, brick)
    }
  }
}
