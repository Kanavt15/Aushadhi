import { Matrix4, MeshLambertMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { TreeModel } from '../../plants/schema'
import { blade, paint, tube } from '../core/geometry'
import { color, place, pointAlong, spin, vec } from '../core/math'
import { random, type Rng } from '../core/rng'
import type { Instance, Stage } from '../core/stage'
import { ground } from '../world/ground'
import { leafMaterial, LeafShading } from './leaves'

/** Six feather-shaped leaves fanned out on one card. */
const sprayTexture = ({ hue, saturation, lightness, stalk }: TreeModel['leaflet']) => paint(512, (c, s) => {
  const rng = random(3)
  for (let f = 0; f < 6; f++) {
    c.save()
    c.translate(s / 2, s * 0.97)
    c.rotate((f - 2.5) * 0.33 + rng.in(-0.06, 0.06))
    const length = s * rng.in(0.72, 0.9)
    c.strokeStyle = stalk
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, -length)
    c.stroke()
    for (let i = 1; i < 9; i++)
      for (const side of [-1, 1]) {
        c.save()
        c.translate(0, (-length * i) / 8.3)
        c.rotate(side * (1.05 - i * 0.05))
        const l = s * 0.165 * (1 - Math.abs(i - 4) * 0.07)
        c.fillStyle = `hsl(${rng.in(...hue)} ${rng.in(...saturation)}% ${rng.in(...lightness)}%)`
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(l * 0.24, -l * 0.45, l * 0.05, -l)
        c.quadraticCurveTo(-l * 0.22, -l * 0.5, 0, 0)
        c.fill()
        c.restore()
      }
    c.restore()
  }
})

/** Grows a trunk that splits into thinner limbs, four levels deep, and remembers where the twigs are. */
function skeleton(seed: number, height: number) {
  const rng = random(seed), wood: ReturnType<typeof tube>[] = [], twigs: Vector3[] = []
  const limb = (from: Vector3, direction: Vector3, length: number, radius: number, depth: number) => {
    let p = from
    const points = [p.clone()], radii = [radius * (depth ? 1 : 1.5)], joints = 5
    for (let i = 1; i <= joints; i++) {
      direction.add(vec(rng.in(-0.17, 0.17), 0.05 + depth * 0.015, rng.in(-0.17, 0.17))).normalize()
      p = p.clone().addScaledVector(direction, length / joints)
      points.push(p)
      radii.push(radius * (1 - (0.42 * i) / joints))
      if (depth >= 2) twigs.push(p)
    }
    wood.push(tube(points, radii, depth ? 5 : 9))
    if (depth === 4) return
    const children = depth ? 3 : 4, turn = rng() * 6
    for (let k = 0; k < children; k++) {
      const a = turn + (k * 6.283) / children + rng.in(-0.3, 0.3), spread = depth ? 0.72 : 0.85
      const next = direction.clone().multiplyScalar(0.95)
        .add(vec(Math.cos(a) * spread, rng.in(-0.05, 0.3), Math.sin(a) * spread)).normalize()
      limb(p, next, length * rng.in(0.64, 0.8), radius * 0.56, depth + 1)
    }
  }
  limb(vec(0, -0.3, 0), vec(rng.in(-0.1, 0.1), 1, rng.in(-0.1, 0.1)), height * 0.36, height * 0.043, 0)
  const middle = twigs.reduce((sum, t) => sum.add(t), vec(0, 0, 0)).divideScalar(twigs.length)
  return { wood: mergeGeometries(wood), twigs, middle, radius: Math.max(...twigs.map(t => t.distanceTo(middle))) }
}

export function buildTree(stage: Stage, model: TreeModel, rng: Rng) {
  const map = sprayTexture(model.leaflet)
  const bark = stage.grow(new MeshLambertMaterial({ color: model.barkColor }), {
    color: 'float bk=vn(vec2(atan(vWP.z,vWP.x)*60.+vWP.x*9.,vWP.y*2.2+vWP.z*7.));diffuseColor.rgb*=.45+.85*bk;',
  })
  const leafSkin = leafMaterial(stage, map, 2.4)
  const card = blade(1.25, 1.35, { droop: 0.5, fold: 0.1, rows: 3, cols: 2, profile: () => 1 })

  const skeletons = model.varieties.map(v => skeleton(v.seed, v.height))
  skeletons.forEach((bones, variety) => {
    const trunks: Instance[] = [], leaves: Instance[] = [], shading = new LeafShading()
    for (const { at: [x, z], scale } of model.trees.filter(t => t.variety === variety)) {
      const tree = new Matrix4().compose(vec(x, ground(x, z), z), spin(rng() * 6), vec(scale, scale, scale))
      trunks.push({ matrix: tree })
      for (const twig of bones.twigs)
        for (let j = 0; j < 3; j++) {
          if (rng() < 0.2) continue // gaps let light through
          const p = twig.clone().add(vec(rng.in(-0.45, 0.45), rng.in(-0.3, 0.4), rng.in(-0.45, 0.45)))
          const outward = p.clone().sub(bones.middle), depth = outward.length() / bones.radius
          outward.normalize()
          const direction = outward.clone().add(vec(rng.in(-0.8, 0.8), rng.in(-0.7, 0.35), rng.in(-0.8, 0.8))).normalize()
          leaves.push({
            matrix: tree.clone().multiply(place(p, pointAlong(direction), rng.in(0.8, 1.35))),
            color: color('#fff').multiplyScalar(rng.in(0.8, 1.15)),
          })
          shading.add(outward.clone().add(vec(0, 0.45, 0)).normalize(),
            0.42 + 0.85 * Math.min(1, depth * depth + Math.max(0, outward.y) * 0.25))
        }
    }
    stage.instances(bones.wood, bark, trunks, { cast: true })
    stage.instances(shading.applyTo(card.clone()), leafSkin, leaves, { cast: true })
  })
}
