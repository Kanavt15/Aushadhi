import { Color, ShaderChunk, Vector3, type IUniform } from 'three'

/** One set of values shared by every shader in the garden. Changing one here changes it everywhere. */
export type Uniforms = {
  uTime: IUniform<number>
  uWind: IUniform<number>
  /** Direction toward the sun, or the moon at night. */
  uSun: IUniform<Vector3>
  uSunC: IUniform<Color>
  uHaze: IUniform<Color>
  uFog: IUniform<number>
  uNight: IUniform<number>
  uZen: IUniform<Color>
  uHor: IUniform<Color>
  /** Strength of the glow in leaves with the sun behind them. */
  uBack: IUniform<number>
  /** The window into the ground: x, z and radius. A radius of 0 is closed. */
  uOpen: IUniform<Vector3>
  /** From 0, dry, to 1, monsoon rain. */
  uRain: IUniform<number>
}

export const createUniforms = (calm: boolean): Uniforms => ({
  uTime: { value: 0 },
  uWind: { value: calm ? 0 : 1 },
  uSun: { value: new Vector3(0, 1, 0) },
  uSunC: { value: new Color('#fff') },
  uHaze: { value: new Color('#fff') },
  uFog: { value: 1 },
  uNight: { value: 0 },
  uZen: { value: new Color('#fff') },
  uHor: { value: new Color('#fff') },
  uBack: { value: 1 },
  uOpen: { value: new Vector3() },
  uRain: { value: 0 },
})

// h21: random number per grid cell. vn: smooth value noise. fbm: five layers of vn.
export const NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float a=.5,s=0.;
  for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}
  return s;
}
`

/**
 * Replaces the fog in three.js with mist that settles in low ground and glows toward the sun.
 * It also gives every material vWP, the world position, which the stone and bark patterns use.
 * This edits a global table inside three.js, so it must run before any material compiles.
 */
export function installMist() {
  Object.assign(ShaderChunk, {
    fog_pars_vertex: /* glsl */ `
#ifdef USE_FOG
varying vec3 vWP;
#endif`,
    fog_vertex: /* glsl */ `
#ifdef USE_FOG
vWP=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;
#endif`,
    fog_pars_fragment: /* glsl */ `
#ifdef USE_FOG
varying vec3 vWP;uniform vec3 fogColor;uniform float fogDensity;uniform vec3 uHaze;uniform float uFog;
#endif
uniform vec3 uSun;uniform float uTime,uBack,uNight;${NOISE}`,
    fog_fragment: /* glsl */ `
#ifdef USE_FOG
  vec3 fr=vWP-cameraPosition;float fd=length(fr);fr/=fd;
  float low=exp(-max(vWP.y,0.)*.42)*1.3+.35;
  float ff=(1.-exp(-fd*fogDensity*low))*uFog;
  gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uHaze,pow(max(dot(fr,uSun),0.),5.)),ff);
#endif`,
  })
}
