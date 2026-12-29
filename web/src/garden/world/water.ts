import { CircleGeometry, type ShaderMaterial } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { NOISE } from '../core/shaders'
import type { Stage } from '../core/stage'

/**
 * The pond. Reflector renders the scene from a camera mirrored below the water, just before the
 * water is drawn. This shader then bends that picture with ripples and mixes it with the deep colour.
 */
export function buildWater(stage: Stage) {
  const water = new Reflector(new CircleGeometry(9.6, 72), {
    textureWidth: 1024, textureHeight: 1024, multisample: 0, clipBias: 0.003,
    shader: {
      name: 'Water',
      uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
        uM: { value: 1 }, uTime: { value: 0 }, uRain: { value: 0 }, uHor: { value: null }, uZen: { value: null },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 w;
        void main(){vUv=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;uniform float uTime,uM,uRain;uniform vec3 uHor,uZen;varying vec4 vUv;varying vec3 w;${NOISE}
        // One raindrop at a time in each cell: a ring that grows and fades
        float ring(vec2 p){
          vec2 i=floor(p);float s=h21(i),t=fract(uTime*(.7+.5*s)+s*7.);
          float d=length(fract(p)-.5-.3*(vec2(h21(i+floor(uTime*(.7+.5*s)+s*7.)),h21(i+3.7+floor(uTime*(.7+.5*s)+s*7.)))-.5));
          return sin((d-t*.42)*55.)*smoothstep(.09,0.,abs(d-t*.42))*(1.-t);
        }
        float H(vec2 p){
          float t=uTime;
          return vn(p*1.7+vec2(t*.25,t*.12))*.6+vn(p*4.3-vec2(t*.3,t*.4))*.25
            +.09*sin(length(p-vec2(-3.7,4.6))*11.-t*2.4)*exp(-length(p-vec2(-3.7,4.6))*.6)
            +uRain*.05*(ring(p*1.6)+ring(p*2.3+5.)+ring(p*1.1+2.));
        }
        void main(){
          vec2 e=vec2(.05,0.);float h=H(w.xz);
          vec2 n=vec2(h-H(w.xz+e),h-H(w.xz+e.yx))/.05;
          vec3 v=normalize(cameraPosition-w);vec3 N=normalize(vec3(n.x*.10,1.,n.y*.10));
          // Fresnel: water reflects more at a shallow angle.
          float F=.05+.95*pow(1.-max(dot(N,v),0.),4.2);
          vec2 uv=vUv.xy/vUv.w+n*vec2(.012,.03);
          vec3 R=mix(mix(uHor,uZen,.5),texture2D(tDiffuse,uv).rgb,uM);
          float edge=smoothstep(8.9,7.6,length(w.xz));
          vec3 deep=mix(vec3(.05,.045,.02),vec3(.008,.03,.03),edge)*(.4+uHor);
          gl_FragColor=vec4(mix(deep,R,clamp(F+.16,0.,1.)),1.);
        }`,
    },
  })
  water.rotation.x = -Math.PI / 2
  stage.scene.add(water)

  // Reflector copies its uniforms, so connect the shared ones again.
  const uniforms = (water.material as ShaderMaterial).uniforms
  uniforms.uTime = stage.uniforms.uTime
  uniforms.uRain = stage.uniforms.uRain
  uniforms.uHor = stage.uniforms.uHor
  uniforms.uZen = stage.uniforms.uZen

  const mirror = water.onBeforeRender
  return {
    setReflections(on: boolean) {
      uniforms.uM!.value = on ? 1 : 0
      water.onBeforeRender = on ? mirror : () => {} // off saves the whole mirror pass
    },
    setSize: (width: number, height: number) => water.getRenderTarget().setSize(width, height),
  }
}
