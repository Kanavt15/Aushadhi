import type { Plant } from './schema'

export const aloeVera = {
  id: 'aloe-vera',
  name: 'Aloe vera',
  botanicalName: 'Aloe vera',
  nameCheck: { acceptedName: 'Aloe vera', author: '(L.) Burm.f.', powoId: '530017-1', checkedOn: '2026-12-29' },
  synonyms: ['Aloe barbadensis'],
  description: 'A succulent rosette that stores water in thick leaves edged with small teeth.',
  area: 'dry',
  at: [5.6, 10.2],
  footprint: 1.9,
  view: { lift: 0.42, yaw: 0.45, pitch: 0.3, distance: 4 },
  model: {
    form: 'rosette',
    seed: 9,
    rosettes: [
      { offset: [0, 0], scale: 1.25 },
      { offset: [1.15, 0.5], scale: 0.85 },
      { offset: [-1.05, 0.65], scale: 0.9 },
      { offset: [0.35, 1.35], scale: 0.7 },
      { offset: [-0.5, -1.1], scale: 0.8 },
    ],
    leaf: { perRosette: 20, color: '#7fae86', toothColor: '#e9d9a2' },
  },
} as const satisfies Plant
