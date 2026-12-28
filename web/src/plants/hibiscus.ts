import type { Plant } from './schema'

export const hibiscus = {
  id: 'hibiscus',
  name: 'Hibiscus',
  botanicalName: 'Hibiscus rosa-sinensis',
  nameCheck: { acceptedName: 'Hibiscus × rosa-sinensis', author: 'L.', powoId: '560756-1', checkedOn: '2026-12-29' },
  synonyms: [],
  description: 'A leafy shrub with large red flowers, each with a long central column.',
  area: 'kitchen',
  at: [10.3, -7],
  footprint: 1.4,
  view: { lift: 1.2, yaw: 0.35, pitch: 0.1, distance: 4.2 },
  model: {
    form: 'shrub',
    seed: 135,
    trunks: { count: 6, height: 1.6, radius: 0.027, lean: 0.42 },
    branching: { levels: 2, children: 3, spread: 0.55, lift: 0.08, crook: 0.14 },
    bark: { color: '#85745a', style: 'smooth' },
    arrangement: 'spiral',
    leavesPerJoint: 3,
    leaf: { outline: 'ovate', teeth: 7, length: 0.15, width: 0.1, colors: { base: '#225c26', tip: '#3f8a36', vein: '#8cbc6c' }, gloss: true, droop: 0.6 },
    flower: { kind: 'hibiscus', petal: '#e3122a', throat: '#7a0618', column: '#ff5a5f', anthers: '#ffd23a', size: 0.27, on: 'tips', share: 0.42 },
  },
} as const satisfies Plant
