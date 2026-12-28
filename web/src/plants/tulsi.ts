import type { Plant } from './schema'

export const tulsi = {
  id: 'tulsi',
  name: 'Tulsi',
  botanicalName: 'Ocimum tenuiflorum',
  nameCheck: null,
  synonyms: [],
  description: 'A mint-family shrub: square stems, toothed leaves in crossed pairs, and purple flower spikes.',
  view: { at: [0, 2.75, 0], yaw: -0.42, pitch: 0.1, distance: 4.4 },
  model: {
    form: 'herb',
    seed: 5,
    base: [0, 2.2, 0], // on top of the altar
    stems: { count: 46, height: [1.05, 1.4], color: '#5d4a3a' },
    leaf: { length: 0.2, width: 0.15, teeth: 18, baseColor: '#4d6b2c', tipColor: '#7c9c43', veinColor: '#b7c787' },
    spike: { rows: 9, color: '#9a5fb4', accent: '#cfa3dd', glow: '#2c1038' },
  },
} as const satisfies Plant
