import { ConeGeometry, MeshLambertMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { HerbModel } from '../../plants/schema'
import { blade, paint, tube } from '../core/geometry'
import { color, place, pointAlong, vec } from '../core/math'
import { random } from '../core/rng'
import type { Instance, Stage } from '../core/stage'
import { leafMaterial, LeafShading } from './leaves'

/** One toothed leaf with a midrib and curved side veins. */
const leafTexture = (leaf: HerbModel['leaf']) => paint(256, (c, s) => {
  c.translate(s / 2, s)
  const fill = c.createLinearGradient(0, 0, 0, -s)
  fill.addColorStop(0, leaf.baseColor)
  fill.addColorStop(1, leaf.tipColor)
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(0, 0)
  for (const side of [1, -1])
    for (let i = 0; i <= leaf.teeth; i++) {
      const t = (side > 0 ? i : leaf.teeth - i) / leaf.teeth
      const half = Math.sin(Math.PI * Math.pow(t, 0.72)) * s * 0.4 * (i % 2 ? 1 : 0.94)
      c.lineTo(side * half, -t * s * 0.98)
    }
  c.fill()
  c.strokeStyle = leaf.veinColor
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(0, -s * 0.94)
  c.stroke()
  c.lineWidth = 2
  for (let i = 1; i < 7; i++)
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(0, -i * s * 0.12)
      c.quadraticCurveTo(side * s * 0.16, -i * s * 0.13 - s * 0.03, side * s * 0.3, -i * s * 0.125 - s * 0.13)
      c.stroke()
    }
})

export function buildHerb(stage: Stage, model: HerbModel) {
  const map = leafTexture(model.leaf)
  const rng = random(model.seed), base = vec(...model.base), middle = base.clone().add(vec(0, 0.35, 0))
  const wood = [], leaves: Instance[] = [], shading = new LeafShading(), flowers: Instance[] = []
  const { count, height } = model.stems, joints = 9
  for (let k = 0; k < count; k++) {
    // Turning by the golden angle spreads the stems evenly. Outer stems lean more and are shorter.
    const a = k * 2.399, lean = 0.1 + Math.sqrt(k / count), tall = rng.in(...height) * (1 - lean * 0.5)
    const stem = Array.from({ length: joints + 1 }, (_, i) => {
      const t = i / joints, out = lean * Math.pow(t, 0.85) * 0.95
      return vec(
        base.x + Math.cos(a) * out + rng.in(-0.012, 0.012),
        base.y - 0.02 + t * tall,
        base.z + Math.sin(a) * out + rng.in(-0.012, 0.012),
      )
    })
    wood.push(tube(stem, stem.map((_, i) => 0.014 * (1 - (i / joints) * 0.7)), 5))

    // Two pairs of leaves per joint, each pair turned a quarter from the last
    for (let i = 1; i <= joints; i++)
      for (let e = 0; e < 4; e++) {
        const half = e > 1 ? 0.5 : 0
        const p = stem[i]!.clone().lerp(stem[i - 1]!, half)
        const b = a + (i + half) * 1.571 + (e % 2) * Math.PI
        const direction = vec(Math.cos(b), rng.in(0.05, 0.6), Math.sin(b)).normalize()
        const outward = p.clone().sub(middle).normalize()
        leaves.push({ matrix: place(p, pointAlong(direction), rng.in(0.7, 1.15)), color: color('#fff').multiplyScalar(rng.in(0.78, 1.2)) })
        shading.add(outward.add(vec(0, 0.3, 0)), 0.4 + 0.8 * Math.min(1, p.distanceTo(base) / 1.15))
      }

    const tip = stem[joints]!, up = tip.clone().sub(stem[joints - 1]!).normalize()
    for (let i = 0; i < model.spike.rows; i++)
      for (let j = 0; j < 4; j++) {
        const b = j * 1.571 + i * 0.8
        const p = tip.clone().addScaledVector(up, i * 0.032).add(vec(Math.cos(b) * 0.02, 0, Math.sin(b) * 0.02))
        const outward = vec(Math.cos(b), 0.4, Math.sin(b)).normalize()
        flowers.push({ matrix: place(p, pointAlong(outward), 1.1 - i * 0.07), color: color(i % 3 ? model.spike.color : model.spike.accent) })
      }
  }
  stage.mesh(mergeGeometries(wood), stage.grow(new MeshLambertMaterial({ color: model.stems.color })))
  const leaf = blade(model.leaf.length, model.leaf.width, { droop: 0.7, fold: 0.12, rows: 4, cols: 2, profile: () => 1 })
  stage.instances(shading.applyTo(leaf), leafMaterial(stage, map, 2), leaves, { cast: true })
  stage.instances(new ConeGeometry(0.014, 0.04, 5).translate(0, 0.02, 0),
    stage.grow(new MeshLambertMaterial({ emissive: model.spike.glow, emissiveIntensity: 0.4 })), flowers)
}
