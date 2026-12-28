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
        uM: { value: 1 }, uTime: { value: 0 }, uHor: { value: null }, uZen: { value: null },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 w;
        void main(){vUv=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;uniform float uTime,uM;uniform vec3 uHor,uZen;varying vec4 vUv;varying vec3 w;${NOISE}
        float H(vec2 p){
          float t=uTime;
          return vn(p*1.7+vec2(t*.25,t*.12))*.6+vn(p*4.3-vec2(t*.3,t*.4))*.25
            +.09*sin(length(p-vec2(-3.7,4.6))*11.-t*2.4)*exp(-length(p-vec2(-3.7,4.6))*.6);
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
