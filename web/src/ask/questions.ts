import { plantsLike } from '../find/names'
import { plantById, type PlantId } from '../plants'
import { sourcesOf } from '../ui/counts'

/** Questions that the app can answer without a server. tests/unit/askQuality.test.ts asks every one of them. */
export const STARTERS = [
  'Does ashwagandha help people sleep?',
  'Can aloe vera harm the liver?',
  'Is fenugreek safe in pregnancy?',
  'What helps with a cough?',
  'क्या गिलोय से लिवर को नुकसान हो सकता है?',
  'गुळवेल कशासाठी वापरतात?',
  'Does ginger lower blood sugar?',
  'Compare ginger and turmeric for arthritis',
  'Is neem oil poisonous?',
  'Can turmeric harm the liver?',
  'Does bacopa improve memory?',
  'हल्दी से जोड़ों के दर्द में मदद मिलती है?',
  'तुळस खोकल्यासाठी वापरतात का?',
  'Does shatavari help with breast milk?',
] as const

/** Ask these together with the plant, because a name such as Brahmi can mean two plants. */
export const questionsAbout = (plant: PlantId) => {
  const { name } = plantById(plant), tested = sourcesOf(plant).people > 0
  return [`What are the risks of ${name}?`, `What did ${tested ? 'studies in people' : 'lab studies'} find about ${name}?`, `How is ${name} traditionally used?`]
}

export interface Suggestions {
  plants: PlantId[]
  questions: { text: string; plant?: PlantId }[]
}
const about = (plant: PlantId) => questionsAbout(plant).map(text => ({ text, plant }))
/** What to offer while someone types, or before they do. */
export function suggest(draft: string, viewing: PlantId | null): Suggestions {
  const text = draft.trim()
  if (!text) return { plants: [], questions: viewing ? about(viewing) : STARTERS.slice(0, 6).map(text => ({ text })) }
  if (text.length > 28) return { plants: [], questions: [] } // the question is almost written
  const words = text.toLowerCase().split(/\s+/), last = words.at(-1)!
  const plants = plantsLike(text).length ? plantsLike(text) : plantsLike(last)
  const ready = STARTERS.filter(q => words.every(w => q.toLowerCase().includes(w))).map(text => ({ text }))
  return { plants: plants.slice(0, 3), questions: [...ready, ...plants.slice(0, 1).flatMap(about)].slice(0, 4) }
}
