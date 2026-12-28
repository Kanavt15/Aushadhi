import { DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial } from 'three'
import { smooth } from '../core/math'
import type { Rng } from '../core/rng'
import { NO_REFLECTION, type Stage } from '../core/stage'
import { ground, pathDistance, pathX } from './ground'

const BLADES = 72_000

/** A spot kept free of tall grass, and its radius. */
export interface Clearing {
  at: readonly [x: number, z: number]
  radius: number
  /** No grass at all, as in a dug bed. */
  bare: boolean
}

/** One blade of grass, drawn tens of thousands of times and bent by the wind on the GPU. */
export function buildGrass(stage: Stage, rng: Rng, clearings: readonly Clearing[]) {
  const segments = 4, positions: number[] = [], index: number[] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, half = 0.5 * (1 - t * t)
    positions.push(-half, t, 0, half, t, 0)
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const g = new InstancedBufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(index)

  const root = new Float32Array(BLADES * 3)
  const traits = new Float32Array(BLADES * 4) // facing, height, lean, colour
  for (let i = 0; i < BLADES; i++) {
    let x: number, z: number, d: number
    do {
      d = 9.1 + Math.pow(rng(), 1.45) * 33 // denser near the pond, where the camera is
      const a = rng() * 6.2832
      x = Math.cos(a) * d
      z = Math.sin(a) * d
    } while ((Math.abs(x - pathX(z)) < 1.15 && z > 0) || pathDistance(x, z) < rng.in(-0.12, 0.1) || clearings.some(c => c.bare && Math.hypot(x - c.at[0], z - c.at[1]) < c.radius * 1.3))
    root.set([x, ground(x, z) - 0.03, z], i * 3)
    const patch = 0.5 + 0.5 * Math.sin(x * 0.5 + Math.sin(z * 0.4) * 2)
    // 0 inside a planted spot, 1 well outside it
    const open = Math.min(...clearings.map(c => smooth(c.radius * 0.9, c.radius * 1.5 + 0.8, Math.hypot(x - c.at[0], z - c.at[1]))))
    traits.set([
      rng() * 6.2832,
      (0.26 + 0.34 * rng() + patch * 0.22) *
        (0.55 + 0.45 * smooth(9, 11.5, d)) * // shorter at the water's edge
        (1 + d * 0.012) *
        (0.14 + 0.86 * open), // short around plants
      rng.in(0.1, 0.7),
      rng() * 0.6 + patch * 0.4,
    ], i * 4)
  }
  g.setAttribute('aP', new InstancedBufferAttribute(root, 3))
  g.setAttribute('aD', new InstancedBufferAttribute(traits, 4))
  g.instanceCount = BLADES

  const material = stage.grow(new MeshLambertMaterial({ side: DoubleSide }), {
    vertexHead: 'uniform vec3 uOpen;attribute vec3 aP;attribute vec4 aD;varying vec3 vG;',
    vertexNormal: 'transformedNormal=normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)+uSun*.7),0.)).xyz);',
    vertex: /* glsl */ `
      float t=position.y,far=length(aP-cameraPosition);
      vec2 dir=vec2(cos(aD.x),sin(aD.x));
      float gust=vn(aP.xz*.16-vec2(uTime*.55,uTime*.3)),flut=sin(uTime*2.4+aD.x*9.+aP.x)*.09;
      vec2 bend=dir*aD.z*.55+vec2(.8,.35)*(gust*1.05-.25+flut)*uWind;
      vec3 q=vec3(dir.y,0.,-dir.x)*position.x*(.02+far*.0011);
      q.xz+=bend*t*t*aD.y; q.y+=t*aD.y*(1.-.28*dot(bend,bend)*t);
      if(uOpen.z>0.)q*=smoothstep(uOpen.z,uOpen.z+.35,length(aP.xz-uOpen.xy)); // none over the open ground
      transformed=aP+q; vG=vec3(t,aD.w,gust);`,
    fragmentHead: 'varying vec3 vG;',
    fragmentNormal: 'normal=normalize(vNormal);',
    thin: 2.4,
    color: /* glsl */ `
      diffuseColor.rgb=mix(vec3(.018,.045,.01),mix(vec3(.085,.21,.035),vec3(.26,.31,.07),vG.y*vG.y),vG.x*.85+.1);
      diffuseColor.rgb*=.8+.45*vG.z*vG.x;`,
  })
  const grass = new Mesh(g, material)
  grass.frustumCulled = false
  grass.receiveShadow = true
  grass.layers.set(NO_REFLECTION)
  stage.scene.add(grass)
  return { setDensity: (share: number) => void (g.instanceCount = BLADES * share) }
}
