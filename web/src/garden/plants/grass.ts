import { DoubleSide, MeshLambertMaterial } from 'three'
import type { GrassModel } from '../../plants/schema'
import { blade } from '../core/geometry'
import { color, place, spinTilt, vec } from '../core/math'
import type { Instance } from '../core/stage'
import type { Plot } from './plot'

/** A dense clump of long blades that rise together and arch over at the tips. */
export function buildGrassClump(plot: Plot, model: GrassModel) {
  const { rng, origin } = plot, list: Instance[] = []
  for (let i = 0; i < model.blades; i++) {
    const a = i * 2.4, r = 0.17 * Math.sqrt(i / model.blades)
    list.push({
      matrix: place(vec(origin.x + Math.cos(a) * r, origin.y - 0.02, origin.z + Math.sin(a) * r), spinTilt(-a + Math.PI / 2, 0.06 + r * 3.2 + rng.in(-0.05, 0.12)), rng.in(...model.length)),
      color: color(model.color).offsetHSL(rng.in(-0.025, 0.02), rng.in(-0.08, 0.05), rng.in(-0.08, 0.07)),
    })
  }
  const shape = blade(1, model.width, { droop: 1.25, fold: 0.3, rows: 10, cols: 2, profile: t => Math.pow(1 - t, 0.45) * (0.55 + t * 0.6) })
  plot.scatter(shape, plot.skin('leaf', new MeshLambertMaterial({ side: DoubleSide }), {
    thin: 2.2,
    vertexHead: 'varying float vT;',
    fragmentHead: 'varying float vT;',
    vertex: 'vT=uv.y;transformed.z+=sin(uTime*1.4+instanceMatrix[3].x*3.+instanceMatrix[0].x*5.)*.05*position.y*position.y*uWind;',
    // Pale, slightly red at the base
    color: 'diffuseColor.rgb*=mix(vec3(1.15,.8,.7),vec3(1.),smoothstep(0.,.22,vT))*(.5+.65*vT);',
  }), list, 0.4)
}
