import type { Plant } from './schema'

export const ginger = {
  id: 'ginger',
  name: 'Ginger',
  botanicalName: 'Zingiber officinale',
  nameCheck: { acceptedName: 'Zingiber officinale', author: 'Roscoe', powoId: '798372-1', checkedOn: '2026-12-29' },
  synonyms: ['Amomum zingiber'],
  description: 'Reed-like stems with two neat rows of narrow leaves, rising from a pale, knobbly rhizome.',
  area: 'shade',
  at: [-8.2, 9.5],
  footprint: 1.2,
  view: { lift: 0.55, yaw: -0.5, pitch: 0.14, distance: 3.2 },
  model: {
    form: 'herb',
    seed: 111,
    stems: { count: 15, height: [0.75, 1.1], lean: 0.28, radius: 0.013, color: '#7fa04a', joints: 11, bare: 0.18, spacing: 0.42 },
    arrangement: 'two-rows',
    leafAngle: [0.35, 0.5],
    leaf: { outline: 'lance', length: 0.36, width: 0.062, colors: { base: '#5a9233', tip: '#8dbb4a', vein: '#a5c66f' }, droop: 0.3, gloss: true },
    root: { kind: 'rhizome', skin: '#cdb07a', flesh: '#f0dc8c', length: 1, thickness: 0.09, knobbly: 1.15 },
  },
} as const satisfies Plant
