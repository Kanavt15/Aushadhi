import PARTS from '../../../../data/plant_parts.json'
import { loadNotes, type Notes, type Topic } from '../../notes'
import { plantById, PLANTS, type PlantId } from '../../plants'
import type { PlantPart } from '../../plants/schema'
import type { AskEvent, Evidence } from '../types'
import { openModel } from '../../model'
import { almost, asBotanical, botanical, CALLED_BRAHMI, findClear, without } from './names'
import { readerFrom, type Reader } from './reader'
import { ADVICE, EMERGENCY, languageOf, RISK, TEXT } from './safety'
import { closest, fromNotes, fromPassages, rank, Weights, type Found, type Library, type Wanted } from './search'
import { inEnglish, terms } from './words'

/** Where the files come from, so that tests can read them from the disk. */
export interface Shelf {
  notes(plant: PlantId): Promise<Notes>
  library(plant: PlantId): Promise<Library>
  /** Null when the model cannot run here. The answers are then chosen by words alone. */
  reader(): Promise<Reader | null>
}
const READER = `${import.meta.env.BASE_URL}reader/`
let reading: Promise<Reader | null> | null = null
const fetched = new Map<PlantId, Promise<Library>>()
export const online: Shelf = {
  notes: loadNotes,
  library(plant) {
    let library = fetched.get(plant)
    if (!library) {
      library = fetch(`${import.meta.env.BASE_URL}passages/${plant}.json`).then(r => {
        if (!r.ok) throw new Error(`The passages about ${plant} did not load: ${r.status}`)
        return r.json() as Promise<Library>
      })
      fetched.set(plant, library)
      library.catch(() => fetched.delete(plant))
    }
    return library
  },
  reader() {
    reading ??= Promise.all([openModel(`${READER}model.onnx`, 'reader-1'), fetch(`${READER}vocab.txt`).then(r => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))])
      .then(([model, vocabulary]) => readerFrom(model, vocabulary))
      .catch((error: unknown) => {
        console.warn('The reading model did not start, so answers are chosen by words alone.', error)
        reading = null // so that the next question tries again
        return null
      })
    return reading
  },
}

const IT = /\b(it|its|this( plant| herb)?)\b|इसे|इसका|इसके|इसकी|इससे|यह पौधा|याचे|याचा|याची|यामुळे|ही वनस्पती/i
const ASKS: [Topic, RegExp][] = [
  ['tradition', /\b(tradition\w*|ayurved\w*|folk|ancient|history|used for|uses of|what is \w+ for)\b|आयुर्वेद|पारंपर|पारंपारिक|काम आत|कशासाठी|उपयोग क्या/i],
  ['risks', /\b(safe\w*|side effects?|risks?|danger\w*|harm\w*|hurt|toxic\w*|poison\w*|adverse|damage|injur\w+|careful|avoid|interact\w*|combined? with|cause|allerg\w+|swallow\w*|pregnan\w*|surgery|warfarin|with (my )?\w+ (medicines?|tablets?))\b|सुरक्षित|नुकसान|नुक़सान|दुष्प्रभाव|दुष्परिणाम|साइड इफेक्ट|परेशानी|धोका|धोकादायक|खतर|गर्भ/i],
  ['lab', /\b(animals?|rats?|mice|mouse|lab(oratory)?|cells)\b/i],
  ['people', /\b(in|with|on) (people|humans|patients)\b|\b(human|clinical) (trials?|studies|study)\b|\btrials?\b/i],
]
const PART_WORDS: Record<PlantPart, RegExp> = {
  leaf: /\b(leaf|leaves)\b|पत्त|पान/gi, flower: /\b(flowers?|petals?)\b|फूल|फुल/gi, fruit: /\b(fruits?|pomegranate juice|peels?)\b|फल|फळ/gi, stem: /\bstems?\b|तना|खोड/gi,
  bark: /\bbark\b|छाल|साल(?!ा)/gi, resin: /\b(resins?|gum)\b|गोंद|डिंक/gi, root: /\b(roots?|rhizomes?)\b|जड़|मूळ|मुळ/gi,
}
/** The part of the plant a text names most, if the 3D plant has it. */
function partNamed(text: string, plant: PlantId): PlantPart | null {
  const counted = (Object.keys(PART_WORDS) as PlantPart[]).map(part => ({ part, n: text.match(PART_WORDS[part])?.length ?? 0 })).sort((a, b) => b.n - a.n)[0]!
  return counted.n && (PARTS as Record<PlantId, string[]>)[plant].includes(counted.part) ? counted.part : null
}
function actionsFor(plants: readonly PlantId[], part: PlantPart | null): unknown[] {
  if (plants.length > 1) return [{ action: 'compare', plantIds: plants.slice(0, 3) }]
  if (!plants.length) return []
  const plantId = plants[0]!
  return [{ action: 'flyTo', plantId }, ...(part ? [{ action: 'highlightPart', plantId, part }] : []), ...(part === 'root' ? [{ action: 'showRoots', on: true }] : [])]
}

/** How close the evidence is to a test in people: 0 is one. */
const STRENGTH: Record<Evidence, number> = { systematic_review: 0, human_trial: 0, review: 1, case_report: 1, animal_or_lab: 2, traditional_use: 2 }

/** What was understood, for tests and for the evaluation. */
export interface Trace {
  plants: PlantId[]
}

/**
 * Answers a question on the visitor's device, with no server and no language model. It sends the same events as the API: a checked
 * note in plain words, or a sentence of a source in its own words. It cannot write, so it cannot make anything up.
 */
export async function* askDevice(question: string, about: { plant?: string; viewing?: string } = {}, shelf: Shelf = online, trace: Trace = { plants: [] }): AsyncGenerator<AskEvent> {
  if (about.plant) question = asBotanical(question, about.plant as PlantId)
  const language = languageOf(question)
  let { plants, unclear } = findClear(question), text = without(question, plants)
  if (!plants.length) {
    const guess = almost(question)
    if (guess) (plants = [guess.id]), (text = question.toLowerCase().replace(guess.typed, ' '))
  }
  const wanted: Wanted = { terms: terms(text), topic: ASKS.find(([, words]) => words.test(text))?.[0] ?? null }
  // "Is it safe?" and "Side effects?" are about the plant on screen.
  if (!plants.length && about.viewing && (IT.test(text) || (!wanted.terms.length && wanted.topic))) plants = [about.viewing as PlantId]
  trace.plants = plants

  if (EMERGENCY.test(question)) return yield { event: 'emergency', text: TEXT.emergency[language] }
  if (ADVICE.test(question)) return yield { event: 'refused', text: TEXT.advice[language], actions: actionsFor(plants, null) }
  if (unclear) return yield { event: 'which_plant', text: TEXT.which_brahmi[language], options: CALLED_BRAHMI.map(plantId => ({ plantId, name: botanical(plantId) })) }

  yield { event: 'status', step: 'searching', actions: actionsFor(plants, null) }
  const found: Found[] = [], near: Extract<AskEvent, { event: 'not_found' }>['sources'] = [], missing: string[] = []
  if (plants.length)
    for (const plant of plants.slice(0, 3)) {
      const [notes, library, reader] = await Promise.all([shelf.notes(plant), shelf.library(plant), shelf.reader()])
      if (!wanted.terms.length && !wanted.topic) {
        found.push(...overview(plant, notes))
        continue
      }
      const texts = topicsOf(library), weights = new Weights(wanted.terms, texts)
      near.push(...closest(library, texts, weights, plants.length > 1 ? 1 : 3))
      missing.push(...weights.missing)
      if (weights.hopeless) continue
      const checked = fromNotes(plant, notes, wanted, weights), quotations = fromPassages(plant, library, texts, wanted, weights), most = plants.length > 1 ? 2 : 4
      const plain = inPlainEnglish(plant, wanted, weights.missing)
      if (!wanted.terms.length) {
        // "What are its side effects?" is what the notes about risks are for. Quotations only fill up.
        found.push(...varied([...checked, ...(checked.length > 2 ? [] : await rank(plain, quotations, reader))]).slice(0, most))
        continue
      }
      const all = [...checked, ...quotations], asked = language === 'en' && !weights.missing.length ? question.replace(IT, plantById(plant).name) : plain
      let ranked = await rank(asked, all, reader)
      if (!ranked.length && asked !== plain) ranked = await rank(plain, all, reader) // the model does not know every turn of speech
      found.push(...varied(ranked).slice(0, most))
    }
  else if (wanted.terms.length) {
    // No plant is named: "What helps with a cough?" is asked of the notes of all thirty.
    const all = await Promise.all(PLANTS.map(async p => ({ id: p.id, notes: await shelf.notes(p.id) })))
    const texts = all.flatMap(({ notes }) => Object.values(notes.topics).flatMap(t => t.claims.map(c => new Set(terms(c.text))))), weights = new Weights(wanted.terms, texts)
    if (weights.hopeless) return yield { event: 'off_topic', text: TEXT.off_topic[language] }
    const best = all.flatMap(({ id, notes }) => fromNotes(id, notes, wanted, weights).filter(f => f.cover > 0.6 && (f.topic === 'risks') === (wanted.topic === 'risks')).sort((a, b) => b.score - a.score).slice(0, 1))
    found.push(...best.sort((a, b) => b.score - a.score).slice(0, 6))
  }

  // Endings change Hindi and Marathi words too much to say that no source has them.
  const unmentioned = [...new Set(missing)].filter(w => !/[\u0900-\u097f]/.test(w)).map(w => (w[0] === '#' ? inEnglish(w) : typed(question, w)))
  if (!found.length) {
    if (!plants.length) return yield { event: 'off_topic', text: TEXT.off_topic[language] }
    // Someone who asks about surgery, a pregnancy or a medicine sees the known risks, also when no source mentions their case.
    if (RISK.test(question)) {
      const risks = (await Promise.all(plants.slice(0, 3).map(async plant => (await shelf.notes(plant)).topics.risks.claims.slice(0, 3).map(claim => ({ ...claim, plant }))))).flat()
      if (risks.length) yield { event: 'safety', text: TEXT.risk[language] }
      for (const claim of risks) yield { event: 'claim', language: 'en', ...claim }
    }
    return yield { event: 'not_found', text: TEXT.not_found[language], sources: near, missing: unmentioned }
  }
  const notes = [language === 'en' ? '' : TEXT.in_english[language], RISK.test(question) ? TEXT.risk[language] : ''].filter(Boolean)
  if (notes.length) yield { event: 'safety', text: notes.join(' ') }
  // Risks before anything else, when the question is about them.
  if (RISK.test(question)) found.sort((a, b) => +(b.topic === 'risks') - +(a.topic === 'risks'))
  // Otherwise what was tested in people comes before what was not.
  else if (wanted.topic !== 'tradition') found.sort((a, b) => STRENGTH[a.evidence] - STRENGTH[b.evidence])
  for (const { score: _, cover: __, topic: ___, ...claim } of found) yield { event: 'claim', ...claim }
  const shown = plants.length ? plants : [...new Set(found.map(f => f.plant))]
  const part = shown.length === 1 ? partNamed(text, shown[0]!) ?? partNamed(found.map(f => f.text).join(' '), shown[0]!) : null
  yield { event: 'answered', actions: plants.length ? actionsFor(plants, part) : actionsFor(shown.slice(0, 1), null), plants: shown, missing: unmentioned }
}

/** The word as the visitor wrote it: "psoriasis", not "psoriasi". */
const typed = (question: string, term: string) => question.match(new RegExp(`\\b${term}\\w*`, 'i'))?.[0].toLowerCase() ?? term

/** "Tell me about neem": the first note of each kind, with the risks first. */
const overview = (plant: PlantId, notes: Notes): Found[] =>
  (Object.entries(notes.topics) as [Topic, Notes['topics'][Topic]][]).flatMap(([topic, { claims }]) => claims.slice(0, 1).map(c => ({ ...c, language: 'en', plant, topic, cover: 1, score: 1 })))

/** The topics of every passage, worked out once for each plant. */
const topics = new WeakMap<Library, Set<string>[]>()
function topicsOf(library: Library): Set<string>[] {
  let list = topics.get(library)
  if (!list) topics.set(library, (list = library.passages.map(([, , passage]) => new Set(terms(passage)))))
  return list
}

/** The question as the topics that were recognised, because the small reading model knows only plain English. */
function inPlainEnglish(plant: PlantId, { terms, topic }: Wanted, missing: readonly string[]): string {
  const { name } = plantById(plant), about = terms.filter(t => !missing.includes(t)).map(inEnglish).join(' and ')
  if (topic === 'risks') return about ? `Can ${name} harm ${about}?` : `Can ${name} be harmful or unsafe?`
  if (topic === 'tradition') return `What is ${name} traditionally used for? ${about}`
  return `Does ${name} help with ${about || 'health'}?`
}

/** The best texts, without those that say nearly the same as one before them, and at most two from one article. */
function varied(list: Found[]): Found[] {
  const kept: { item: Found; words: Set<string>; article: string }[] = []
  for (const item of list) {
    const words = new Set(item.text.toLowerCase().match(/[a-z]{4,}/g)), article = item.sources[0]!.id.split('#')[0]!
    if (kept.filter(k => k.article === article).length < 2 && kept.every(k => [...words].filter(w => k.words.has(w)).length / Math.min(words.size, k.words.size) < 0.6)) kept.push({ item, words, article })
  }
  return kept.map(k => k.item)
}
