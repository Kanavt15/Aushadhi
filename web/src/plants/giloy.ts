import type { Plant } from './schema'

export const giloy = {
  id: 'giloy',
  name: 'Giloy',
  botanicalName: 'Tinospora cordifolia',
  nameCheck: { acceptedName: 'Tinospora cordifolia', author: '(Willd.) Hook.f. & Thomson', powoId: '907828-1', checkedOn: '2026-12-29' },
  synonyms: ['Menispermum cordifolium'],
  description: 'A climber with heart-shaped leaves and long, thread-like aerial roots that hang down.',
  area: 'pergola',
  at: [-2.9, -12.3],
  footprint: 0.8,
  view: { lift: 2.1, yaw: 0.3, pitch: 0.03, distance: 5.6 },
  model: {
    form: 'climber',
    seed: 141,
    side: 'left',
    stem: { color: '#8f8a68', radius: 0.02 },
    vines: 6,
    leavesPerJoint: 3,
    aerialRoots: { count: 34, length: [0.6, 1.7], color: '#b8a87e' },
    leaf: { outline: 'heart', length: 0.17, width: 0.16, colors: { base: '#3f7f2c', tip: '#74ad42', vein: '#b9d88c' }, droop: 0.4 },
  },
} as const satisfies Plant
