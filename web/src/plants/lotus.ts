import type { Plant } from './schema'

export const lotus = {
  id: 'lotus',
  name: 'Lotus',
  botanicalName: 'Nelumbo nucifera',
  nameCheck: null,
  synonyms: [],
  description: 'Rooted in mud under water. Its leaves shed water because their surface is covered in microscopic waxy bumps.',
  view: { at: [-3.75, 0.35, 4.6], yaw: -0.45, pitch: 0.28, distance: 3.4 },
  model: {
    form: 'aquatic',
    seed: 12,
    pads: { count: 96, distance: [4, 8], size: [0.26, 0.62], color: '#5c8a3c' },
    mainFlower: { at: [-3.75, 4.6], scale: 1.5 },
    petal: { outer: '#f7a9c4', middle: '#fb8fb6', inner: '#ffb9d0' },
  },
} as const satisfies Plant
