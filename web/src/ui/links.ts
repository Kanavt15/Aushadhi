import type { PlantId } from '../plants'

/** Addresses inside the site, which GitHub Pages serves from a folder. */
const at = (path: string) => import.meta.env.BASE_URL + path
export const links = {
  garden: at(''),
  plants: at('plants/'),
  sources: at('sources/'),
  results: at('evals/'),
  plant: (id: PlantId) => at(`plants/${id}/`),
  inGarden: (id: PlantId, then?: 'ask' | 'walk') => at(`?plant=${id}${then ? `&${then}=1` : ''}`),
  /** The list of plants, with this one in the check of risks. */
  check: (id: PlantId) => at(`plants/#check=${id}`),
  /** Opens the garden and asks. A browser does not send what follows the #, so the question reaches no server. */
  question: (question: string, plant?: PlantId) => `${location.origin}${at('')}#${new URLSearchParams({ ask: question, ...(plant && { about: plant }) })}`,
  real: (id: PlantId, n: number) => at(`real/${id}-${n}.webp`),
  photo: (id: PlantId, kind: '' | '-root' | '-small' = '') => at(`photos/${id}${kind}.webp`),
}
