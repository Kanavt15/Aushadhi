import type { Plant } from './schema'

export const arjuna = {
  id: 'arjuna',
  name: 'Arjuna',
  botanicalName: 'Terminalia arjuna',
  nameCheck: { acceptedName: 'Terminalia arjuna', author: '(Roxb. ex DC.) Wight & Arn.', powoId: '170962-1', checkedOn: '2026-12-29' },
  synonyms: ['Terminalia cuneata'],
  description: 'A tall tree with smooth, pale, flaking bark, oblong leaves and fruit with five stiff wings.',
  area: 'grove',
  at: [-8, -17],
  footprint: 1.6,
  view: { lift: 5.4, yaw: 0.3, pitch: -0.03, distance: 14.5 },
  model: {
    form: 'tree',
    seed: 152,
    trunks: { count: 1, height: 8.6, radius: 0.34, lean: 0.2 },
    branching: { levels: 4, children: 3, spread: 0.68, lift: 0.06, crook: 0.14 },
    bark: { color: '#cdbfae', style: 'flaky' },
    arrangement: 'scattered',
    leavesPerJoint: 3,
    leaf: { outline: 'oblong', spray: { count: 7, style: 'twig' }, length: 1, width: 0.9, colors: { base: '#4a7a34', tip: '#7ea352', vein: '#a3ac6c' } },
    fruit: { kind: 'winged', wings: 5, color: '#a5703c', size: 0.34, on: 'tips', share: 0.8, perSite: 3, spread: 0.9, stalk: { length: 0.7, color: '#8a7a50' } },
  },
} as const satisfies Plant
