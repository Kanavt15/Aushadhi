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

/** The ring path that joins the areas, and short paths between them. Angles run from the south, toward +x. */
export const RING = { radius: 15, half: 0.55 }
export const SPOKES = [-1.2, 1.38, 2.72, -2.62]

/** Distance from the nearest path, for keeping grass off it. */
export function pathDistance(x: number, z: number) {
  const r = Math.hypot(x, z)
  let d = Math.abs(r - RING.radius - 0.35 * Math.sin(Math.atan2(x, z) * 5)) - RING.half
  if (r > 9.3 && r < RING.radius)
    for (const a of SPOKES) {
      const along = x * Math.sin(a) + z * Math.cos(a)
      if (along > 0) d = Math.min(d, Math.abs(x * Math.cos(a) - z * Math.sin(a)) - 0.42)
    }
  return d
}

/** Centre line of the path from the south bank, as x for a given z. */
export const pathX = (z: number) => -Math.sin(z * 0.3) * 0.35

export function buildGround(stage: Stage) {
  const plane = new PlaneGeometry(200, 200, 220, 220).rotateX(-Math.PI / 2)
  const p = plane.attributes.position!
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
  plane.computeVertexNormals()
  const spokes = SPOKES.map(a => `d=min(d,mix(9.,abs(p.x*${Math.cos(a).toFixed(4)}-p.y*${Math.sin(a).toFixed(4)})-.42,step(0.,p.x*${Math.sin(a).toFixed(4)}+p.y*${Math.cos(a).toFixed(4)})*step(9.3,r)*step(r,${RING.radius.toFixed(1)})));`)
  const soil = stage.grow(new MeshLambertMaterial({ color: '#4c6126' }), {
    fragmentHead: /* glsl */ `
      uniform vec3 uOpen;uniform float uRain;
      float pathD(vec2 p){float r=length(p);float d=abs(r-${RING.radius.toFixed(1)}-.35*sin(atan(p.x,p.y)*5.))-${RING.half};${spokes.join('')}return d;}`,
    color: /* glsl */ `
      if(length(vWP.xz-uOpen.xy)<uOpen.z)discard; // the roots view looks through here
      float gr=length(vWP.xz),n=fbm(vWP.xz*.35);
      diffuseColor.rgb*=.55+.75*n;
      diffuseColor.rgb=mix(vec3(.10,.065,.035),diffuseColor.rgb,smoothstep(8.6,10.2,gr+n*1.2));
      float path=1.-smoothstep(-.12,.14,pathD(vWP.xz)+(vn(vWP.xz*5.)-.5)*.3);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.235,.14)*(.75+.5*vn(vWP.xz*17.)),path);
      // Wet ground is darker, with puddles of sky on the paths
      float puddle=uRain*path*smoothstep(.5,.62,vn(vWP.xz*1.3+9.));
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.32*uRain),fogColor*.55,puddle*.6);`,
  })
  stage.mesh(plane, soil, 0, 0, 0, false)
}
