import type { Plant } from './schema'

export const bhringraj = {
  id: 'bhringraj',
  name: 'Bhringraj',
  botanicalName: 'Eclipta prostrata',
  nameCheck: { acceptedName: 'Eclipta prostrata', author: '(L.) L.', powoId: '1186403-2', checkedOn: '2026-12-29' },
  synonyms: ['Eclipta alba'],
  description: 'A low, spreading plant of damp ground with narrow paired leaves and small white daisy-like heads.',
  area: 'water',
  at: [-9.75, -2.9],
  footprint: 1,
  view: { lift: 0.12, yaw: 0.9, pitch: 0.5, distance: 2 },
  model: {
    form: 'creeper',
    seed: 103,
    runners: { count: 22, length: 0.85, joints: 7, color: '#7d5a45', radius: 0.005 },
    leavesPerJoint: 2,
    rise: [0.05, 0.2],
    leaf: { outline: 'lance', length: 0.15, width: 0.045, teeth: 5, colors: { base: '#558736', tip: '#82b04e', vein: '#93b56a' } },
    flower: { kind: 'daisy', rays: 26, ray: '#ffffff', disc: '#e9e6b8', size: 0.065, on: 'tips', share: 0.95, stalk: { length: 0.07, color: '#6f8a48' } },
  },
} as const satisfies Plant
