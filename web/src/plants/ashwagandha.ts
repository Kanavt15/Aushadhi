import type { Plant } from './schema'

export const ashwagandha = {
  id: 'ashwagandha',
  name: 'Ashwagandha',
  botanicalName: 'Withania somnifera',
  nameCheck: { acceptedName: 'Withania somnifera', author: '(L.) Dunal', powoId: '821709-1', checkedOn: '2026-12-29' },
  synonyms: ['Physalis somnifera'],
  description: 'A grey-green shrub whose red berries sit inside papery husks. The main root is long and pale.',
  area: 'dry',
  at: [8.2, 9.2],
  footprint: 1.1,
  view: { lift: 0.55, yaw: 0.5, pitch: 0.18, distance: 2.7 },
  model: {
    form: 'shrub',
    seed: 121,
    trunks: { count: 5, height: 0.85, radius: 0.017, lean: 0.5 },
    branching: { levels: 2, children: 3, spread: 0.6, lift: 0.08, crook: 0.16 },
    bark: { color: '#8c8a66', style: 'smooth' },
    arrangement: 'spiral',
    leavesPerJoint: 2,
    leaf: { outline: 'ovate', length: 0.13, width: 0.085, colors: { base: '#5f7a4a', tip: '#8da56c', vein: '#b7c69a' }, droop: 0.6 },
    fruit: { kind: 'lantern', husk: '#e0c98a', berry: '#e0220f', size: 0.062, on: 'nodes', share: 0.5, hang: true, spread: 0.35, stalk: { length: 0.025, color: '#93a063' } },
    root: { kind: 'taproot', skin: '#d2bb8c', count: 3, length: 1.15, thickness: 0.05, wander: 0.13, spread: 0.4 },
  },
} as const satisfies Plant
