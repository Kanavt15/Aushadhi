import type { Plant } from './schema'

export const tulsi = {
  id: 'tulsi',
  name: 'Tulsi',
  botanicalName: 'Ocimum tenuiflorum',
  nameCheck: { acceptedName: 'Ocimum tenuiflorum', author: 'L.', powoId: '453130-1', checkedOn: '2026-12-29' },
  synonyms: ['Ocimum sanctum'],
  description: 'A mint-family shrub: square stems, toothed leaves in crossed pairs, and purple flower spikes.',
  area: 'kitchen',
  at: [0, 0],
  base: 2.2,
  footprint: 0,
  view: { lift: 0.55, yaw: -0.42, pitch: 0.1, distance: 4.4 },
  model: {
    form: 'herb',
    seed: 5,
    stems: { count: 46, height: [1.05, 1.4], lean: 0.85, radius: 0.014, color: '#5d4a3a', joints: 18 },
    arrangement: 'pairs',
    leafAngle: [0.25, 0.7],
    leaf: { outline: 'ovate', teeth: 9, length: 0.2, width: 0.14, colors: { base: '#4d6b2c', tip: '#7c9c43', vein: '#b7c787' }, droop: 0.4 },
    flower: { kind: 'bract', color: '#8d50a8', accent: '#cfa3dd', size: 0.042, on: 'tips', share: 1, perSite: 36, spike: 0.29 },
  },
} as const satisfies Plant
