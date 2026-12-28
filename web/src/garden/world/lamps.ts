import {
  AdditiveBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Mesh,
  MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector2,
} from 'three'
import { place, vec } from '../core/math'
import { random } from '../core/rng'
import type { Stage } from '../core/stage'

const PROFILE: [number, number][] = [[0, 0], [0.07, 0.005], [0.125, 0.05], [0.135, 0.075], [0.115, 0.07], [0.06, 0.035], [0, 0.03]]

/** Clay oil lamps on the altar steps and floating on the pond. */
export function buildLamps(stage: Stage) {
  const rng = random(4), spots = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 6.283 + 0.196
    return vec(Math.cos(a) * 2.2, 0.42, Math.sin(a) * 2.2)
  })
  for (let tries = 0; spots.length < 40 && tries < 900; tries++) {
    const a = rng() * 6.28, d = rng.in(3.9, 7.9), p = vec(Math.cos(a) * d, 0.02, Math.sin(a) * d)
    const onPath = Math.abs(p.x) < 1.1 && p.z > 0
    if (!onPath && spots.every(o => o.distanceTo(p) > 0.9)) spots.push(p)
  }
  stage.instances(
    new LatheGeometry(PROFILE.map(p => new Vector2(...p)), 18),
    stage.grow(new MeshLambertMaterial({ color: '#b0532a', side: DoubleSide })),
    spots.map(p => ({ matrix: place(p, new Quaternion(), 1) })),
  )

  // Flames are flat squares that always face the camera.
  const g = new InstancedBufferGeometry()
  g.copy(new PlaneGeometry(1, 1) as unknown as InstancedBufferGeometry)
  g.setAttribute('aP', new InstancedBufferAttribute(new Float32Array(spots.flatMap(p => [p.x, p.y + 0.15, p.z])), 3))
  g.instanceCount = spots.length
  const flames = new Mesh(g, new ShaderMaterial({
    uniforms: stage.uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aP;varying vec2 p;varying float s;uniform float uTime;
      void main(){
        p=position.xy*2.;s=aP.x*7.+aP.z*3.;
        vec4 m=viewMatrix*vec4(aP,1.);
        m.xy+=position.xy*vec2(.85,.85);
        gl_Position=projectionMatrix*m;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 p;varying float s;uniform float uTime,uNight;
      void main(){
        float fl=.85+.15*sin(uTime*8.+s)*sin(uTime*5.1+s*2.);
        vec2 q=p;q.x+=sin(uTime*6.+s+p.y*5.)*.012*(p.y+.2);q.y+=.02;
        float w=.012+.075*(1.-smoothstep(-.12,.24*fl,q.y));
        float flame=(1.-smoothstep(w*.25,w,abs(q.x)))*smoothstep(-.17,-.06,q.y)*(1.-smoothstep(.14*fl,.24*fl,q.y));
        float glow=exp(-dot(p,p)*9.)*smoothstep(1.,.5,length(p));
        gl_FragColor=vec4(vec3(1.,.62,.2)*flame*(4.+uNight*3.)+vec3(1.,.38,.08)*glow*fl*(.12+uNight*.5),1.);
      }`,
  }))
  flames.frustumCulled = false
  stage.scene.add(flames)
}
