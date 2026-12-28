import type { Plant } from './schema'

export const methi = {
  id: 'methi',
  name: 'Methi',
  botanicalName: 'Trigonella foenum-graecum',
  nameCheck: { acceptedName: 'Trigonella foenum-graecum', author: 'L.', powoId: '523957-1', checkedOn: '2026-12-29' },
  synonyms: [],
  description: 'A small herb with leaves in threes and long, thin, slightly curved pods.',
  area: 'kitchen',
  at: [11.2, -1.1],
  footprint: 1,
  view: { lift: 0.25, yaw: 0.6, pitch: 0.26, distance: 2 },
  model: {
    form: 'herb',
    seed: 132,
    stems: { count: 42, height: [0.35, 0.52], lean: 0.32, radius: 0.005, color: '#8aa85a', joints: 7, spacing: 0.5 },
    arrangement: 'spiral',
    leafAngle: [0.2, 0.5],
    leaf: { outline: 'spoon', compound: { kind: 'three' }, length: 0.115, width: 0.115, colors: { base: '#5a9238', tip: '#8cbc58', vein: '#b4d488' }, droop: 0.3 },
    flower: { kind: 'pea', petal: '#fdf3c2', keel: '#f2e39a', size: 0.035, on: 'tips', share: 0.6, perSite: 2 },
    fruit: { kind: 'pod', bend: 0.7, color: '#a9ad4c', size: 0.17, on: 'nodes', share: 0.32, spread: 0.5 },
  },
} as const satisfies Plant
