import {
  Box3, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, Mesh, Vector3,
  type BufferGeometry, type IUniform, type Material, type Texture,
} from 'three'
import type { Plant, PlantPart } from '../../plants/schema'
import { random, type Rng } from '../core/rng'
import { NO_REFLECTION, type Instance, type ShaderHooks, type Stage } from '../core/stage'
import { ground } from '../world/ground'

/** A leaf card: `outward` lights the crown as one soft shape, `shade` darkens leaves deep inside it. */
export interface LeafInstance extends Instance {
  outward: Vector3
  shade: number
}

interface Layer {
  mesh: InstancedMesh
  total: number
  /** Share of the copies still drawn from far away. */
  far: number
  scale: IUniform<number>
}

const SWAY = /* glsl */ `
  vec3 ip=instanceMatrix[3].xyz;
  transformed.xz+=vec2(sin(uTime*1.5+ip.x*1.7+ip.y),cos(uTime*1.2+ip.z*1.9))*(.02+.09*vn(ip.xz*.2-uTime*.5))*position.y*uWind;`
const GLOW = 'totalEmissiveRadiance+=uGlow*(.34+.16*sin(uTime*3.))*(.3+1.4*diffuseColor.g)*vec3(1.,.6,.12);' // the veins of a leaf still show

/** One plant in the garden: its meshes grouped by part, with a close and a distant version. */
export class Plot {
  readonly rng: Rng
  /** Everything the plant is made of. */
  readonly group = new Group()
  /** The point on the ground, altar or water where the plant starts. */
  readonly origin: Vector3
  private readonly layers: Layer[] = []
  private readonly glow = new Map<PlantPart, IUniform<number>>()
  private readonly underground: Mesh[] = []
  private near = true

  constructor(readonly stage: Stage, readonly plant: Plant) {
    const [x, z] = plant.at
    this.rng = random(plant.model.seed)
    this.origin = new Vector3(x, plant.base ?? ground(x, z), z)
  }

  get parts(): PlantPart[] {
    return [...this.glow.keys()]
  }

  /** A material that lights up with its plant part and grows a little when seen from far away. */
  skin<M extends Material>(part: PlantPart, material: M, hooks: ShaderHooks = {}, own: Record<string, IUniform> = {}): M {
    let uGlow = this.glow.get(part)
    if (!uGlow) this.glow.set(part, (uGlow = { value: 0 }))
    const uFar = { value: 1 }
    material.userData.uFar = uFar
    return this.stage.grow(material, {
      ...hooks,
      vertexHead: `uniform float uFar;${hooks.vertexHead ?? ''}`,
      vertex: `transformed*=uFar;${hooks.vertex ?? ''}`,
      fragmentHead: `uniform float uGlow;${hooks.fragmentHead ?? ''}`,
      emissive: `${hooks.emissive ?? ''}${GLOW}`,
    }, { ...own, uGlow, uFar })
  }

  leafSkin(map: Texture, thin: number, gloss = false) {
    return this.skin('leaf', new MeshLambertMaterial({ map, side: DoubleSide, alphaTest: 0.35, alphaToCoverage: true }), {
      vertexHead: 'attribute vec3 aN;attribute float aO;varying float vO;',
      vertexNormal: 'transformedNormal=normalize((viewMatrix*vec4(normalize(aN+uSun*.35),0.)).xyz);',
      vertex: `vO=aO;${SWAY}`,
      fragmentHead: 'varying float vO;',
      fragmentNormal: 'normal=normalize(vNormal);',
      color: `diffuseColor.rgb*=vO${gloss ? '*(1.+.5*pow(vMapUv.y,3.))' : ''};`,
      thin,
    })
  }

  /** For flowers and fruit, whose colours are stored in the shape itself. */
  paintedSkin(part: PlantPart, thin = 1.2) {
    return this.skin(part, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
      vertex: SWAY,
      thin,
      emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*.22;', // petals scatter light, so they never go fully dark
    })
  }

  /** Adds many copies of a shape. `far` is the share still drawn from a distance; 0 hides small details. */
  scatter(geometry: BufferGeometry, material: Material, list: Instance[], far: number, cast = true) {
    if (!list.length) return
    this.shuffle(list)
    this.addLayer(geometry, material, list, far, cast)
  }

  /** Adds leaf cards, each with its own light direction and shade. */
  leaves(card: BufferGeometry, material: Material, list: LeafInstance[], far = 0.3) {
    this.shuffle(list)
    card.setAttribute('aN', new InstancedBufferAttribute(new Float32Array(list.flatMap(l => l.outward.toArray())), 3))
    card.setAttribute('aO', new InstancedBufferAttribute(new Float32Array(list.map(l => l.shade)), 1))
    this.addLayer(card, material, list, far, true)
  }

  private addLayer(geometry: BufferGeometry, material: Material, list: Instance[], far: number, cast: boolean) {
    const mesh = this.stage.instances(geometry, material, list, { cast, layer: this.layer })
    this.group.add(mesh)
    mesh.frustumCulled = true
    mesh.computeBoundingSphere()
    this.layers.push({ mesh, total: list.length, far, scale: material.userData.uFar as IUniform<number> })
  }

  solid(geometry: BufferGeometry, material: Material) {
    const mesh = this.stage.mesh(geometry, material)
    mesh.layers.set(this.layer)
    this.group.add(mesh)
    return mesh
  }

  /** Adds something under the ground. It is drawn only while the ground is open. */
  bury(geometry: BufferGeometry, material: Material) {
    const mesh = this.stage.mesh(geometry, material, 0, 0, 0, false)
    mesh.receiveShadow = false
    mesh.visible = false
    this.group.add(mesh)
    this.underground.push(mesh)
  }

  get hasRoots() {
    return this.underground.length > 0
  }

  /** The space above the ground that the plant fills. */
  bounds() {
    const all = new Box3()
    for (const { mesh } of this.layers) {
      mesh.computeBoundingBox()
      all.union(mesh.boundingBox!)
    }
    all.min.y = this.origin.y
    // A few long leaves should not make the plant seem larger than it looks.
    const size = all.getSize(new Vector3())
    return all.expandByVector(size.set(-size.x * 0.08, 0, -size.z * 0.08))
  }

  showRoots(on: boolean) {
    for (const mesh of this.underground) mesh.visible = on
    // Broad leaves would hide the ground, so most of them are left out while it is open.
    if (this.plant.model.form === 'clump') for (const { mesh, total } of this.layers) mesh.count = on ? Math.ceil(total * 0.3) : total
  }

  highlight(part: PlantPart | null) {
    for (const [name, glow] of this.glow) glow.value = name === part ? 1 : 0
  }

  /** Switches between the close and distant versions. The gap between the limits stops flicker. */
  updateDetail(cameras: readonly Vector3[]) {
    const limit = 8 + this.plant.footprint * 4, distance = Math.min(...cameras.map(c => c.distanceTo(this.origin)))
    const near = this.near ? distance < limit * 1.15 : distance < limit
    if (near === this.near) return
    this.near = near
    for (const { mesh, total, far, scale } of this.layers) {
      mesh.visible = near || far > 0
      mesh.count = near ? total : Math.ceil(total * far)
      // Fewer but larger leaves cover the same area.
      scale.value = near || far === 0 ? 1 : Math.min(1.9, 1 / Math.sqrt(far))
    }
  }

  /** Small plants are left out of the pond's reflection, where they would hardly show. */
  private get layer() {
    const { form } = this.plant.model
    return form === 'tree' || form === 'aquatic' || form === 'climber' || this.plant.base ? 0 : NO_REFLECTION
  }

  /** In random order, the first third of the list is a fair sample of the whole plant. */
  private shuffle(list: unknown[]) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
  }
}
