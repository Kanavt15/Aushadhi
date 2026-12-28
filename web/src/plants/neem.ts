import type { Plant } from './schema'

export const neem = {
  id: 'neem',
  name: 'Neem',
  botanicalName: 'Azadirachta indica',
  nameCheck: { acceptedName: 'Azadirachta indica', author: 'A.Juss.', powoId: '1213180-2', checkedOn: '2026-12-29' },
  synonyms: ['Melia azadirachta'],
  description: 'An evergreen tree. Each leaf is a feather of many curved, saw-edged leaflets.',
  area: 'grove',
  at: [-15.8, -6.6],
  footprint: 1.2,
  view: { lift: 5, yaw: 0.35, pitch: -0.03, distance: 14.5 },
  model: {
    form: 'tree',
    seed: 11,
    trunks: { count: 1, height: 7.4, radius: 0.3, lean: 0.25 },
    branching: { levels: 4, children: 3, spread: 0.76, lift: 0.08, crook: 0.17 },
    bark: { color: '#6b523b', style: 'rough' },
    arrangement: 'scattered',
    leavesPerJoint: 3,
    leaf: { outline: 'lance', teeth: 6, compound: { kind: 'feather', pairs: 8, curve: 0.22 }, spray: { count: 5, style: 'fan' }, length: 1.05, width: 1.1, colors: { base: '#4b702c', tip: '#83a745', vein: '#6d7a36' } },
  },
} as const satisfies Plant
