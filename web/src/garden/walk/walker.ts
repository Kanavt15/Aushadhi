import { Euler, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import type { Spot } from '../../plants/schema'
import { smooth } from '../core/math'
import { floor, step } from './floor'
import { EYE, type Facing } from './stands'

/** Metres a second. */
const PACE = 2.3, RUN = 4.6
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed)

interface Trip {
  points: Spot[]
  next: number
  /** Where to look at the end. */
  then: Facing | null
  arrived: () => void
  /** Seconds without coming nearer. */
  stuck: number
}

/** A visitor on foot: where they stand, where they look, and how they get about. It knows nothing about plants. */
export class Walker {
  at: Spot = [0, 15.6]
  yaw = 0
  pitch = 0.04
  /** Moving at all, whoever asked for it. */
  moving = false
  private height = floor(0, 15.6)
  private readonly look: Facing = { yaw: 0, pitch: 0.04 }
  private readonly speed = { x: 0, z: 0 }
  private readonly push = { forward: 0, side: 0, turn: 0, run: false }
  private trip: Trip | null = null
  /** Seconds since the visitor last turned their head. */
  private sinceLook = 9
  private stride = 0
  /** 0 is the orbit camera, 1 is the walker's eyes. */
  private mix = 0

  constructor(private readonly calm: boolean) {}

  /** Puts the visitor somewhere at once. The place must be free. */
  stand(at: Spot, { yaw, pitch }: Facing) {
    this.trip = null
    this.at = at
    this.height = floor(...this.at)
    this.yaw = this.look.yaw = yaw
    this.pitch = this.look.pitch = pitch
    this.speed.x = this.speed.z = 0
  }

  /** -1 to 1 each way. It stays until it is changed, like a held key or a stick. */
  steer(forward: number, side: number, run = false) {
    Object.assign(this.push, { forward: clamp(forward, -1, 1), side: clamp(side, -1, 1), run })
    if (forward || side) this.trip = null
  }
  /** Turns the head for as long as a key is held. */
  turning(way: number) {
    this.push.turn = way
  }

  glance(yaw: number, pitch: number) {
    this.look.yaw += yaw
    this.look.pitch = clamp(this.look.pitch + pitch, -1.2, 1.2)
    this.sinceLook = 0
  }
  face({ yaw, pitch }: Facing) {
    this.look.yaw = this.yaw + turn(yaw - this.yaw)
    this.look.pitch = pitch
  }

  /** Follows a route. With reduced motion the visitor is there at once. */
  go(points: Spot[], then: Facing | null, arrived: () => void = () => {}) {
    if (this.calm) {
      this.stand(points.at(-1)!, then ?? { yaw: this.yaw, pitch: this.pitch })
      arrived()
    } else this.trip = { points, next: 0, then, arrived, stuck: 0 }
  }
  stop() {
    this.trip = null
  }

  update(dt: number) {
    const { push, look, speed } = this
    this.sinceLook += dt
    look.yaw += push.turn * 1.7 * dt
    let wantX = 0, wantZ = 0
    if (push.forward || push.side) {
      const pace = push.run ? RUN : PACE, by = pace / Math.max(1, Math.hypot(push.forward, push.side))
      wantX = (-Math.sin(this.yaw) * push.forward + Math.cos(this.yaw) * push.side) * by
      wantZ = (-Math.cos(this.yaw) * push.forward - Math.sin(this.yaw) * push.side) * by
    } else if (this.trip) [wantX, wantZ] = this.follow(this.trip, dt)
    const k = ease(dt, 8)
    speed.x += (wantX - speed.x) * k
    speed.z += (wantZ - speed.z) * k
    const pace = Math.hypot(speed.x, speed.z)
    this.moving = pace > 0.05
    if (this.moving) this.at = step(this.at, this.at[0] + speed.x * dt, this.at[1] + speed.z * dt)
    this.height += (floor(...this.at) - this.height) * ease(dt, 7)
    this.stride += pace * dt
    this.yaw += (look.yaw - this.yaw) * ease(dt, this.sinceLook < 1 ? 18 : 3.2)
    this.pitch += (look.pitch - this.pitch) * ease(dt, this.sinceLook < 1 ? 18 : 3.2)
  }

  private follow(trip: Trip, dt: number): Spot {
    const { points } = trip, last = points.length - 1, [x, z] = this.at
    const away = (p: Spot) => Math.hypot(p[0] - x, p[1] - z)
    // Aiming a little ahead rounds the corners.
    while (trip.next < last && away(points[trip.next]!) < 0.9) trip.next++
    const goal = points[trip.next]!, far = away(goal), slow = Math.hypot(this.speed.x, this.speed.z) < 0.15
    trip.stuck = slow ? trip.stuck + dt : 0
    if ((trip.next === last && far < 0.12) || trip.stuck > 1.5) {
      this.trip = null
      if (trip.then) this.face(trip.then)
      trip.arrived()
      return [0, 0]
    }
    const toX = (goal[0] - x) / far, toZ = (goal[1] - z) / far
    // Look where the path leads, unless the visitor has just looked elsewhere.
    if (this.sinceLook > 2.5 && far > 0.4) this.face({ yaw: Math.atan2(-toX, -toZ), pitch: 0.06 })
    const pace = trip.next === last ? Math.min(PACE, far * 2.2 + 0.25) : PACE
    return [toX * pace, toZ * pace]
  }

  private readonly eye = new Vector3()
  private readonly head = new Quaternion()
  private readonly angles = new Euler(0, 0, 0, 'YXZ')

  /** Where the eyes are. A step lifts them a little. */
  get eyes() {
    const bob = this.calm ? 0 : Math.abs(Math.sin(this.stride * 2.1)) * 0.028 * Math.min(1, Math.hypot(this.speed.x, this.speed.z))
    return this.eye.set(this.at[0], this.height + EYE + bob, this.at[1])
  }

  /** Blends the camera toward the walker's eyes while they are walking, and away again after. */
  apply(camera: PerspectiveCamera, walking: boolean, dt: number) {
    this.mix = this.calm ? +walking : clamp(this.mix + (walking ? dt / 1.5 : -dt / 0.7), 0, 1)
    if (!this.mix) return
    const t = smooth(0, 1, this.mix)
    camera.position.lerp(this.eyes, t)
    camera.quaternion.slerp(this.head.setFromEuler(this.angles.set(-this.pitch, this.yaw, 0)), t)
    // A phone held upright sees little to the sides, so it gets a taller picture.
    camera.fov += ((camera.aspect < 1 ? 72 : 58) - camera.fov) * t
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
