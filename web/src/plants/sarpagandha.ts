import type { Plant } from './schema'

export const sarpagandha = {
  id: 'sarpagandha',
  name: 'Sarpagandha',
  botanicalName: 'Rauvolfia serpentina',
  nameCheck: { acceptedName: 'Rauvolfia serpentina', author: '(L.) Benth. ex Kurz', powoId: '81648-1', checkedOn: '2026-12-29' },
  synonyms: ['Ophioxylon serpentinum'],
  description: 'A small shrub with leaves in whorls and heads of white flowers on red stalks. Its roots are long and twisting.',
  area: 'shade',
  at: [-8.6, 7],
  footprint: 1,
  view: { lift: 0.42, yaw: -0.55, pitch: 0.22, distance: 2.4 },
  model: {
    form: 'herb',
    seed: 112,
    stems: { count: 9, height: [0.55, 0.8], lean: 0.45, radius: 0.011, color: '#8a7a52', joints: 7, bare: 0.15, spacing: 0.16 },
    arrangement: 'whorls',
    leafAngle: [0.05, 0.35],
    leaf: { outline: 'lance', length: 0.2, width: 0.085, colors: { base: '#2f6427', tip: '#578f38', vein: '#9dbb74' }, gloss: true },
    flower: { kind: 'tube', tube: '#d8485a', petal: '#ffffff', petals: 5, flare: 0.1, size: 0.05, on: 'tips', share: 1, perSite: 22, spread: 1, stalk: { length: 0.085, color: '#c8202e' } },
    root: { kind: 'taproot', skin: '#a98a5e', count: 4, length: 1.05, thickness: 0.036, wander: 0.5, spread: 0.55 },
  },
} as const satisfies Plant
