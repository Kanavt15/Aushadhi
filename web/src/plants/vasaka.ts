import type { Plant } from './schema'

export const vasaka = {
  id: 'vasaka',
  name: 'Vasaka',
  botanicalName: 'Justicia adhatoda',
  nameCheck: { acceptedName: 'Justicia adhatoda', author: 'L.', powoId: '50237-1', checkedOn: '2026-12-29' },
  synonyms: ['Adhatoda vasica', 'Adhatoda zeylanica'],
  description: 'A dense shrub with large lance-shaped leaves and white two-lipped flowers in short spikes.',
  area: 'shade',
  at: [-11, 6.9],
  footprint: 1.3,
  view: { lift: 0.95, yaw: -0.6, pitch: 0.12, distance: 4.4 },
  model: {
    form: 'shrub',
    seed: 113,
    trunks: { count: 6, height: 1.55, radius: 0.028, lean: 0.4 },
    branching: { levels: 2, children: 3, spread: 0.55, lift: 0.1, crook: 0.12 },
    bark: { color: '#8d8a68', style: 'smooth' },
    arrangement: 'pairs',
    leaf: { outline: 'lance', length: 0.27, width: 0.1, colors: { base: '#35682a', tip: '#5f9440', vein: '#a8c888' }, droop: 0.6 },
    flower: { kind: 'lipped', petal: '#ffffff', mark: '#c59ab8', size: 0.085, on: 'tips', share: 0.8, perSite: 9, spike: 0.2 },
  },
} as const satisfies Plant
