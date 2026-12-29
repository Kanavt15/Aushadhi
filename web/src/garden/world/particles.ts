import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three'
import { random } from '../core/rng'
import { NO_REFLECTION, type Stage } from '../core/stage'

const COUNT = 420

/** Pollen by day, fireflies by night: the same points, blended by uNight. */
export function buildParticles(stage: Stage) {
  const rng = random(6), positions = new Float32Array(COUNT * 3)
  for (let i = 0; i < COUNT; i++) positions.set([rng.in(-17, 17), rng.in(0.3, 4.2), rng.in(-14, 18)], i * 3)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(positions, 3))
  const uPx = { value: 1 }
  const points = new Points(g, new ShaderMaterial({
    uniforms: { ...stage.uniforms, uPx }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime,uPx,uNight,uRain;varying float a,k;
      void main(){
        vec3 p=position;float s=p.x*3.7+p.z*5.1;k=step(.62,fract(s*7.13));
        p+=vec3(sin(uTime*.3+s),sin(uTime*.42+s*2.)*.5,cos(uTime*.26+s))*(.5+uNight);
        vec4 v=viewMatrix*vec4(p,1.);
        a=mix(.3,k*pow(.5+.5*sin(uTime*1.4+s*5.),3.)*2.6,uNight)*(1.-uRain);
        gl_PointSize=uPx*mix(10.,58.,uNight)*(.6+.8*fract(s))/-v.z;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight;uniform vec3 uSunC;varying float a,k;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float g=mix(smoothstep(1.,.2,d),exp(-d*d*14.)*2.+exp(-d*4.)*.25,uNight)*smoothstep(1.,.8,d);
        gl_FragColor=vec4(mix(uSunC*.55,vec3(.75,1.,.25)*1.4,uNight)*a*g,1.);
      }`,
  }))
  points.layers.set(NO_REFLECTION)
  points.frustumCulled = false
  stage.scene.add(points)
  return { setPixelScale: (scale: number) => void (uPx.value = scale) }
}
