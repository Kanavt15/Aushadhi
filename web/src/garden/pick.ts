import { Box3, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three'
import type { PlantId } from '../plants'
import { PLANTS } from '../plants'
import type { Spot } from '../plants/schema'
import type { Plot } from './plants/plot'
import { ground } from './world/ground'
import { signAt } from './world/signs'

const box = (at: Vector3, x: number, y: number) => new Box3(new Vector3(at.x - x, at.y - y, at.z - x), new Vector3(at.x + x, at.y + y, at.z + x))
/** The altar belongs to the tulsi that grows on it. */
const ALTAR = new Box3(new Vector3(-0.7, 0.66, -0.7), new Vector3(0.7, 2.2, 0.7))

/** Finds what is under a point of the picture. Plants are boxes here: a finger is not more exact than that. */
export class Picker {
  private readonly ray = new Raycaster()
  private readonly signs = PLANTS.map(p => ({ id: p.id as PlantId, box: box(signAt(p).at, 0.32, 0.24) }))
  private readonly bodies = new Map<PlantId, Box3[]>()

  /** Call when a plant has been built. */
  add(id: PlantId, plot: Plot) {
    const whole = plot.bounds(), at = plot.origin
    if (plot.plant.model.form !== 'tree') this.bodies.set(id, [whole, ...(id === 'tulsi' ? [ALTAR] : [])])
    else {
      // People look past a trunk and under a crown, so these are two boxes.
      const crown = whole.clone(), size = whole.getSize(new Vector3())
      crown.min.y += size.y * 0.42
      crown.expandByVector(new Vector3(-size.x * 0.12, 0, -size.z * 0.12))
      this.bodies.set(id, [crown, new Box3(new Vector3(at.x - 0.35, at.y, at.z - 0.35), new Vector3(at.x + 0.35, crown.min.y, at.z + 0.35))])
    }
  }

  /** `x` and `y` run from -1 to 1, as in WebGL. */
  private aim(x: number, y: number, camera: PerspectiveCamera) {
    this.ray.setFromCamera(new Vector2(x, y), camera)
    return this.ray.ray
  }

  plant(x: number, y: number, camera: PerspectiveCamera): PlantId | null {
    const ray = this.aim(x, y, camera), hit = new Vector3()
    let best: PlantId | null = null, least = 40
    const test = (id: PlantId, body: Box3, nearer = 0) => {
      const far = body.containsPoint(ray.origin) || !ray.intersectBox(body, hit) ? Infinity : hit.distanceTo(ray.origin) - nearer
      if (far < least) [best, least] = [id, far]
    }
    for (const { id, box } of this.signs) test(id, box, 1.5) // a board wins from the plant behind and around it
    for (const [id, bodies] of this.bodies) for (const body of bodies) test(id, body)
    return best
  }

  /** The place on the ground, or null for the sky and for places that are too far away. */
  spot(x: number, y: number, camera: PerspectiveCamera): Spot | null {
    const { origin, direction } = this.aim(x, y, camera)
    if (direction.y > -0.02) return null
    let far = 0
    for (let i = 0; i < 6; i++) far = (origin.y - Math.max(0, ground(origin.x + direction.x * far, origin.z + direction.z * far))) / -direction.y
    return far > 0 && far < 45 ? [origin.x + direction.x * far, origin.z + direction.z * far] : null
  }
}
