import type { Plant } from './schema'

export const kalmegh = {
  id: 'kalmegh',
  name: 'Kalmegh',
  botanicalName: 'Andrographis paniculata',
  nameCheck: { acceptedName: 'Andrographis paniculata', author: '(Burm.f.) Wall. ex Nees', powoId: '45226-1', checkedOn: '2026-12-29' },
  synonyms: ['Justicia paniculata'],
  description: 'An upright herb with square stems, narrow paired leaves, and small white flowers marked with purple.',
  area: 'shade',
  at: [-10.2, 4.9],
  footprint: 1,
  view: { lift: 0.42, yaw: 0.9, pitch: 0.2, distance: 2.2 },
  model: {
    form: 'herb',
    seed: 114,
    stems: { count: 26, height: [0.55, 0.85], lean: 0.42, radius: 0.007, color: '#5d7d38', joints: 11, spacing: 0.26 },
    arrangement: 'pairs',
    leaf: { outline: 'lance', length: 0.12, width: 0.03, colors: { base: '#2f6a2a', tip: '#548c38', vein: '#86ad60' } },
    flower: { kind: 'lipped', petal: '#ffffff', mark: '#8c2f86', size: 0.042, on: 'tips', share: 1, perSite: 7, spread: 1, stalk: { length: 0.09, color: '#6c8a45' } },
  },
} as const satisfies Plant
