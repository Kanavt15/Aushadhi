import type { Plant } from './schema'

export const bael = {
  id: 'bael',
  name: 'Bael',
  botanicalName: 'Aegle marmelos',
  nameCheck: { acceptedName: 'Aegle marmelos', author: '(L.) Corrêa', powoId: '770819-1', checkedOn: '2026-12-29' },
  synonyms: ['Crateva marmelos'],
  description: 'A spiny tree with leaves in threes and large, round fruit with a hard shell.',
  area: 'grove',
  at: [8, -16.6],
  footprint: 1.3,
  view: { lift: 4, yaw: -0.3, pitch: 0, distance: 10.5 },
  model: {
    form: 'tree',
    seed: 153,
    trunks: { count: 1, height: 5.9, radius: 0.19, lean: 0.35 },
    branching: { levels: 4, children: 3, spread: 0.72, lift: 0.06, crook: 0.2 },
    bark: { color: '#8f8472', style: 'rough' },
    arrangement: 'scattered',
    leavesPerJoint: 2,
    leaf: { outline: 'ovate', compound: { kind: 'three' }, spray: { count: 6, style: 'twig' }, length: 0.85, width: 0.85, colors: { base: '#4a8030', tip: '#84b04a', vein: '#93a562' } },
    fruit: { kind: 'ball', color: '#b9bd5a', blush: '#cfc66c', size: 0.36, on: 'tips', share: 0.3, hang: true, stalk: { length: 0.4, color: '#7a6a48' } },
    spines: { color: '#a08a5c', length: 0.16, paired: false },
  },
} as const satisfies Plant
