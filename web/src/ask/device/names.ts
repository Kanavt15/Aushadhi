import names from '../../../../data/plants.json'
import { plantById, type PlantId } from '../../plants'

const NAMES = names as Record<PlantId, Record<'papers' | 'botanical' | 'en' | 'hi' | 'mr', string[]>>
const DEVANAGARI = /[\u0900-\u097f]/
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Papers shorten the genus after the first mention: W. somnifera. */
const short = (botanical: string) => `${botanical[0]}. ${botanical.split(' ').slice(1).join(' ')}`
const allNames = (id: PlantId) => {
  const { papers, botanical, en, hi, mr } = NAMES[id]
  return [...papers, ...botanical, ...en, ...hi, ...mr, ...botanical.filter(b => b !== 'Aloe vera').map(short)]
}
const IDS = Object.keys(NAMES) as PlantId[]
// The end of a Devanagari word is left open, so that हळदी also matches हळदीमुळे.
const PATTERNS = new Map(IDS.map(id => [id, new RegExp(
  `(?<![\\w\\u0900-\\u097f])(?:${allNames(id).sort((a, b) => b.length - a.length).map(n => escape(n) + (DEVANAGARI.test(n) ? '' : 's?\\b')).join('|')})`, 'gi')]))

/** Plants named in a text, in the order they appear. */
export function find(text: string): PlantId[] {
  return IDS.flatMap(id => {
    const at = text.search(PATTERNS.get(id)!)
    return at < 0 ? [] : [{ id, at }]
  }).sort((a, b) => a.at - b.at).map(p => p.id)
}
/** Takes the plants out of a text, with the ending that Marathi adds to a name: कडुलिंबाचे. */
export const without = (text: string, ids: readonly PlantId[]) => ids.reduce((t, id) => t.replace(new RegExp(`(?:${PATTERNS.get(id)!.source})[\\u0900-\\u097f]*`, 'gi'), ' '), text)
/** Calls every plant by one name, because the small reading model does not know that Withania somnifera is ashwagandha. */
export const withOneName = (text: string, id: PlantId) => text.replace(PATTERNS.get(id)!, plantById(id).name)

/** "Brahmi" is in use for two different plants, so the app asks which one is meant. */
export const CALLED_BRAHMI = ['brahmi', 'mandukaparni'] as const satisfies PlantId[]
const BRAHMI = /brahmi|ब्राह्मी/gi
export function findClear(text: string): { plants: PlantId[]; unclear: boolean } {
  const plants = find(text)
  if (!plants.includes('brahmi') || text.search(BRAHMI) < 0 || find(text.replace(BRAHMI, ' ')).includes('brahmi')) return { plants, unclear: false }
  if (plants.includes('mandukaparni')) return { plants: plants.filter(p => p !== 'brahmi'), unclear: false }
  return { plants, unclear: true }
}
export const botanical = (id: PlantId) => NAMES[id].botanical[0]!
export const asBotanical = (question: string, id: PlantId) => question.replace(BRAHMI, botanical(id))

const ONE_WORD = IDS.flatMap(id => allNames(id).filter(n => /^[a-z]{5,}$/i.test(n)).map(n => ({ id, name: n.toLowerCase() })))
/** A plant whose name is spelled almost right, such as "ashwaganda" or "tumeric". */
export function almost(text: string): { id: PlantId; typed: string } | null {
  for (const typed of text.toLowerCase().match(/[a-z]{5,}/g) ?? [])
    for (const { id, name } of ONE_WORD)
      if (typed[0] === name[0] && Math.abs(typed.length - name.length) <= 2 && distance(typed, name) <= (name.length > 8 ? 2 : 1)) return { id, typed }
  return null
}
/** How many letters must be added, removed or changed to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + +(a[i - 1] !== b[j - 1])))
    row = next
  }
  return row[b.length]!
}
