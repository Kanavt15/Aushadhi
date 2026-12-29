import { PerspectiveCamera, Vector3 } from 'three'
import type { CameraView } from '../../plants/schema'
import { smooth } from '../core/math'
import { NO_REFLECTION } from '../core/stage'
import { ground } from '../world/ground'
import type { Cover, View } from './split'

export interface Pose {
  at: Vector3
  yaw: number
  pitch: number
  distance: number
}
export const HOME: Pose = { at: new Vector3(0, 1.75, 0), yaw: -0.1, pitch: 0.115, distance: 17.5 }
const OPENING: Pose = { at: HOME.at, yaw: -0.5, pitch: 0.3, distance: 27 }

/** The pose for looking at a plant that starts at `origin`. */
export const poseFor = (origin: Vector3, { lift, yaw, pitch, distance }: CameraView): Pose =>
  ({ at: origin.clone().setY(origin.y + lift), yaw, pitch, distance })
const pose = (p: Pose): Pose => ({ ...p, at: p.at.clone() })
/** How much of the picture is seen from top to bottom, in degrees. */
const ANGLE = 40
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))

/** An orbit camera that eases toward a goal, so every move glides, whoever asked for it. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(ANGLE, 1, 0.1, 400)
  private readonly now: Pose
  private readonly goal = pose(HOME)
  private close = false // looking at one plant
  private clock = 0
  private touchedAt = -9
  /** What the panels cover now, easing toward what they will cover. */
  private readonly covered: Cover = { left: 0, bottom: 0 }
  private cover: Cover = { left: 0, bottom: 0 }
  private width = 1
  private height = 1
  private view: View | null = null

  constructor(private readonly calm: boolean) {
    this.now = pose(calm ? HOME : OPENING)
    this.camera.layers.enable(NO_REFLECTION)
  }

  /** Glides to a plant, or home when given null. */
  flyTo(view: Pose | null) {
    const { at, yaw, pitch, distance } = view ?? HOME
    Object.assign(this.goal, { yaw, pitch, distance })
    this.goal.at.copy(at)
    this.close = view !== null
    this.touchedAt = -9
  }

  orbit(yaw: number, pitch: number) {
    this.goal.yaw += yaw
    this.goal.pitch = clamp(this.goal.pitch + pitch, -0.12, 1.25)
    this.touchedAt = this.clock
  }

  zoom(factor: number) {
    this.goal.distance = clamp(this.goal.distance * factor, this.close ? 1.8 : 6, 27)
    this.touchedAt = this.clock
  }

  /** Starts where another camera is, so that a second view glides away from the first. */
  startFrom(other: CameraRig) {
    Object.assign(this.now, pose(other.now))
  }

  /** Starts where a visitor on foot stands, so that a flight begins at their eyes. */
  startAt(eyes: Vector3, yaw: number, pitch: number) {
    const distance = 3, flat = Math.cos(pitch) * distance
    Object.assign(this.now, { yaw, pitch, distance })
    this.now.at.set(eyes.x - Math.sin(yaw) * flat, eyes.y - Math.sin(pitch) * distance, eyes.z - Math.cos(yaw) * flat)
  }

  /** Moves the middle of the picture to the part that no panel covers. */
  setCover(cover: Cover) {
    this.cover = cover
  }

  /** `view` is this camera's strip of the picture when plants are shown side by side. */
  setSize(width: number, height: number, view: View | null = null) {
    this.view = view
    this.width = view?.width ?? width
    this.height = height
    this.camera.aspect = this.width / height
    this.camera.updateProjectionMatrix()
  }

  update(dt: number) {
    const { now, goal, camera, width, height, calm } = this
    this.clock += dt
    // Exponential easing gives the same motion at any frame rate. The opening move is slower.
    const k = 1 - Math.exp(-dt * (this.clock < 6 && !this.close ? 1.1 : 2.4))
    const still = calm || this.clock - this.touchedAt < 4
    const drift = still ? 0 : Math.sin(this.clock * 0.12) * (this.close ? 0.12 : 0.16)
    now.at.lerp(goal.at, k)
    now.yaw += (goal.yaw + drift - now.yaw) * k
    now.pitch += (goal.pitch - now.pitch) * k
    now.distance += (goal.distance - now.distance) * k

    this.covered.left += (this.cover.left - this.covered.left) * k
    this.covered.bottom += (this.cover.bottom - this.covered.bottom) * k
    const { left, bottom } = this.covered

    // A narrow picture shows less to the sides, so stand further back.
    const portrait = this.view?.back ?? clamp(1.25 / ((width - left) / height), 1, 1.75) * (1 + (0.8 * bottom) / height)
    const distance = now.distance * portrait, flat = Math.cos(now.pitch)
    camera.position.set(
      now.at.x + Math.sin(now.yaw) * flat * distance,
      now.at.y + Math.sin(now.pitch) * distance,
      now.at.z + Math.cos(now.yaw) * flat * distance,
    )
    const { x, y, z } = camera.position
    camera.position.y = Math.max(y, Math.max(0, ground(x, z)) + 0.55) // stay above ground and water

    camera.fov = ANGLE // a visitor on foot sees wider, and shares this camera
    if (this.view) camera.setViewOffset(width, height, -this.view.shiftX, -this.view.shiftY, width, height)
    else camera.setViewOffset(width, height, -left / 2, bottom / 2, width, height)
    camera.lookAt(now.at)
    camera.updateMatrixWorld()
  }

  private readonly sunPoint = new Vector3()
  private readonly forward = new Vector3()

  /** Where the sun is on screen (0 to 1) and how visible it is. */
  sunOnScreen(sun: Vector3) {
    const p = this.sunPoint.copy(sun).multiplyScalar(200).add(this.camera.position).project(this.camera)
    const ahead = sun.dot(this.camera.getWorldDirection(this.forward)) > 0
    return {
      x: p.x * 0.5 + 0.5,
      y: p.y * 0.5 + 0.5,
      visible: ahead ? smooth(1.7, 0.9, Math.max(Math.abs(p.x), Math.abs(p.y))) : 0,
    }
  }
}
