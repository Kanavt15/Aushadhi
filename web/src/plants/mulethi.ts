import type { Plant } from './schema'

export const mulethi = {
  id: 'mulethi',
  name: 'Mulethi',
  botanicalName: 'Glycyrrhiza glabra',
  nameCheck: { acceptedName: 'Glycyrrhiza glabra', author: 'L.', powoId: '496941-1', checkedOn: '2026-12-29' },
  synonyms: ['Liquiritia officinalis'],
  description: 'Feather-shaped leaves and upright clusters of lilac pea flowers above long, spreading roots.',
  area: 'dry',
  at: [10.2, 7.7],
  footprint: 1.2,
  view: { lift: 0.6, yaw: 0.5, pitch: 0.2, distance: 3 },
  model: {
    form: 'herb',
    seed: 122,
    stems: { count: 13, height: [0.85, 1.15], lean: 0.4, radius: 0.01, color: '#7a8a4c', joints: 9, bare: 0.12, spacing: 0.3 },
    arrangement: 'spiral',
    leafAngle: [0.2, 0.45],
    leaf: { outline: 'ovate', compound: { kind: 'feather', pairs: 6 }, length: 0.28, width: 0.19, colors: { base: '#4c7a34', tip: '#7ba24c', vein: '#8fae62' }, droop: 0.4 },
    flower: { kind: 'pea', petal: '#b493e0', keel: '#efe6fb', size: 0.036, on: 'tips', share: 1, perSite: 34, spike: 0.24 },
    root: { kind: 'taproot', skin: '#8a5a30', count: 6, length: 1.35, thickness: 0.032, wander: 0.2, spread: 1.35 },
  },
} as const satisfies Plant
