import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Quaternion, SRGBColorSpace, type Vector3 } from 'three'
import { UP, vec } from './math'

export function geometry(positions: number[], index: number[], normals: number[] | null, uv?: number[]) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  if (uv) g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  if (normals) g.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  else g.computeVertexNormals()
  return g
}

/** Sweeps a ring along points. Used for trunks, branches and stems. */
export function tube(points: Vector3[], radii: number[], sides = 7) {
  const P: number[] = [], N: number[] = [], I: number[] = [], uv: number[] = []
  const turn = new Quaternion(), direction = vec(0, 0, 0), p = vec(0, 0, 0)
  points.forEach((centre, i) => {
    direction.subVectors(points[Math.min(i + 1, points.length - 1)]!, points[Math.max(i - 1, 0)]!).normalize()
    turn.setFromUnitVectors(UP, direction)
    const radius = radii[i]!
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * 6.2832
      p.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(turn)
      N.push(p.x, p.y, p.z)
      P.push(centre.x + p.x * radius, centre.y + p.y * radius, centre.z + p.z * radius)
      uv.push(k / sides, i / points.length)
    }
  })
  const w = sides + 1
  for (let i = 0; i < points.length - 1; i++)
    for (let k = 0; k < sides; k++) {
      const a = i * w + k
      I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
    }
  return geometry(P, I, N, uv)
}

export interface BladeShape {
  /** How far the tip bends over, in radians. */
  droop?: number
  /** Depth of the fold along the midrib. */
  fold?: number
  /** Width along the length, from 0 at the base to 1 at the tip. */
  profile?: (t: number) => number
  rows?: number
  cols?: number
}

/** A bent blade, folded at the midrib and drooping toward the tip. Used for leaves and petals. */
export function blade(length: number, width: number, shape: BladeShape = {}) {
  const { droop = 0.3, fold = 0.15, profile = t => Math.sin(Math.PI * Math.pow(t, 0.75)), rows = 8, cols = 4 } = shape
  const P: number[] = [], uv: number[] = [], I: number[] = []
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, half = (Math.max(profile(t), 0.004) * width) / 2, bend = droop * t
    for (let k = 0; k <= cols; k++) {
      const s = (k / cols) * 2 - 1
      P.push(s * half, length * t * Math.cos(bend), length * t * Math.sin(bend) - fold * width * (1 - Math.abs(s)) * profile(t))
      uv.push(k / cols, t)
    }
  }
  const w = cols + 1
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < cols; k++) {
      const a = i * w + k
      I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  return geometry(P, I, null, uv)
}

/** Draws a square texture with the 2D canvas, so the garden needs no image files. */
export function paint(size: number, draw: (c: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
