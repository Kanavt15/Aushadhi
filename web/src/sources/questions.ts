import { loadNotes, type NoteClaim, type Topic } from '../notes'
import type { PlantId } from '../plants'

/** Notes whose wording does not give away how they are known. Each is found by words that are in it. */
export const QUIZ: readonly [plant: PlantId, topic: Topic, words: string][] = [
  ['pudina', 'lab', 'may help control blood glucose'],
  ['turmeric', 'risks', 'associated with drug-induced liver injury'],
  ['pomegranate', 'people', 'did not significantly affect glucose'],
  ['hibiscus', 'risks', 'completely avoided in pregnancy'],
  ['giloy', 'risks', 'can increase the risk of hypoglycemia'],
  ['pomegranate', 'lab', 'enhanced wound closure'],
  ['neem', 'people', 'not more effective than potassium permanganate'],
  ['mulethi', 'risks', 'can cause hypokalemia'],
  ['amla', 'people', 'reduced oxidative stress markers'],
]
export async function quizNote(at: number): Promise<{ plant: PlantId; claim: NoteClaim }> {
  const [plant, topic, words] = QUIZ[at]!
  return { plant, claim: (await loadNotes(plant)).topics[topic].claims.find(c => c.text.includes(words))! }
}
