import type { Plant } from './schema'

export const guggulu = {
  id: 'guggulu',
  name: 'Guggulu',
  botanicalName: 'Commiphora wightii',
  nameCheck: { acceptedName: 'Commiphora wightii', author: '(Arn.) Bhandari', powoId: '127856-1', checkedOn: '2026-12-29' },
  synonyms: ['Commiphora mukul', 'Balsamodendrum mukul'],
  description: 'A crooked, thorny shrub of dry country with peeling papery bark and drops of golden resin.',
  area: 'dry',
  at: [11.9, 5.5],
  footprint: 1.4,
  view: { lift: 0.75, yaw: 0.55, pitch: 0.14, distance: 3.3 },
  model: {
    form: 'shrub',
    seed: 124,
    trunks: { count: 3, height: 1.7, radius: 0.06, lean: 0.75 },
    branching: { levels: 3, children: 2, spread: 0.95, lift: 0.02, crook: 0.42 },
    bark: { color: '#b39a72', style: 'papery' },
    arrangement: 'spiral',
    leavesPerJoint: 1,
    leaf: { outline: 'spoon', compound: { kind: 'three' }, teeth: 4, length: 0.07, width: 0.06, colors: { base: '#5c7a38', tip: '#8aa553', vein: '#a6b878' } },
    spines: { color: '#6e5a42', length: 0.085, paired: false },
    resin: '#e08a12',
  },
} as const satisfies Plant
