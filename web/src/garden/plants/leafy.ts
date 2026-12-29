import { MeshLambertMaterial, Quaternion, Vector3, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Arrangement, BranchingModel, ClimberModel, CreeperModel, FlowerSpec, FruitSpec, HerbModel, LeafSpec, LeafyModel, PlantPart } from '../../plants/schema'
import { blade, tube } from '../core/geometry'
import { color, place, pointAlong, vec } from '../core/math'
import type { Instance } from '../core/stage'
import { ground } from '../world/ground'
import { climbingPaths } from '../world/pergola'
import { leafTexture } from './leafTexture'
import type { LeafInstance, Plot } from './plot'
import { buildRoots } from './roots'
import { drop, flowerShape, fruitShape, stalkShape, strip, thorn } from './shapes'
import { branch, type Joint } from './skeleton'

/** Turns a leaf card to grow along `direction` with its upper face toward the sky. */
function layFlat(direction: Vector3, roll: number) {
  const side = new Vector3().crossVectors(direction, vec(0, 1, 0))
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0)
  side.normalize()
  const down = new Vector3().crossVectors(side, direction).negate()
  const x = new Vector3().crossVectors(direction, down)
  const m = new Quaternion().setFromUnitVectors(vec(0, 1, 0), direction)
  const current = vec(1, 0, 0).applyQuaternion(m)
  const angle = Math.atan2(new Vector3().crossVectors(current, x).dot(direction), current.dot(x))
  return new Quaternion().setFromAxisAngle(direction, angle + roll).multiply(m)
}

/** The directions of the leaves at one joint, around the stem. */
function leafDirections(arrangement: Arrangement | 'scattered', joint: Joint, count: number, tilt: number, turn: number) {
  const around = joint.along, a0 = Math.abs(around.y) > 0.9 ? vec(1, 0, 0) : vec(0, 1, 0)
  const u = new Vector3().crossVectors(around, a0).normalize(), v = new Vector3().crossVectors(around, u)
  const angles: number[] = []
  if (arrangement === 'pairs') for (let k = 0; k < count; k++) angles.push(joint.index * 1.571 + k * Math.PI)
  else if (arrangement === 'whorls') for (let k = 0; k < count; k++) angles.push(joint.index * 0.6 + (k / count) * 6.283)
  else if (arrangement === 'two-rows') for (let k = 0; k < count; k++) angles.push(turn + (joint.index + k) * Math.PI)
  else for (let k = 0; k < count; k++) angles.push(joint.index * 2.4 + k * 2.1)
  if (arrangement === 'pairs' || arrangement === 'whorls') angles.forEach((a, i) => (angles[i] = a + turn))
  return angles.map(a => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).multiplyScalar(1 - tilt).addScaledVector(around, tilt).normalize())
}

/** Hangs leaves on joints, lit as one soft crown around `middle`. */
function addLeaves(plot: Plot, spec: LeafSpec, joints: readonly Joint[], options: {
  arrangement: Arrangement | 'scattered'
  perJoint: number
  tilt: readonly [number, number]
  jitter?: number
  thin?: number
}) {
  const { rng } = plot, list: LeafInstance[] = []
  const middle = joints.reduce((sum, j) => sum.add(j.at), vec(0, 0, 0)).divideScalar(joints.length)
  const radius = Math.max(...joints.map(j => j.at.distanceTo(middle)), 0.05), jitter = options.jitter ?? 0
  for (const joint of joints) {
    const turn = options.arrangement === 'two-rows' ? 1.1 : rng() * 0.5
    for (let direction of leafDirections(options.arrangement, joint, options.perJoint, rng.in(...options.tilt), turn)) {
      const p = joint.at.clone()
      const outward = p.clone().sub(middle), depth = Math.min(1, outward.length() / radius)
      outward.normalize()
      if (options.arrangement === 'scattered') {
        p.add(vec(rng.in(-jitter, jitter), rng.in(-jitter, jitter) * 0.7, rng.in(-jitter, jitter)))
        direction = outward.clone().add(vec(rng.in(-0.8, 0.8), rng.in(-0.7, 0.35), rng.in(-0.8, 0.8))).normalize()
      }
      const shade = rng.in(0.82, 1.15)
      list.push({
        matrix: place(p, layFlat(direction, rng.in(-0.35, 0.35)), rng.in(0.78, 1.15)),
        color: color('#fff').multiplyScalar(shade),
        outward: outward.clone().add(vec(0, 0.45, 0)).normalize(),
        shade: 0.5 + 0.72 * Math.min(1, depth * depth + Math.max(0, outward.y) * 0.3),
      })
    }
  }
  const card = blade(spec.length, spec.width, { droop: spec.droop ?? 0.5, fold: 0.1, rows: 3, cols: 2, profile: () => 1 })
  plot.leaves(card, plot.leafSkin(leafTexture(spec), options.thin ?? 2, spec.gloss), list)
}

/** Sets flowers or fruit at the tips or joints. `green` is the colour of the plant's own stems. */
function addSites(plot: Plot, part: PlantPart, spec: FlowerSpec | FruitSpec, shape: BufferGeometry, joints: readonly Joint[], green: string, budget = 1600) {
  const { rng } = plot, { size, stalk, perSite = 1, spread = 0.6 } = spec
  let places = joints.filter(j => (spec.on === 'tips' ? j.tip : !j.tip) && rng() < spec.share)
  const each = perSite, most = Math.max(1, Math.floor(budget / each))
  if (places.length > most) places = places.filter((_, i) => i % Math.ceil(places.length / most) === 0)
  if (!places.length) places = joints.slice(-1)
  const items: Instance[] = [], stalks: Instance[] = []
  for (const joint of places) {
    const up = spec.hang ? vec(0, -1, 0) : joint.along.clone().add(vec(0, 0.5, 0)).normalize()
    if (spec.spike) stalks.push({ matrix: place(joint.at, pointAlong(up), spec.spike) }) // the stem that carries the spike
    for (let k = 0; k < each; k++) {
      const a = k * 2.4 + rng()
      let from = joint.at.clone(), out: Vector3
      if (spec.spike) {
        const t = k / each
        from.addScaledVector(up, t * spec.spike)
        out = vec(Math.cos(a), 0.55 + t * 0.8, Math.sin(a)).normalize()
      } else out = up.clone().add(vec(Math.cos(a) * spread, rng.in(-0.1, 0.25) * spread, Math.sin(a) * spread)).normalize()
      const s = size * rng.in(0.85, 1.12) * (spec.spike ? 1.15 - (k / each) * 0.6 : 1)
      if (stalk) {
        const length = stalk.length * rng.in(0.8, 1.15)
        stalks.push({ matrix: place(from, pointAlong(out), length) })
        from = from.clone().addScaledVector(out, length)
      }
      items.push({ matrix: place(from, pointAlong(out), s), color: color('#fff').multiplyScalar(rng.in(0.88, 1.08)) })
    }
  }
  plot.scatter(shape, plot.paintedSkin(part), items)
  if (stalks.length) plot.scatter(stalkShape(1, stalk?.color ?? green), plot.paintedSkin(part, true), stalks, false)
}

const stemSkin = (plot: Plot, tint: string) => plot.skin('stem', new MeshLambertMaterial({ color: tint }), {
  color: 'diffuseColor.rgb*=.8+.35*vn(vWP.xz*30.+vWP.y*9.);',
})

function herb(plot: Plot, model: HerbModel & { leaf: LeafSpec }) {
  const { rng, origin } = plot, { count, height, lean, radius, joints: n, bare = 0, spacing = 0 } = model.stems
  const wood: BufferGeometry[] = [], joints: Joint[] = []
  for (let k = 0; k < count; k++) {
    // Turning by the golden angle spreads the stems evenly. Outer stems lean more and are shorter.
    const a = k * 2.399, r = Math.sqrt((k + 0.3) / count), out = lean * (0.1 + r), tall = rng.in(...height) * (1 - out * 0.4)
    const points = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, w = spacing * r + out * Math.pow(t, 0.85) * tall
      return vec(origin.x + Math.cos(a) * w + rng.in(-0.01, 0.01), origin.y - 0.02 + t * tall, origin.z + Math.sin(a) * w + rng.in(-0.01, 0.01))
    })
    wood.push(tube(points, points.map((_, i) => radius * (1 - (i / n) * 0.65)), 4))
    for (let i = 1; i <= n; i++) {
      if (i / n < bare) continue
      const along = points[i]!.clone().sub(points[i - 1]!).normalize()
      joints.push({ at: points[i]!, along, tip: i === n, index: i })
    }
  }
  plot.solid(mergeGeometries(wood), stemSkin(plot, model.stems.color))
  addLeaves(plot, model.leaf, joints, {
    arrangement: model.arrangement, perJoint: model.arrangement === 'pairs' ? 2 : model.arrangement === 'whorls' ? 4 : 1,
    tilt: model.leafAngle ?? [0.1, 0.45],
  })
  return joints
}

/** One shader draws all four kinds of bark, because compiling a shader costs far more than choosing inside it. */
const BARK_STYLES = { rough: 0, smooth: 1, flaky: 2, papery: 3 }
const BARK = /* glsl */ `
  vec2 barkAt=uBark<.5?vec2(atan(vWP.z,vWP.x)*60.+vWP.x*9.,vWP.y*2.2+vWP.z*7.)
    :uBark<1.5?vWP.xy*3.+vWP.z*2.
    :uBark<2.5?vec2(vWP.x*3.+vWP.z*3.,vWP.y*2.4)
    :vec2(vWP.x*5.+vWP.z*5.,vWP.y*11.);
  float bk=uBark<.5?vn(barkAt):fbm(barkAt);
  vec3 bark=diffuseColor.rgb;
  if(uBark<.5)bark*=.45+.85*bk;
  else if(uBark<1.5)bark*=.82+.3*bk;
  else if(uBark<2.5)bark*=mix(vec3(.72,.66,.6),vec3(1.12),smoothstep(.42,.5,bk)); // patches where thin flakes have fallen
  else bark=mix(vec3(.24,.3,.12),bark*(1.+.3*bk),smoothstep(.38,.46,bk)); // peels in bands, green underneath
  diffuseColor.rgb=bark;`

function branching(plot: Plot, model: BranchingModel & { leaf: LeafSpec }) {
  const { rng, origin } = plot, { wood, joints } = branch(rng, model)
  wood.translate(origin.x, origin.y, origin.z)
  for (const j of joints) j.at = j.at.clone().add(origin)
  plot.solid(wood, plot.skin('bark', new MeshLambertMaterial({ color: model.bark.color }), {
    fragmentHead: 'uniform float uBark;', color: BARK,
  }, { uBark: { value: BARK_STYLES[model.bark.style] } }))
  const tree = model.form === 'tree'
  addLeaves(plot, model.leaf, joints, {
    arrangement: model.arrangement, perJoint: model.leavesPerJoint ?? (tree ? 3 : 2), tilt: [0.15, 0.55],
    jitter: tree ? 0.32 : 0.06, thin: tree ? 2.4 : 2,
  })
  if (model.spines) {
    const { length, paired, color: tint } = model.spines, list: Instance[] = []
    for (const joint of joints) {
      const across = new Vector3().crossVectors(joint.along, vec(rng.in(-1, 1), rng.in(-1, 1), rng.in(-1, 1))).normalize()
      for (const s of paired ? [-1, 1] : [1])
        list.push({ matrix: place(joint.at, pointAlong(across.clone().multiplyScalar(s).addScaledVector(joint.along, 0.35).normalize()), length * rng.in(0.7, 1.2)) })
    }
    plot.scatter(thorn(), plot.skin('stem', new MeshLambertMaterial({ color: tint })), list, false)
  }
  if (model.bark.style === 'papery') {
    // Loose curls of bark on the lower stems
    const list: Instance[] = [], points = wood.attributes.position!, normals = wood.attributes.normal!
    for (let i = 0; i < 90; i++) {
      const k = Math.floor(rng() * points.count * 0.5), n = new Vector3().fromBufferAttribute(normals, k)
      const p = new Vector3().fromBufferAttribute(points, k).addScaledVector(n, 0.012)
      list.push({ matrix: place(p, new Quaternion().setFromUnitVectors(vec(0, 0, 1), n.add(vec(0, rng.in(-0.6, 0.6), 0)).normalize()), rng.in(0.03, 0.075)) })
    }
    plot.scatter(strip(), plot.skin('bark', new MeshLambertMaterial({ color: '#d9c08a', side: 2 })), list, false)
  }
  if (model.resin) {
    const list: Instance[] = [], points = wood.attributes.position!, normals = wood.attributes.normal!
    for (let i = 0; i < 46; i++) {
      const k = Math.floor(rng() * points.count * 0.6), n = new Vector3().fromBufferAttribute(normals, k)
      list.push({ matrix: place(new Vector3().fromBufferAttribute(points, k).addScaledVector(n, 0.01), new Quaternion(), rng.in(0.022, 0.05)) })
    }
    plot.scatter(drop(), plot.skin('resin', new MeshLambertMaterial({ color: model.resin, emissive: model.resin, emissiveIntensity: 0.35 })), list, false)
  }
  return joints
}

function creeper(plot: Plot, model: CreeperModel & { leaf: LeafSpec }) {
  const { rng, origin } = plot, { count, length, joints: n, radius } = model.runners, wood: BufferGeometry[] = [], joints: Joint[] = [], stalks: BufferGeometry[] = []
  const lie = (x: number, z: number) => vec(x, Math.max(0.02, ground(x, z)) + 0.02, z)
  for (let k = 0; k < count; k++) {
    let a = k * 2.399 + rng.in(-0.2, 0.2), x = origin.x + Math.cos(a) * 0.05, z = origin.z + Math.sin(a) * 0.05
    const points = [lie(x, z)], step = (length / n) * rng.in(0.75, 1.1)
    for (let i = 1; i <= n; i++) {
      a += rng.in(-0.35, 0.35)
      x += Math.cos(a) * step
      z += Math.sin(a) * step
      points.push(lie(x, z))
      const base = points[i]!, rise = rng.in(...model.rise), top = base.clone().add(vec(rng.in(-0.3, 0.3) * rise, rise, rng.in(-0.3, 0.3) * rise))
      if (rise > 0.03) stalks.push(tube([base, top], [radius * 0.6, radius * 0.45], 4))
      joints.push({ at: top, along: vec(Math.cos(a), rise > 0.03 ? 0.5 : 0.12, Math.sin(a)).normalize(), tip: i === n || i % 3 === 0, index: i })
    }
    wood.push(tube(points, points.map(() => radius), 4))
  }
  plot.solid(mergeGeometries([...wood, ...stalks]), stemSkin(plot, model.runners.color))
  addLeaves(plot, model.leaf, joints, { arrangement: 'pairs', perJoint: model.leavesPerJoint, tilt: [0.05, 0.3] })
  return joints
}

function climber(plot: Plot, model: ClimberModel & { leaf: LeafSpec }) {
  const { rng } = plot, wood: BufferGeometry[] = [], joints: Joint[] = [], hanging: BufferGeometry[] = []
  for (const points of climbingPaths(rng, model.side, model.vines)) {
    wood.push(tube(points, points.map((_, i) => model.stem.radius * (1 - (i / points.length) * 0.6)), 5))
    points.forEach((at, i) => {
      if (i < 4) return
      const along = at.clone().sub(points[i - 1]!).normalize()
      joints.push({ at, along, tip: i % 5 === 0, index: i })
    })
  }
  plot.solid(mergeGeometries(wood), stemSkin(plot, model.stem.color))
  if (model.aerialRoots) {
    const { count, length, color: tint } = model.aerialRoots, high = joints.filter(j => j.at.y > plot.origin.y + 2)
    for (let i = 0; i < count; i++) {
      const top = high[Math.floor(rng() * high.length)]!.at, l = rng.in(...length)
      const points = Array.from({ length: 6 }, (_, k) => top.clone().add(vec(Math.sin(k * 1.3 + i) * 0.03, (-l * k) / 5, Math.cos(k * 1.1 + i) * 0.03)))
      hanging.push(tube(points, points.map(() => 0.006), 4))
    }
    plot.solid(mergeGeometries(hanging), stemSkin(plot, tint))
  }
  addLeaves(plot, model.leaf, joints, { arrangement: 'spiral', perJoint: model.leavesPerJoint, tilt: [-0.1, 0.4] })
  return joints
}

/** Builds any plant whose leaves are painted cards, with its flowers, fruit and roots. */
export function buildLeafy(plot: Plot, model: LeafyModel) {
  const joints =
    model.form === 'herb' ? herb(plot, model)
      : model.form === 'creeper' ? creeper(plot, model)
        : model.form === 'climber' ? climber(plot, model)
          : branching(plot, model)
  const green = model.form === 'herb' ? model.stems.color : model.form === 'creeper' ? model.runners.color : model.form === 'climber' ? model.stem.color : model.bark.color
  if (model.flower) addSites(plot, 'flower', model.flower, flowerShape(model.flower), joints, green)
  if (model.fruit) addSites(plot, 'fruit', model.fruit, fruitShape(model.fruit), joints, green, 160)
  const { root } = plot.plant.model
  if (root) buildRoots(plot, root, [plot.origin])
}
