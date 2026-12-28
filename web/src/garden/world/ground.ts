import { MeshLambertMaterial, PlaneGeometry } from 'three'
import { smooth } from '../core/math'
import type { Stage } from '../core/stage'

export const POND_RADIUS = 8.6

const wave = (x: number, z: number) => Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) + 0.5 * Math.sin(x * 0.29 + z * 0.21)

/** Height of the ground: a bowl for the pond, a flat bank, then low hills. */
export function ground(x: number, z: number) {
  const r = Math.hypot(x, z)
  return -1.1 + 1.38 * smooth(POND_RADIUS - 1.1, POND_RADIUS + 0.9, r) + (wave(x, z) * 0.55 + 0.5) * smooth(11, 30, r) * 1.5
}

/** Centre line of the path from the south bank, as x for a given z. */
export const pathX = (z: number) => -Math.sin(z * 0.3) * 0.35

export function buildGround(stage: Stage) {
  const plane = new PlaneGeometry(200, 200, 220, 220).rotateX(-Math.PI / 2)
  const p = plane.attributes.position!
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
  plane.computeVertexNormals()
  const soil = stage.grow(new MeshLambertMaterial({ color: '#4c6126' }), {
    color: /* glsl */ `
      float gr=length(vWP.xz),n=fbm(vWP.xz*.35);
      diffuseColor.rgb*=.55+.75*n;
      diffuseColor.rgb=mix(vec3(.10,.065,.035),diffuseColor.rgb,smoothstep(8.6,10.2,gr+n*1.2));`,
  })
  stage.mesh(plane, soil, 0, 0, 0, false)
}
