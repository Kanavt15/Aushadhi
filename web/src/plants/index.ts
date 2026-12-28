import { aloeVera } from './aloe-vera'
import { amla } from './amla'
import { arjuna } from './arjuna'
import { ashwagandha } from './ashwagandha'
import { babul } from './babul'
import { bael } from './bael'
import { bhringraj } from './bhringraj'
import { brahmi } from './brahmi'
import { giloy } from './giloy'
import { ginger } from './ginger'
import { guggulu } from './guggulu'
import { hibiscus } from './hibiscus'
import { kalmegh } from './kalmegh'
import { lemongrass } from './lemongrass'
import { lotus } from './lotus'
import { mandukaparni } from './mandukaparni'
import { mehndi } from './mehndi'
import { methi } from './methi'
import { mulethi } from './mulethi'
import { neem } from './neem'
import { pomegranate } from './pomegranate'
import { pudina } from './pudina'
import { punarnava } from './punarnava'
import { sadaphuli } from './sadaphuli'
import { sandalwood } from './sandalwood'
import { sarpagandha } from './sarpagandha'
import { shatavari } from './shatavari'
import { tulsi } from './tulsi'
import { turmeric } from './turmeric'
import { vasaka } from './vasaka'
import { AREAS, type Area, type Plant } from './schema'

/** Every plant in the garden. */
export const PLANTS = [
  tulsi,
  neem,
  ashwagandha,
  aloeVera,
  turmeric,
  ginger,
  brahmi,
  amla,
  giloy,
  shatavari,
  pudina,
  lemongrass,
  methi,
  sarpagandha,
  arjuna,
  vasaka,
  kalmegh,
  bael,
  mulethi,
  sandalwood,
  mehndi,
  bhringraj,
  mandukaparni,
  guggulu,
  punarnava,
  lotus,
  sadaphuli,
  pomegranate,
  babul,
  hibiscus,
] as const satisfies readonly Plant[]

export type PlantId = (typeof PLANTS)[number]['id']

export const AREA_NAMES: Record<Area, string> = {
  water: 'Water’s edge',
  shade: 'Shade',
  dry: 'Dry ground',
  kitchen: 'Kitchen beds',
  pergola: 'Pergola',
  grove: 'Tree grove',
}
export const PLANTS_BY_AREA = AREAS.map(area => ({ area, name: AREA_NAMES[area], plants: PLANTS.filter(p => p.area === area) }))

const byId = new Map<string, Plant>(PLANTS.map(p => [p.id, p]))
export const plantById = (id: PlantId): Plant => byId.get(id)!
/** Checks an id that came from outside, such as a link or an answer from the API. */
export const isPlantId = (id: unknown): id is PlantId => typeof id === 'string' && byId.has(id)
