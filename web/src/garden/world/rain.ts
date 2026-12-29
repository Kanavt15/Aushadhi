import { BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial } from 'three'
import { random } from '../core/rng'
import { NO_REFLECTION, type Stage } from '../core/stage'

const DROPS = 5000
/** The box of falling drops that follows the camera, in metres. */
const BOX = [26, 13, 26] as const

/** Rain as short lines. Every drop falls in a box around the camera and starts again at the top, so few are needed. */
export function buildRain(stage: Stage) {
  const rng = random(11), positions = new Float32Array(DROPS * 6), ends = new Float32Array(DROPS * 2)
  for (let i = 0; i < DROPS; i++) {
    const p = [rng.in(0, BOX[0]), rng.in(0, BOX[1]), rng.in(0, BOX[2])]
    positions.set([...p, ...p], i * 6)
    ends.set([0, 1], i * 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(positions, 3))
  g.setAttribute('aEnd', new BufferAttribute(ends, 1))
  const lines = new LineSegments(g, new ShaderMaterial({
    uniforms: stage.uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aEnd;uniform float uTime,uRain;varying float a;
      void main(){
        const vec3 box=vec3(${BOX.map(n => n.toFixed(1)).join(',')});
        float speed=9.+4.*fract(position.x*7.3);
        vec3 fall=vec3(1.1,-speed,.4);
        vec3 p=position+fall*uTime;
        p=mod(p-cameraPosition,box)-box*vec3(.5,.45,.5)+cameraPosition;
        p-=fall*aEnd*.045;
        vec4 v=viewMatrix*vec4(p,1.);
        // Fewer drops in light rain; fade the ones right in front of the camera
        a=step(fract(position.z*3.1),uRain)*(1.-aEnd)*smoothstep(.4,2.5,-v.z)*step(0.,p.y);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHor;uniform float uNight;varying float a;
      void main(){gl_FragColor=vec4(mix(vec3(.85),uHor*1.6,.5)*(1.-.55*uNight),a*.34);}`,
  }))
  lines.layers.set(NO_REFLECTION)
  lines.frustumCulled = false
  lines.visible = false
  stage.scene.add(lines)
  return lines
}
