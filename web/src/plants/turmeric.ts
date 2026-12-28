import type { Plant } from './schema'

export const turmeric = {
  id: 'turmeric',
  name: 'Turmeric',
  botanicalName: 'Curcuma longa',
  nameCheck: { acceptedName: 'Curcuma longa', author: 'L.', powoId: '796451-1', checkedOn: '2026-12-29' },
  synonyms: ['Curcuma domestica'],
  description: 'A ginger relative with broad pleated leaves around a pale flower cone. Underground it grows a bright orange rhizome.',
  area: 'shade',
  at: [-5.8, 10.4],
  footprint: 1.9,
  view: { lift: 0.65, yaw: -0.5, pitch: 0.2, distance: 4.6 },
  model: {
    form: 'clump',
    seed: 8,
    shoots: [[0, 0], [0.75, -0.4], [-0.75, -0.35], [0.2, 0.8], [-0.95, 0.6], [1.1, 0.65]],
    leaf: { perShoot: 11, length: 1.25, width: 0.36, droop: 0.95, color: '#7fa53a' },
    flower: { bracts: 26, lower: '#cfe0a0', middle: '#fbe3da', upper: '#ef9dbb' },
    root: { kind: 'rhizome', skin: '#b5803c', flesh: '#ff8a00', length: 0.95, thickness: 0.085, knobbly: 0.7 },
  },
} as const satisfies Plant
