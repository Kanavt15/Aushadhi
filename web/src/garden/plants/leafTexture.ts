import type { LeafSpec, Outline } from '../../plants/schema'
import { paint } from '../core/geometry'
import { random, type Rng } from '../core/rng'

type C = CanvasRenderingContext2D

/** Half the width of a leaf, from 0 at the stalk to 1 at the tip. */
const WIDTH: Record<Exclude<Outline, 'heart' | 'kidney' | 'needle'>, (t: number) => number> = {
  ovate: t => Math.sin(Math.PI * Math.pow(t, 0.72)),
  lance: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 1.15),
  oblong: t => Math.pow(Math.sin(Math.PI * t), 0.45),
  spoon: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.7)), 0.8),
}

/** One simple leaf, drawn upward from (0, 0). `curve` bends it to one side, like a sickle. */
function simpleLeaf(c: C, spec: LeafSpec, length: number, width: number, curve = 0) {
  const { outline, teeth = 0, colors, crinkle } = spec
  const bend = (t: number) => curve * length * t * t
  const fill = c.createLinearGradient(0, 0, 0, -length)
  fill.addColorStop(0, colors.base)
  fill.addColorStop(1, colors.tip)
  c.fillStyle = fill
  c.strokeStyle = colors.vein
  c.lineCap = 'round'

  if (outline === 'needle') {
    c.strokeStyle = fill
    c.lineWidth = Math.max(2, width * 0.03)
    for (let i = 0; i < 26; i++) {
      const y = -length * (0.04 + (i / 26) * 0.8), side = i % 2 ? 1 : -1, reach = width * 0.5 * (1 - (i / 26) * 0.45)
      c.beginPath()
      c.moveTo(0, y)
      c.quadraticCurveTo(side * reach * 0.5, y - length * 0.03, side * reach, y - length * 0.15)
      c.stroke()
    }
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, -length * 0.96)
    c.stroke()
    return
  }

  let stalk = 0 // where the blade joins its stalk, as a share of the length
  c.beginPath()
  if (outline === 'heart') {
    stalk = 0.17
    const w = width / 2
    c.moveTo(0, -length * stalk)
    c.bezierCurveTo(w * 0.25, length * 0.03, w, -length * 0.02, w, -length * 0.36)
    c.bezierCurveTo(w, -length * 0.62, w * 0.25, -length * 0.84, 0, -length)
    c.bezierCurveTo(-w * 0.25, -length * 0.84, -w, -length * 0.62, -w, -length * 0.36)
    c.bezierCurveTo(-w, -length * 0.02, -w * 0.25, length * 0.03, 0, -length * stalk)
  } else if (outline === 'kidney') {
    stalk = 0.4
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2 // from the notch, around, and back to it
      const notch = 1 - 0.72 * Math.exp(-Math.pow(Math.min(a, Math.PI * 2 - a) / 0.32, 2))
      const r = notch * (1 - 0.05 * Math.abs(Math.sin(a * teeth)))
      c.lineTo(Math.sin(a) * r * width * 0.5, -length * 0.5 + Math.cos(a) * r * length * 0.49)
    }
  } else {
    const half = WIDTH[outline], steps = teeth ? teeth * 2 : 24
    c.moveTo(0, 0)
    for (const side of [1, -1])
      for (let i = 0; i <= steps; i++) {
        const t = (side > 0 ? i : steps - i) / steps
        c.lineTo(bend(t) + (side * half(t) * width * (teeth && i % 2 ? 0.44 : 0.5)), -t * length)
      }
  }
  c.closePath()
  c.fill()

  // Midrib, then side veins (or veins that fan out, for round leaves)
  c.lineWidth = Math.max(1.5, width * 0.035)
  c.beginPath()
  c.moveTo(0, 0)
  c.quadraticCurveTo(bend(0.5) * 0.6, -length * 0.5, bend(0.94), -length * 0.94)
  if (outline !== 'kidney') c.stroke()
  c.lineWidth = Math.max(1, width * 0.014)
  if (outline === 'kidney' || outline === 'heart') {
    const reach = outline === 'kidney' ? 0.45 : 0.5
    for (let i = -3; i <= 3; i++) {
      const a = i * (outline === 'kidney' ? 0.72 : 0.42)
      c.beginPath()
      c.moveTo(0, -length * stalk)
      c.lineTo(Math.sin(a) * width * reach * 0.86, -length * (stalk + 0.08) - Math.cos(a) * length * reach * 0.86)
      c.stroke()
    }
    c.lineWidth = Math.max(2, width * 0.045)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, -length * stalk)
    c.stroke()
  } else if (width > 14) {
    const half = WIDTH[outline], n = 7
    for (let i = 1; i < n; i++)
      for (const side of [-1, 1]) {
        const t = i / n, reach = half(Math.min(1, t + 0.1)) * width * 0.4
        c.beginPath()
        c.moveTo(bend(t), -t * length * 0.95)
        c.quadraticCurveTo(bend(t) + side * reach * 0.5, -t * length - length * 0.03, bend(t) + side * reach, -t * length - length * 0.1)
        c.stroke()
        if (!crinkle) continue
        c.save() // dark hollows beside each vein
        c.globalAlpha = 0.28
        c.strokeStyle = '#16240c'
        c.lineWidth *= 3
        c.translate(0, length * 0.03)
        c.stroke()
        c.restore()
      }
  }
}

/** A whole leaf, which may be made of leaflets. */
function wholeLeaf(c: C, spec: LeafSpec, length: number, width: number, rng: Rng) {
  const { compound, colors } = spec
  if (!compound) return simpleLeaf(c, spec, length, width)
  const at = (x: number, y: number, angle: number, draw: () => void) => {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    draw()
    c.restore()
  }
  const line = (to: number, thick: number) => {
    c.strokeStyle = colors.vein
    c.lineWidth = thick
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, -to)
    c.stroke()
  }
  if (compound.kind === 'three') {
    line(length * 0.42, width * 0.03)
    at(0, -length * 0.42, 0, () => simpleLeaf(c, spec, length * 0.57, width * 0.42))
    for (const side of [-1, 1]) at(0, -length * 0.4, side * 1.15, () => simpleLeaf(c, spec, length * 0.48, width * 0.38))
    return
  }
  const pairs = compound.pairs ?? 6
  line(length * 0.94, width * 0.02)
  for (let i = 1; i <= pairs; i++)
    for (const side of [-1, 1]) {
      const t = i / (pairs + 0.6), size = width * 0.5 * (1 - 0.35 * Math.abs(t - 0.45)) * rng.in(0.92, 1.08)
      at(0, -length * t, side * (1.2 - t * 0.35), () => {
        if (compound.kind === 'twice') {
          line(size, 1.2)
          c.fillStyle = i % 2 ? colors.base : colors.tip
          for (let k = 1; k < 13; k++)
            for (const s of [-1, 1]) c.fillRect(s > 0 ? 0 : -size * 0.17, (-size * k) / 13, size * 0.17, size * 0.05)
        } else {
          simpleLeaf(c, spec, size, Math.min(size * 0.42, (length / pairs) * 0.85), side * (compound.curve ?? 0))
        }
      })
    }
  if (compound.kind === 'feather') at(0, -length * 0.93, 0, () => simpleLeaf(c, spec, length * 0.13, width * 0.12))
}

/** Multiplies a #rrggbb colour. */
export const brighten = (hex: string, by: number) =>
  '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by)).toString(16).padStart(2, '0')).join('')

/** Paints the card for a plant: one leaf, or a spray of them for trees. */
export function leafTexture(spec: LeafSpec) {
  const rng = random(3), { spray } = spec
  return paint(spray ? 512 : 256, (c, s) => {
    c.translate(s / 2, s * 0.985)
    if (!spray) return wholeLeaf(c, spec, s * 0.96, s * 0.94, rng)
    // Lighter and darker leaves. Not with canvas `filter`: that gives every stroke its own full-size layer,
    // which took more than 10 GB of graphics memory for the 30 plants.
    const vary = (): LeafSpec => {
      const by = rng.in(0.82, 1.18), { base, tip, vein } = spec.colors
      return { ...spec, colors: { base: brighten(base, by), tip: brighten(tip, by), vein: brighten(vein, by) } }
    }
    if (spray.style === 'fan') {
      for (let i = 0; i < spray.count; i++) {
        c.save()
        c.rotate((i - (spray.count - 1) / 2) * (1.85 / spray.count) + rng.in(-0.06, 0.06))
        const varied = vary(), length = s * rng.in(0.74, 0.92)
        wholeLeaf(c, varied, length, length * 0.36, rng)
        c.restore()
      }
      return
    }
    c.strokeStyle = spec.colors.vein
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(0, -s * 0.72)
    c.stroke()
    for (let i = 0; i < spray.count; i++) {
      const t = (i + 0.6) / spray.count, side = i % 2 ? 1 : -1, last = i === spray.count - 1
      c.save()
      c.translate(0, -s * 0.72 * t)
      c.rotate(last ? 0 : side * rng.in(0.75, 1.05))
      const varied = vary(), length = s * 0.36
      wholeLeaf(c, varied, length, length * Math.min(1.1, spec.compound ? 1.1 : (WIDTH_SHARE[spec.outline] ?? 0.45)), rng)
      c.restore()
    }
  })
}

/** Leaf width as a share of its length, for leaves painted along a twig. */
const WIDTH_SHARE: Partial<Record<Outline, number>> = { ovate: 0.55, lance: 0.34, oblong: 0.42, spoon: 0.5 }
