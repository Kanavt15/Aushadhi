import {
  BoxGeometry, ConeGeometry, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry, MeshLambertMaterial,
  Quaternion, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2, type Material,
} from 'three'
import { color, place, UP, vec } from '../core/math'
import type { Rng } from '../core/rng'
import type { Instance, Stage } from '../core/stage'
import { ground, pathX } from './ground'

/** The raised tulsi altar on its island, its garlands, and the stones that lead to it. */
export function buildAltar(stage: Stage, rng: Rng) {
  const stone = (tint: string) => stage.grow(new MeshLambertMaterial({ color: tint }), {
    // Grain and fine speckle, moss low down, dark at the waterline.
    color: /* glsl */ `
      float sn=fbm(vWP.xz*2.3+vWP.y*3.1),fine=vn(vWP.xy*38.+vWP.z*31.);
      diffuseColor.rgb*=.66+.5*sn+.14*fine;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.06),smoothstep(.5,.72,fbm(vWP.xz*1.4+9.))*smoothstep(.75,.0,vWP.y)*.7);
      diffuseColor.rgb*=mix(.5,1.,smoothstep(-.04,.1,vWP.y));`,
  })
  const pale = stone('#c9b08c'), terracotta = stone('#b5623a'), dark = stone('#8b7a63')

  const step = (top: number, bottom: number, height: number, y: number, m: Material) =>
    stage.mesh(new CylinderGeometry(top, bottom, height, 8, 1).rotateY(Math.PI / 8), m, 0, y, 0)
  step(3.3, 3.4, 1.4, -0.52, dark)
  step(2.55, 2.62, 0.24, 0.3, pale)
  step(1.85, 1.92, 0.24, 0.54, pale)

  const block = (width: number, height: number, y: number, m: Material) =>
    stage.mesh(new BoxGeometry(width, height, width), m, 0, y, 0)
  block(1.34, 0.16, 0.74, pale)
  block(1.02, 0.98, 1.3, terracotta)
  block(1.22, 0.12, 1.84, pale)
  block(1.36, 0.1, 1.95, pale)
  block(1.1, 0.2, 2.08, terracotta)

  // An arched niche on each side, lit from inside
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, arch = new Shape()
    arch.moveTo(-0.24, 0)
    arch.lineTo(0.24, 0)
    arch.lineTo(0.24, 0.4)
    arch.quadraticCurveTo(0.22, 0.62, 0, 0.74)
    arch.quadraticCurveTo(-0.22, 0.62, -0.24, 0.4)
    const outline = new Shape(arch.getPoints().map(p => p.clone().multiplyScalar(1.22).add(new Vector2(0, -0.03))))
    const frame = stage.mesh(new ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false }), pale, Math.sin(a) * 0.5, 0.94, Math.cos(a) * 0.5)
    frame.rotation.y = a
    const glow = stage.mesh(new ShapeGeometry(arch), nicheGlow(stage), Math.sin(a) * 0.556, 0.94, Math.cos(a) * 0.556, false)
    glow.rotation.y = a
  }

  // Corner finials
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4, x = Math.sin(a) * 0.88, z = Math.cos(a) * 0.88
    stage.mesh(new ConeGeometry(0.1, 0.28, 10), pale, x, 2.12, z)
    stage.mesh(new SphereGeometry(0.09, 12, 8), pale, x, 2.03, z)
  }
  // Soil under the tulsi
  stage.mesh(new CylinderGeometry(0.44, 0.44, 0.06, 24), stage.grow(new MeshLambertMaterial({ color: '#2a1a10' })), 0, 2.18, 0)

  // Marigold garlands
  const flowers: Instance[] = []
  for (let k = 0; k < 4; k++)
    for (let i = 0; i <= 26; i++) {
      const t = (i / 26) * 2 - 1
      const p = vec(t * 0.68, 1.86 - 0.3 * (1 - t * t), 0.7).applyAxisAngle(UP, (k * Math.PI) / 2)
      const rotation = new Quaternion().setFromEuler(new Euler(rng() * 6, rng() * 6, 0))
      flowers.push({ matrix: place(p, rotation, rng.in(0.85, 1.15)), color: color(i % 5 > 2 ? '#ffc21a' : '#ff7a0f') })
    }
  stage.instances(new IcosahedronGeometry(0.05, 1),
    stage.grow(new MeshLambertMaterial({ emissive: '#5a2000', emissiveIntensity: 0.35 })), flowers, { cast: true })

  // Slabs across the water from the south bank, then a path through the grass
  for (let i = 0; i < 5; i++) {
    const slab = stage.mesh(new CylinderGeometry(0.62, 0.66, 0.5, 9), pale, Math.sin(i * 2.1) * 0.13, -0.12, 4.15 + i * 1.12)
    slab.scale.set(1.1, 1, 0.78)
    slab.rotation.y = i
  }
  for (let i = 0; i < 15; i++) {
    const z = 9.9 + i * 1.12, x = pathX(z)
    const slab = stage.mesh(new CylinderGeometry(0.6, 0.62, 0.1, 8), dark, x, ground(x, z) + 0.02, z, false)
    slab.scale.set(rng.in(1, 1.3), 1, rng.in(0.72, 0.84))
    slab.rotation.y = i * 1.7
  }
}

const nicheGlow = (stage: Stage) => new ShaderMaterial({
  uniforms: stage.uniforms,
  vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: /* glsl */ `
    varying vec2 p;uniform float uTime,uNight;
    void main(){
      float d=length((p-vec2(0.,.13))*vec2(1.3,1.));
      float flicker=.88+.12*sin(uTime*9.)*sin(uTime*5.3);
      gl_FragColor=vec4(vec3(.03,.012,.006)+vec3(1.,.42,.1)*exp(-d*6.)*flicker*(1.1+uNight*2.2),1.);
    }`,
})
