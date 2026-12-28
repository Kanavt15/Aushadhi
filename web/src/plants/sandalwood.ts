import type { Plant } from './schema'

export const sandalwood = {
  id: 'sandalwood',
  name: 'Sandalwood',
  botanicalName: 'Santalum album',
  nameCheck: { acceptedName: 'Santalum album', author: 'L.', powoId: '780592-1', checkedOn: '2026-12-29' },
  synonyms: ['Sirium myrtifolium'],
  description: 'A small evergreen tree with slender drooping branches, paired leaves and small maroon flowers.',
  area: 'grove',
  at: [14, -9.6],
  footprint: 1.2,
  view: { lift: 3.2, yaw: -0.55, pitch: 0, distance: 9.5 },
  model: {
    form: 'tree',
    seed: 154,
    trunks: { count: 1, height: 5.6, radius: 0.15, lean: 0.35 },
    branching: { levels: 4, children: 3, spread: 0.72, lift: -0.09, crook: 0.13 },
    bark: { color: '#5b4636', style: 'rough' },
    arrangement: 'scattered',
    leavesPerJoint: 2,
    leaf: { outline: 'ovate', spray: { count: 8, style: 'twig' }, length: 0.75, width: 0.62, colors: { base: '#3f6b3a', tip: '#75985a', vein: '#8f8f62' }, droop: 1 },
    flower: { kind: 'open', petals: 4, open: 1.1, petalWidth: 0.42, petal: '#9c1c3e', throat: '#a8324a', center: '#e0b060', size: 0.12, on: 'nodes', share: 0.5, perSite: 5, spread: 1, stalk: { length: 0.08, color: '#8a7a50' } },
  },
} as const satisfies Plant
