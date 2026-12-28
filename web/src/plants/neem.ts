import type { Plant } from './schema'

export const neem = {
  id: 'neem',
  name: 'Neem',
  botanicalName: 'Azadirachta indica',
  nameCheck: null,
  synonyms: [],
  description: 'A hardy evergreen of dry country. Each leaf is a feather of many curved, saw-edged leaflets.',
  view: { at: [-12.2, 4.6, -5.4], yaw: 0.25, pitch: -0.02, distance: 13 },
  model: {
    form: 'tree',
    varieties: [
      { seed: 11, height: 7.4 },
      { seed: 24, height: 8.2 },
      { seed: 35, height: 6.6 },
    ],
    trees: [
      { at: [-12.6, -5.4], variety: 0, scale: 1 }, // the one the camera flies to
      { at: [13.6, -8.5], variety: 1, scale: 1 },
      { at: [-19, -15], variety: 2, scale: 1.25 },
      { at: [21.5, -17], variety: 0, scale: 1.2 },
      { at: [-25, 1], variety: 1, scale: 1.1 },
      { at: [25, 2], variety: 2, scale: 1.2 },
      { at: [-3.5, -33], variety: 2, scale: 1.1 },
      { at: [-9, -29], variety: 0, scale: 1.3 },
      { at: [-20, 15], variety: 2, scale: 1 },
      { at: [20, 17], variety: 1, scale: 1 },
      { at: [34, -26], variety: 1, scale: 1.4 },
      { at: [-34, -22], variety: 1, scale: 1.4 },
    ],
    barkColor: '#6b523b',
    leaflet: { hue: [74, 98], saturation: [48, 64], lightness: [29, 45], stalk: '#6d7a36' },
  },
} as const satisfies Plant
