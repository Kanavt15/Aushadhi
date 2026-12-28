import type { Plant } from './schema'

export const brahmi = {
  id: 'brahmi',
  name: 'Brahmi',
  botanicalName: 'Bacopa monnieri',
  nameCheck: { acceptedName: 'Bacopa monnieri', author: '(L.) Wettst.', powoId: '1072674-2', checkedOn: '2026-12-29' },
  synonyms: ['Moniera cuneifolia'],
  description: 'A creeper of wet ground with small, fleshy, paired leaves and tiny pale flowers.',
  area: 'water',
  at: [-9.75, 2.1],
  footprint: 1,
  view: { lift: 0.08, yaw: -0.5, pitch: 0.55, distance: 1.9 },
  model: {
    form: 'creeper',
    seed: 101,
    runners: { count: 46, length: 0.85, joints: 13, color: '#8a9a55', radius: 0.005 },
    leavesPerJoint: 4,
    rise: [0.02, 0.1],
    leaf: { outline: 'spoon', length: 0.062, width: 0.036, colors: { base: '#5f8a35', tip: '#86b04c', vein: '#9dbf6a' }, droop: 0.15 },
    flower: { kind: 'open', petals: 5, open: 1.1, petalWidth: 0.34, petal: '#f1edfb', throat: '#cfd6a0', center: '#b9a7dc', size: 0.05, on: 'tips', share: 0.4, stalk: { length: 0.05, color: '#8fa85a' } },
  },
} as const satisfies Plant
