import type { Plant } from './schema'

export const punarnava = {
  id: 'punarnava',
  name: 'Punarnava',
  botanicalName: 'Boerhavia diffusa',
  nameCheck: { acceptedName: 'Boerhavia diffusa', author: 'L.', powoId: '326899-2', checkedOn: '2026-12-29' },
  synonyms: [],
  description: 'Flat, spreading reddish stems with unequal rounded leaves and tiny pink flowers.',
  area: 'dry',
  at: [7.4, 6.95],
  footprint: 1.2,
  view: { lift: 0.08, yaw: 0.5, pitch: 0.62, distance: 2.3 },
  model: {
    form: 'creeper',
    seed: 123,
    runners: { count: 15, length: 1.15, joints: 8, color: '#a34b44', radius: 0.007 },
    leavesPerJoint: 2,
    rise: [0, 0.03],
    leaf: { outline: 'ovate', length: 0.095, width: 0.08, colors: { base: '#4d7d38', tip: '#86a85a', vein: '#b88a80' }, droop: 0.1 },
    flower: { kind: 'open', petals: 5, open: 0.8, petalWidth: 0.42, petal: '#e2388a', throat: '#f7a6cc', center: '#ffd6e6', size: 0.036, on: 'tips', share: 1, perSite: 5, spread: 1.1, stalk: { length: 0.1, color: '#b0605a' } },
  },
} as const satisfies Plant
