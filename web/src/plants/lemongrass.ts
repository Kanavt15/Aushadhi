import type { Plant } from './schema'

export const lemongrass = {
  id: 'lemongrass',
  name: 'Lemongrass',
  botanicalName: 'Cymbopogon citratus',
  nameCheck: { acceptedName: 'Cymbopogon citratus', author: '(DC.) Stapf', powoId: '396896-1', checkedOn: '2026-12-29' },
  synonyms: ['Andropogon citratus'],
  description: 'A dense clump of long, narrow, arching blades.',
  area: 'kitchen',
  at: [12.2, -3.4],
  footprint: 1.4,
  view: { lift: 0.55, yaw: 0.5, pitch: 0.16, distance: 3.6 },
  model: {
    form: 'grass',
    seed: 133,
    blades: 520,
    length: [0.95, 1.5],
    width: 0.021,
    color: '#8fae4e',
  },
} as const satisfies Plant
