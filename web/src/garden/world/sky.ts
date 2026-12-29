import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'
import { NOISE } from '../core/shaders'
import type { Stage } from '../core/stage'

/** Sky gradient, stars, sun or moon, clouds and four rows of hills, all drawn in one shader. */
export function buildSky(stage: Stage) {
  const sky = new Mesh(new SphereGeometry(300, 48, 32), new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: stage.uniforms,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: /* glsl */ `
      varying vec3 d;uniform vec3 uZen,uHor,uSun,uSunC,uHaze;uniform float uTime,uNight,uRain;${NOISE}
      void main(){
        vec3 v=normalize(d);float s=max(dot(v,uSun),0.),y=v.y;
        vec3 c=mix(uHor,uZen,pow(smoothstep(.02,.5,y),.62));
        c=mix(c,uHaze,pow(s,5.)*.75*(1.-uNight*.75));c+=uSunC*pow(s,90.)*.35*(1.-uRain);
        // Stars
        vec2 cell=v.xz/(1.+abs(y))*300.;float sr=h21(floor(cell));
        c+=(1.-uRain)*uNight*step(.984,sr)*smoothstep(.05,.3,y)*(.35+1.1*fract(sr*91.))*(.7+.3*sin(uTime*2.+sr*600.))*smoothstep(.45,.1,length(fract(cell)-.5))*2.;
        // Sun or moon
        c+=(1.-uRain)*uSunC*smoothstep(.99935,.9997,s)*mix(5.,3.5,uNight);
        // Clouds, lit on the side that faces the sun
        if(y>.01){
          vec2 p=v.xz/(y+.16);p+=vec2(uTime*.006,0.);
          float f=fbm(p*1.25+3.),e=fbm(p*1.25+3.+uSun.xz*.22);
          float k=smoothstep(.47-.35*uRain,.78-.25*uRain,f)*smoothstep(.01,.16,y);
          vec3 lit=mix(uHor*.62+uZen*.25,uHaze*mix(1.12,.92,uRain),clamp(.45+(f-e)*3.4+pow(s,4.)*.5,0.,1.));
          c=mix(c,lit*(1.-.3*uRain*(1.-f)),k*mix(mix(.85,.4,uNight),.92,uRain));
        }
        // Hills, far to near
        vec2 a=normalize(v.xz);float el=y/length(v.xz);
        for(int i=0;i<4;i++){
          float fi=float(i);
          float h=.135-.03*fi+(.10-.018*fi)*(fbm(a*(2.6+fi*1.7)+fi*7.)-.45)+(i==3?.012*vn(a*160.):0.);
          vec3 m=mix(uHor,uZen*.28+vec3(.012,.022,.018),.16+.19*fi);
          m=mix(m,uHaze,pow(s,5.)*(.62-.12*fi));
          m=mix(m,mix(uHor,uHaze,pow(s,4.)),smoothstep(.05,-.01,el-h+.11)*.4);
          c=mix(c,m,smoothstep(.0018,-.0018,el-h));
        }
        gl_FragColor=vec4(c,1.);
      }`,
  }))
  sky.renderOrder = -1
  sky.frustumCulled = false
  stage.scene.add(sky)
}
