import type { Plant } from './schema'

export const shatavari = {
  id: 'shatavari',
  name: 'Shatavari',
  botanicalName: 'Asparagus racemosus',
  nameCheck: { acceptedName: 'Asparagus racemosus', author: 'Willd.', powoId: '531271-1', checkedOn: '2026-12-29' },
  synonyms: [],
  description: 'A climber with fine, needle-like foliage above a bundle of finger-shaped tuberous roots.',
  area: 'pergola',
  at: [2.9, -12.3],
  footprint: 0.8,
  view: { lift: 2.1, yaw: -0.3, pitch: 0.03, distance: 5.6 },
  model: {
    form: 'climber',
    seed: 142,
    side: 'right',
    stem: { color: '#7d8a4e', radius: 0.01 },
    vines: 8,
    leavesPerJoint: 4,
    leaf: { outline: 'needle', length: 0.2, width: 0.17, colors: { base: '#4f8a3a', tip: '#8dbb62', vein: '#8dbb62' }, droop: 0.3 },
    flower: { kind: 'open', petals: 6, open: 1.1, petalWidth: 0.24, petal: '#ffffff', throat: '#f3f1dc', center: '#e6c25a', size: 0.03, on: 'tips', share: 0.7, perSite: 6, spread: 1.2, stalk: { length: 0.07, color: '#9bb070' } },
    root: { kind: 'bundle', skin: '#e3d6b4', count: 24, length: 0.95, thickness: 0.04 },
  },
} as const satisfies Plant
