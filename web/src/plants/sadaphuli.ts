import type { Plant } from './schema'

export const sadaphuli = {
  id: 'sadaphuli',
  name: 'Sadaphuli',
  botanicalName: 'Catharanthus roseus',
  nameCheck: { acceptedName: 'Catharanthus roseus', author: '(L.) G.Don', powoId: '77880-1', checkedOn: '2026-12-29' },
  synonyms: ['Vinca rosea', 'Lochnera rosea'],
  description: 'Glossy oval leaves and flat pink flowers with five petals and a darker eye.',
  area: 'kitchen',
  at: [9.95, -4.4],
  footprint: 1,
  view: { lift: 0.3, yaw: 0.5, pitch: 0.3, distance: 2 },
  model: {
    form: 'herb',
    seed: 134,
    stems: { count: 30, height: [0.38, 0.56], lean: 0.42, radius: 0.007, color: '#7a6a4a', joints: 8, spacing: 0.34 },
    arrangement: 'pairs',
    leafAngle: [0.1, 0.4],
    leaf: { outline: 'oblong', length: 0.095, width: 0.044, colors: { base: '#24602a', tip: '#3f8a3a', vein: '#c4dcae' }, gloss: true },
    flower: { kind: 'open', petals: 5, open: 1.45, petalWidth: 0.46, petal: '#ee7cb4', throat: '#c2185b', center: '#fff2a8', size: 0.09, on: 'tips', share: 1, perSite: 2, spread: 0.8, stalk: { length: 0.03, color: '#8aa562' } },
  },
} as const satisfies Plant
