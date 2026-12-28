import type { Plant } from './schema'

export const mandukaparni = {
  id: 'mandukaparni',
  name: 'Mandukaparni',
  botanicalName: 'Centella asiatica',
  nameCheck: { acceptedName: 'Centella asiatica', author: '(L.) Urb.', powoId: '1197718-2', checkedOn: '2026-12-29' },
  synonyms: ['Hydrocotyle asiatica'],
  description: 'A creeper with round, kidney-shaped leaves held up on thin stalks along its runners.',
  area: 'water',
  at: [-9.95, -0.35],
  footprint: 1,
  view: { lift: 0.08, yaw: -0.2, pitch: 0.6, distance: 2.1 },
  model: {
    form: 'creeper',
    seed: 102,
    runners: { count: 26, length: 1, joints: 8, color: '#a8745a', radius: 0.005 },
    leavesPerJoint: 1,
    rise: [0.06, 0.17],
    leaf: { outline: 'kidney', length: 0.125, width: 0.14, teeth: 13, colors: { base: '#4f8a2e', tip: '#7db248', vein: '#a9cf78' }, droop: 0.1 },
  },
} as const satisfies Plant
