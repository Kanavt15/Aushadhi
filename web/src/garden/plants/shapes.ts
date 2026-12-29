import {
  Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry, PlaneGeometry, SphereGeometry, Vector2,
  type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { FlowerSpec, FruitSpec } from '../../plants/schema'
import { blade, tube } from '../core/geometry'
import { vec } from '../core/math'
import { random } from '../core/rng'

/** Colours a shape from one end to the other, so one draw call can hold many colours. */
function tint(g: BufferGeometry, from: string, to = from) {
  const a = new Color(from), b = new Color(to), uv = g.attributes.uv!, colors: number[] = [], c = new Color()
  for (let i = 0; i < uv.count; i++) {
    c.copy(a).lerp(b, uv.getY(i))
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return g
}
const ball = (radius: number, color: string, w = 10, h = 8) => tint(new SphereGeometry(radius, w, h), color)
const rod = (length: number, radius: number, color: string, top = radius) =>
  tint(new CylinderGeometry(top, radius, length, 5, 1).translate(0, length / 2, 0), color)

/** Petals around the axis. `open` is how far each leans out: 0 is closed, 1.57 is flat. */
function ring(count: number, length: number, width: number, open: number, from: string, to: string, options: { droop?: number; turn?: number; wide?: boolean } = {}) {
  return Array.from({ length: count }, (_, i) =>
    tint(blade(length, width, {
      droop: options.droop ?? 0.2, fold: 0.05, rows: 4, cols: 2,
      ...(options.wide && { profile: (t: number) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + Math.pow(t, 1.3) * 0.9)), 0.6) }),
    }), from, to).rotateX(open).rotateY((i / count) * Math.PI * 2 + (options.turn ?? 0)))
}

/** One flower, opening upward along +y, for a size of 1 metre; the plant scales it down. */
export function flowerShape(f: FlowerSpec): BufferGeometry {
  const parts: BufferGeometry[] = []
  switch (f.kind) {
    case 'open':
      parts.push(...ring(f.petals, 0.5, f.petalWidth, f.open, f.throat, f.petal, { wide: true }), ball(0.07, f.center, 5, 3).translate(0, 0.03, 0))
      break
    case 'hibiscus': {
      parts.push(...ring(5, 0.56, 0.52, 1.05, f.throat, f.petal, { wide: true, droop: 0.55 }))
      parts.push(rod(0.72, 0.022, f.column, 0.015).rotateX(0.22))
      const rng = random(1)
      for (let i = 0; i < 34; i++) {
        const y = rng.in(0.36, 0.72), a = rng() * 6.28
        parts.push(ball(0.02, f.anthers, 4, 3).translate(Math.cos(a) * 0.055, y, Math.sin(a) * 0.055).rotateX(0.22))
      }
      break
    }
    case 'daisy':
      parts.push(...ring(f.rays, 0.5, 0.07, 1.45, f.ray, f.ray), ball(0.24, f.disc, 10, 6).scale(1, 0.5, 1))
      break
    case 'lipped':
      // A hood above and a three-lobed lip below, from a short tube
      parts.push(tint(new ConeGeometry(0.12, 0.35, 7).rotateX(Math.PI).translate(0, 0.17, 0), f.petal))
      parts.push(tint(blade(0.5, 0.3, { droop: 0.9, fold: 0.3, rows: 4, cols: 2 }), f.petal).rotateX(-0.35).translate(0, 0.28, -0.05))
      for (const a of [-0.55, 0, 0.55])
        parts.push(tint(blade(0.46, 0.2, { droop: 0.5, rows: 4, cols: 2 }), f.mark, f.petal).rotateX(1.2).rotateY(a).translate(0, 0.28, 0.05))
      break
    case 'ball': {
      parts.push(ball(0.34, f.color, 8, 6))
      const rng = random(2)
      for (let i = 0; i < 70; i++) {
        const y = 1 - (i / 69) * 2, a = i * 2.4
        const spike = tint(new ConeGeometry(0.03, 0.24, 3, 1, true).translate(0, rng.in(0.4, 0.46), 0), f.color)
        spike.rotateZ(-Math.acos(y)).rotateY(a)
        parts.push(spike)
      }
      break
    }
    case 'pea':
      parts.push(tint(blade(0.6, 0.42, { droop: -0.5, rows: 4, cols: 2 }), f.keel, f.petal).rotateX(-0.25))
      for (const s of [-1, 1]) parts.push(tint(blade(0.5, 0.2, { droop: 0.4, rows: 3, cols: 2 }), f.keel, f.petal).rotateX(0.75).rotateY(s * 0.4))
      break
    case 'tube':
      parts.push(rod(0.62, 0.05, f.tube, 0.05 + f.flare * 0.2))
      parts.push(...ring(f.petals, 0.34, 0.24, 1.2 - f.flare * 0.5, f.tube, f.petal, { wide: true }).map(p => p.translate(0, 0.6, 0)))
      break
    case 'bract':
      parts.push(tint(new ConeGeometry(0.35, 1, 5).translate(0, 0.5, 0), f.color, f.accent))
  }
  return mergeGeometries(parts)
}

/** One fruit, hanging or standing along +y, for a size of 1 metre. */
export function fruitShape(f: FruitSpec): BufferGeometry {
  switch (f.kind) {
    case 'lantern': {
      // A papery husk with one side torn open, so the berry inside shows
      const profile = [[0.05, 0], [0.34, 0.12], [0.46, 0.38], [0.36, 0.68], [0.16, 0.9], [0.02, 1.05]].map(p => new Vector2(...(p as [number, number])))
      return mergeGeometries([
        tint(new LatheGeometry(profile, 10, 0.5, 4.7), f.husk),
        ball(0.29, f.berry, 12, 9).translate(0, 0.42, 0),
      ])
    }
    case 'ball': {
      const g = new SphereGeometry(0.5, 18, 12), p = g.attributes.position!
      if (f.ribs) {
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i), k = 1 - 0.1 * Math.pow(Math.abs(Math.cos((Math.atan2(z, x) * f.ribs) / 2)), 8)
          p.setXYZ(i, x * k, p.getY(i) * 0.88, z * k)
        }
        g.computeVertexNormals()
      }
      return tint(g.translate(0, 0.5, 0), f.color, f.blush ?? f.color)
    }
    case 'crowned': {
      const crown = Array.from({ length: 6 }, (_, i) =>
        tint(new ConeGeometry(0.08, 0.26, 4), f.blush).rotateX(0.35).translate(0, 1.06, 0.13).rotateY((i / 6) * 6.283))
      return mergeGeometries([
        tint(new SphereGeometry(0.5, 16, 12).translate(0, 0.5, 0), f.color, f.blush),
        tint(new CylinderGeometry(0.16, 0.12, 0.14, 8).translate(0, 1, 0), f.blush), ...crown,
      ])
    }
    case 'winged':
      return mergeGeometries([
        rod(1, 0.09, f.color),
        ...Array.from({ length: f.wings }, (_, i) =>
          tint(blade(1, 0.5, { droop: 0, fold: 0, rows: 5, cols: 2, profile: t => Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.88)), 0.5) }).translate(0.2, 0, 0), f.color)
            .rotateY((i / f.wings) * 6.283)),
      ])
    case 'pod': {
      const points = Array.from({ length: 8 }, (_, i) => {
        const t = i / 7
        return vec(Math.sin(t * f.bend) * t * 0.5, t * Math.cos(t * f.bend * 0.6), 0)
      })
      return tint(tube(points, points.map((_, i) => 0.045 * Math.sin(Math.PI * (0.18 + (i / 7) * 0.8)) + 0.004), 6), f.color)
    }
    case 'beads':
      return mergeGeometries(Array.from({ length: f.beads }, (_, i) =>
        tint(new SphereGeometry(0.5 / f.beads, 8, 6).scale(1.25, 1.05, 0.5), f.color).translate(Math.sin(i * 0.5) * 0.04, (i + 0.5) / f.beads, 0)))
  }
}

/** A thin stalk from the branch to a flower or fruit of size 1. */
export const stalkShape = (length: number, color: string) => tint(new CylinderGeometry(0.02, 0.026, length, 4, 1).translate(0, length / 2, 0), color)
export const thorn = () => new ConeGeometry(0.09, 1, 4).translate(0, 0.5, 0)
export const drop = () => new SphereGeometry(0.5, 8, 6).scale(0.8, 1.2, 0.8)
export const strip = () => new PlaneGeometry(1, 1, 1, 3)
