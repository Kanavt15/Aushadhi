import type { Plant } from './schema'

export const mehndi = {
  id: 'mehndi',
  name: 'Mehndi',
  botanicalName: 'Lawsonia inermis',
  nameCheck: { acceptedName: 'Lawsonia inermis', author: 'L.', powoId: '553638-1', checkedOn: '2026-12-29' },
  synonyms: ['Lawsonia alba'],
  description: 'A many-branched shrub with small paired leaves and airy clusters of cream flowers.',
  area: 'dry',
  at: [12.4, 3.2],
  footprint: 1.3,
  view: { lift: 1.1, yaw: 0.6, pitch: 0.12, distance: 4.2 },
  model: {
    form: 'shrub',
    seed: 125,
    trunks: { count: 6, height: 1.75, radius: 0.026, lean: 0.4 },
    branching: { levels: 3, children: 3, spread: 0.5, lift: 0.08, crook: 0.14 },
    bark: { color: '#9a8a70', style: 'smooth' },
    arrangement: 'pairs',
    leavesPerJoint: 4,
    leaf: { outline: 'lance', length: 0.1, width: 0.046, colors: { base: '#4b7a30', tip: '#7ea648', vein: '#9dbb6d' }, droop: 0.2 },
    flower: { kind: 'open', petals: 4, open: 1, petalWidth: 0.4, petal: '#fbf3cf', throat: '#e9e0a4', center: '#d9b25a', size: 0.055, on: 'tips', share: 0.35, perSite: 20, spike: 0.22, stalk: { length: 0.06, color: '#a8b070' } },
  },
} as const satisfies Plant
