import { AdditiveBlending, BackSide, CircleGeometry, Mesh, MeshLambertMaterial, ShaderMaterial, SphereGeometry, type Vector3 } from 'three'
import type { Stage } from '../core/stage'

export const OPENING_RADIUS = 1.55

/**
 * The window into the ground. uOpen (x, z, radius) cuts a round hole in the ground and the grass;
 * a bowl of layered soil sits behind it and a sheet of glass on top.
 */
export function buildOpening(stage: Stage) {
  const { uOpen } = stage.uniforms
  const soil = stage.mesh(new SphereGeometry(1, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    stage.grow(new MeshLambertMaterial({ color: '#6a4a30', side: BackSide, emissive: '#3b2616', emissiveIntensity: 0.9 }), {
      vertexHead: 'varying vec3 vBowl;',
      vertex: 'vBowl=position;',
      fragmentHead: 'varying vec3 vBowl;',
      color: /* glsl */ `
        float depth=-vBowl.y+.05*fbm(vBowl.xz*4.);
        vec3 layer=mix(vec3(.2,.12,.07),vec3(.4,.24,.13),smoothstep(.12,.2,depth));
        layer=mix(layer,vec3(.52,.36,.21),smoothstep(.45,.55,depth));
        float grain=vn(vBowl.xz*24.+vBowl.y*31.),pebble=smoothstep(.8,.84,vn(vBowl.xy*13.+vBowl.z*17.));
        diffuseColor.rgb=layer*(.72+.5*grain)+pebble*.09;`,
    }), 0, 0, 0, false)
  soil.receiveShadow = false
  const glass = new Mesh(new CircleGeometry(1, 64).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: stage.uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 p;varying vec3 w;void main(){p=position.xz;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: /* glsl */ `
      varying vec2 p;varying vec3 w;uniform vec3 uHor,uSunC;
      void main(){
        float r=length(p),rim=smoothstep(.955,.985,r)*smoothstep(1.,.99,r);
        float shallow=pow(1.-max(normalize(cameraPosition-w).y,0.),4.);
        float shine=smoothstep(.05,.0,abs(p.x*.7+p.y*.7-.35))*.05;
        gl_FragColor=vec4(uHor*(shallow*.22+shine)+uSunC*rim*.9,1.);
      }`,
  }))
  stage.scene.add(glass)
  soil.visible = glass.visible = false

  let target = 0
  return {
    /** Opens under a point, or closes when given null. */
    set(at: Vector3 | null) {
      target = at ? OPENING_RADIUS : 0
      if (!at) return
      uOpen.value.set(at.x, at.z, 0.001)
      soil.position.copy(at)
      glass.position.copy(at).setY(at.y + 0.02)
    },
    /** Returns false once it is fully closed. */
    update(dt: number, calm: boolean) {
      const r = uOpen.value.z, next = calm ? target : r + (target - r) * (1 - Math.exp(-dt * 4))
      uOpen.value.z = next < 0.01 && !target ? 0 : next
      const open = uOpen.value.z > 0
      soil.visible = glass.visible = open
      if (open) {
        soil.scale.set(next, 1.35, next)
        glass.scale.setScalar(next)
      }
      return open
    },
  }
}
