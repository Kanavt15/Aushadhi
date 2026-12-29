import { useEffect, useRef } from 'react'
import { pathX, POND_RADIUS, RING, SPOKES } from '../garden/world/ground'
import { PLANTS, PLANTS_BY_AREA, type PlantId } from '../plants'
import type { Area } from '../plants/schema'
import { useStore } from '../store'
import { visit } from './view'

/** Metres from the middle to the edge of the map. */
const HALF = 22
const at = (angle: number, r: number) => `${(Math.sin(angle) * r).toFixed(2)} ${(Math.cos(angle) * r).toFixed(2)}`
const ring = `M${Array.from({ length: 72 }, (_, i) => {
  const a = (i / 72) * Math.PI * 2
  return at(a, RING.radius + 0.35 * Math.sin(a * 5))
}).join('L')}Z`
const spokes = SPOKES.map(a => `M${at(a, 9.3)}L${at(a, RING.radius)}`).join('')
const south = `M${Array.from({ length: 9 }, (_, i) => 9.6 + i * 1.6).map(z => `${pathX(z).toFixed(2)} ${z}`).join('L')}`
/** Where the name of each part of the garden is written: on the grass outside the ring. */
const AREAS: Record<Area, [x: number, z: number, from?: 'start' | 'end']> = {
  water: [-21.2, 1.5, 'start'], shade: [-14.5, 15.2], dry: [15.5, 14], kitchen: [21.2, -1.5, 'end'], pergola: [0, -18.6], grove: [-14.5, -17.5],
}

/** The garden from above, with the visitor on it. North is up, away from the entrance. */
export function GardenMap({ names = false }: { /** Writes the name beside each plant; there is room for that only on the large map. */ names?: boolean }) {
  const { garden, plant, near, hovered, walking, compared } = useStore()
  const you = useRef<SVGGElement>(null)
  useEffect(() => {
    if (!garden) return
    // The visitor moves in every frame, so the marker is moved without React.
    let request = 0
    const follow = () => {
      request = requestAnimationFrame(follow)
      const { x, z, yaw } = garden.where(), edge = HALF - 1.2, far = Math.max(1, Math.hypot(x, z) / edge)
      you.current?.setAttribute('transform', `translate(${(x / far).toFixed(2)} ${(z / far).toFixed(2)}) rotate(${((-yaw * 180) / Math.PI).toFixed(1)})`)
    }
    follow()
    return () => cancelAnimationFrame(request)
  }, [garden])

  /** A finger is wider than a dot, so the nearest plant is meant. */
  const choose = (e: React.MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width - 0.5) * HALF * 2, z = ((e.clientY - box.top) / box.height - 0.5) * HALF * 2
    const [first] = PLANTS.map(p => ({ id: p.id as PlantId, far: Math.hypot(p.at[0] - x, p.at[1] - z) })).sort((a, b) => a.far - b.far)
    if (first!.far < 1.6) visit(first!.id)
    else if (walking) garden?.walkTo([x, z])
  }
  const chosen = new Set([plant, near, hovered, ...compared])
  return (
    <svg className="map" viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`} onClick={choose} role="group" aria-label="Map of the garden">
      <path className="map-path" d={ring + spokes + south} />
      <circle className="map-pond" r={POND_RADIUS} />
      <path className="map-stones" d="M0 3.500V9.500" />
      <path className="map-altar" d="M-1.400 -3.300H1.400L3.300 -1.400V1.400L1.400 3.300H-1.400L-3.300 1.400V-1.400Z" />
      {!names && PLANTS_BY_AREA.map(({ area, name }) => {
        const [x, z, from = 'middle'] = AREAS[area]
        return <text key={area} className="map-area" textAnchor={from} x={x} y={z}>{name.split(' ').map((w, i) => <tspan key={w} x={x} dy={i ? '1.05em' : 0}>{w}</tspan>)}</text>
      })}
      {PLANTS.map(({ id, name, at: [x, z] }) => (
        <g key={id} className={chosen.has(id) ? 'map-plant chosen' : 'map-plant'} {...(names && {
          role: 'button', tabIndex: 0, 'aria-label': name,
          onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), visit(id)),
        })}>
          <circle cx={x} cy={z} r={chosen.has(id) ? 0.95 : 0.55} />
          {names && <Name name={name} x={x} z={z} />}
        </g>
      ))}
      {plant && !names && <Label id={plant} />}
      <g ref={you} className="map-you"><path d="M0 -1.900L1.250 1.300L0 .6L-1.250 1.300Z" /></g>
    </svg>
  )
}

/** Names stand on the side away from the pond, except where that side is taken. */
const INWARD = new Set(['Sarpagandha', 'Punarnava', 'Sadaphuli']), ABOVE_OR_BELOW = new Set(['Turmeric', 'Aloe vera', 'Tulsi', 'Lotus', 'Giloy', 'Shatavari'])
function Name({ name, x, z }: { name: string; x: number; z: number }) {
  if (ABOVE_OR_BELOW.has(name)) return <text x={x} y={z + (z < 0 || name === 'Lotus' ? -1 : 1.9)} textAnchor="middle">{name}</text>
  const left = x < 0 !== INWARD.has(name)
  return <text x={x + (left ? -0.85 : 0.85)} y={z + 0.45} textAnchor={left ? 'end' : 'start'}>{name}</text>
}
function Label({ id }: { id: PlantId }) {
  const { name, at: [x, z] } = PLANTS.find(p => p.id === id)!
  return <text className="map-label" textAnchor="middle" x={Math.max(-15, Math.min(15, x))} y={z + (z > 14 ? -1.7 : 2.9)}>{name}</text>
}
