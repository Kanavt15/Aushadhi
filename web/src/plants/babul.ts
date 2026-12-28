import type { Plant } from './schema'

export const babul = {
  id: 'babul',
  name: 'Babul',
  botanicalName: 'Vachellia nilotica',
  nameCheck: { acceptedName: 'Vachellia nilotica', author: '(L.) P.J.H.Hurter & Mabb.', powoId: '77089275-1', checkedOn: '2026-12-29' },
  synonyms: ['Acacia nilotica', 'Acacia arabica'],
  description: 'A thorny tree with fine feathery leaves, yellow ball flowers, beaded pods and pairs of pale spines.',
  area: 'dry',
  at: [16.6, 8.6],
  footprint: 1.2,
  view: { lift: 3.8, yaw: 0.35, pitch: 0.01, distance: 10.5 },
  model: {
    form: 'tree',
    seed: 126,
    trunks: { count: 1, height: 5.4, radius: 0.17, lean: 0.4 },
    branching: { levels: 4, children: 3, spread: 0.85, lift: 0.03, crook: 0.24 },
    bark: { color: '#3d3026', style: 'rough' },
    arrangement: 'scattered',
    leavesPerJoint: 2,
    leaf: { outline: 'oblong', compound: { kind: 'twice', pairs: 6 }, spray: { count: 5, style: 'fan' }, length: 0.55, width: 0.6, colors: { base: '#4f7434', tip: '#7f9f4a', vein: '#8a9a5a' } },
    flower: { kind: 'ball', color: '#ffc400', size: 0.17, on: 'nodes', share: 0.5, perSite: 2, stalk: { length: 0.1, color: '#9aa25a' } },
    fruit: { kind: 'beads', beads: 8, color: '#a7a98c', size: 0.42, on: 'nodes', share: 0.14, hang: true, spread: 0.2 },
    spines: { color: '#efe7d2', length: 0.11, paired: true },
  },
} as const satisfies Plant
