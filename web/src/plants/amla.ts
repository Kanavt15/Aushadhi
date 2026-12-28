import type { Plant } from './schema'

export const amla = {
  id: 'amla',
  name: 'Amla',
  botanicalName: 'Phyllanthus emblica',
  nameCheck: { acceptedName: 'Phyllanthus emblica', author: 'L.', powoId: '353838-1', checkedOn: '2026-12-29' },
  synonyms: ['Emblica officinalis'],
  description: 'A tree with feathery twigs of tiny leaves and round, ribbed, pale-green fruit.',
  area: 'grove',
  at: [-12.4, -12.6],
  footprint: 1.2,
  view: { lift: 4, yaw: 0.95, pitch: 0, distance: 10.5 },
  model: {
    form: 'tree',
    seed: 151,
    trunks: { count: 1, height: 5.8, radius: 0.18, lean: 0.4 },
    branching: { levels: 4, children: 3, spread: 0.8, lift: 0.05, crook: 0.2 },
    bark: { color: '#8b7f70', style: 'flaky' },
    arrangement: 'scattered',
    leavesPerJoint: 2,
    leaf: { outline: 'oblong', compound: { kind: 'feather', pairs: 17 }, spray: { count: 5, style: 'fan' }, length: 0.75, width: 0.8, colors: { base: '#5d8c34', tip: '#93b954', vein: '#8a8a4c' } },
    fruit: { kind: 'ball', ribs: 6, color: '#dcec9a', blush: '#ecf7b8', size: 0.22, on: 'tips', share: 0.8, perSite: 3, spread: 0.9, stalk: { length: 0.5, color: '#7d8a4a' } },
  },
} as const satisfies Plant
