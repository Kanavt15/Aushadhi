import type { Plant } from './schema'

export const lotus = {
  id: 'lotus',
  name: 'Lotus',
  botanicalName: 'Nelumbo nucifera',
  nameCheck: { acceptedName: 'Nelumbo nucifera', author: 'Gaertn.', powoId: '605422-1', checkedOn: '2026-12-29' },
  synonyms: ['Nelumbium speciosum'],
  description: 'Rooted in mud under water. Round leaves float or stand above the surface, with large pink flowers and a flat-topped seed pod.',
  area: 'water',
  at: [-3.75, 4.6],
  base: 0,
  footprint: 0,
  view: { lift: 0.35, yaw: -0.45, pitch: 0.28, distance: 3.4 },
  model: {
    form: 'aquatic',
    seed: 12,
    pads: { count: 96, distance: [4, 8], size: [0.26, 0.62], color: '#5c8a3c' },
    petal: { outer: '#f7a9c4', middle: '#fb8fb6', inner: '#ffb9d0' },
    pods: [[0.75, 0.35], [-0.6, 0.7], [0.5, -0.7]],
  },
} as const satisfies Plant
