import type { Plant } from './schema'

export const pudina = {
  id: 'pudina',
  name: 'Pudina',
  botanicalName: 'Mentha spicata',
  nameCheck: { acceptedName: 'Mentha spicata', author: 'L.', powoId: '451162-1', checkedOn: '2026-12-29' },
  synonyms: ['Mentha viridis'],
  description: 'Upright stems with crinkled, toothed, paired leaves. It spreads by runners along the ground.',
  area: 'kitchen',
  at: [11.1, 1],
  footprint: 1,
  view: { lift: 0.22, yaw: 0.6, pitch: 0.34, distance: 1.9 },
  model: {
    form: 'herb',
    seed: 131,
    stems: { count: 60, height: [0.26, 0.42], lean: 0.3, radius: 0.006, color: '#6d5a48', joints: 7, spacing: 0.55 },
    arrangement: 'pairs',
    leafAngle: [0, 0.3],
    leaf: { outline: 'ovate', teeth: 11, crinkle: true, length: 0.095, width: 0.062, colors: { base: '#3b7a2c', tip: '#68a942', vein: '#a8d078' }, droop: 0.5 },
  },
} as const satisfies Plant
