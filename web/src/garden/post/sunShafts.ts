import { Vector3, type ShaderMaterial } from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import type { Uniforms } from '../core/shaders'

/**
 * Light shafts. Each pixel steps 28 times toward the sun and collects the bright parts of the picture
 * it crosses. The same pass darkens the corners and lifts the colour slightly.
 */
export function createSunShafts(shared: Uniforms) {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uS: { value: new Vector3() }, // sun on screen: x, y, and how visible it is
      uK: { value: 1 },
      uSunC: { value: null },
      uAsp: { value: 1 },
    },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: /* glsl */ `
      varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 uS,uSunC;uniform float uK,uAsp;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){
        vec3 c=texture2D(tDiffuse,u).rgb;
        if(uK*uS.z>.001){
          vec2 st=(uS.xy-u)/28.*.9,p=u+st*h(gl_FragCoord.xy);float a=0.,w=1.;
          for(int i=0;i<28;i++){
            vec3 q=texture2D(tDiffuse,clamp(p,.001,.999)).rgb;
            vec2 o=(p-uS.xy)*vec2(uAsp,1.);
            a+=w*smoothstep(.55,1.6,dot(q,vec3(.3,.55,.15)))*exp(-dot(o,o)*9.);
            w*=.965;p+=st;
          }
          c+=uSunC*a/28.*uK*uS.z*1.5;
        }
        vec2 v=u-.5;c*=1.-dot(v,v)*.55;
        float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08);
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const uniforms = (pass.material as ShaderMaterial).uniforms
  uniforms.uSunC = shared.uSunC // ShaderPass copied it; share the live one again
  return {
    pass,
    setSun: (x: number, y: number, visible: number, strength: number) => {
      ;(uniforms.uS!.value as Vector3).set(x, y, visible)
      uniforms.uK!.value = strength
    },
    setAspect: (aspect: number) => void (uniforms.uAsp!.value = aspect),
  }
}
