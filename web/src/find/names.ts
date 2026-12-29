import { plantById, PLANTS, type PlantId } from '../plants'
import { namesOf } from '../plants/names'

/** As typed, but without capitals, so that "fenugreek", "Methi" and "मेथी" are all found. */
const plain = (text: string) => text.toLowerCase().normalize('NFC').trim()
const names = (id: PlantId) => [plantById(id).name, plantById(id).botanicalName, ...Object.values(namesOf(id)).flat()].map(plain)

export const matches = (id: PlantId, text: string) => names(id).some(name => name.includes(plain(text)))

/** Plants with a word that begins like this, for suggestions while someone types. */
export function plantsLike(text: string): PlantId[] {
  const typed = plain(text)
  if (typed.length < 2) return []
  return PLANTS.filter(p => names(p.id).some(name => name.split(/[\s-]+/).some(word => word.startsWith(typed)))).map(p => p.id)
}
