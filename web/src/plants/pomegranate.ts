import type { Plant } from './schema'

export const pomegranate = {
  id: 'pomegranate',
  name: 'Pomegranate',
  botanicalName: 'Punica granatum',
  nameCheck: { acceptedName: 'Punica granatum', author: 'L.', powoId: '554129-1', checkedOn: '2026-12-29' },
  synonyms: [],
  description: 'A shrub or small tree with narrow glossy leaves, scarlet crinkled flowers and red fruit with a crown.',
  area: 'grove',
  at: [-8.7, -8],
  footprint: 1.4,
  view: { lift: 1.5, yaw: 0.75, pitch: 0.05, distance: 5.4 },
  model: {
    form: 'shrub',
    seed: 155,
    trunks: { count: 4, height: 2.5, radius: 0.045, lean: 0.35 },
    branching: { levels: 3, children: 3, spread: 0.6, lift: 0.05, crook: 0.17 },
    bark: { color: '#8a7660', style: 'rough' },
    arrangement: 'pairs',
    leaf: { outline: 'lance', length: 0.12, width: 0.042, colors: { base: '#3b7a2c', tip: '#74a83e', vein: '#b0b05c' }, gloss: true },
    flower: { kind: 'tube', tube: '#d8321a', petal: '#ff3b1f', petals: 6, flare: 0.8, size: 0.12, on: 'tips', share: 0.4 },
    fruit: { kind: 'crowned', color: '#c9392c', blush: '#e2673a', size: 0.17, on: 'nodes', share: 0.025, hang: true, stalk: { length: 0.05, color: '#7a6a48' } },
  },
} as const satisfies Plant
