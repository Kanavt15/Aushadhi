import { Color, Matrix4, Quaternion, Vector3 } from 'three'

export const UP = new Vector3(0, 1, 0)
const X_AXIS = new Vector3(1, 0, 0)

export const vec = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const color = (c: string) => new Color(c)

/** Eases from 0 to 1 as x goes from a to b, like smoothstep in GLSL. */
export function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Position, rotation and one scale as a matrix, ready for an instanced mesh. */
export const place = (position: Vector3, rotation: Quaternion, scale: number) =>
  new Matrix4().compose(position, rotation, new Vector3(scale, scale, scale))

/** Turns around the vertical axis. */
export const spin = (angle: number) => new Quaternion().setFromAxisAngle(UP, angle)
/** Turns around the vertical axis after leaning forward. */
export const spinTilt = (angle: number, tilt: number) =>
  spin(angle).multiply(new Quaternion().setFromAxisAngle(X_AXIS, tilt))
/** Points something that grows upward along a unit direction instead. */
export const pointAlong = (direction: Vector3) => new Quaternion().setFromUnitVectors(UP, direction)
