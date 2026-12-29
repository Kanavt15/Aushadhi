import { plantById, type PlantId } from '../../plants'
import type { Notes, Topic } from '../../notes'
import type { Claim, Evidence, Source } from '../types'
import { find, withOneName } from './names'
import type { Reader } from './reader'
import { AMOUNT } from './safety'
import { terms, WHO } from './words'

/** One plant's passages, as api/app/ingest/publish.py writes them. */
export interface Library {
  sources: Record<string, { title: string; url: string; licence: string; year: number | null; citation: string }>
  passages: [id: string, section: string, text: string, evidence: Evidence][]
}

/** A checked note, or one sentence of a source in its own words. */
export type Found = Claim & { plant: PlantId; topic?: Topic; quote?: boolean; cover: number; score: number }

/** What a question asks for, apart from its topic. */
export interface Wanted {
  terms: string[]
  topic: Topic | null
}

/**
 * How much of the question a text covers, from 0 to 1. Words count by how rare they are among the plant's passages, as in the
 * server's keyword search. Words that no passage has are kept apart: a question about guggul and stuttering has no answer here,
 * however well a passage matches the rest of it.
 */
export class Weights {
  /** Topics of the question that the sources never mention. */
  readonly missing: string[] = []
  private readonly weight = new Map<string, number>()
  private total = 0
  constructor(wanted: readonly string[], private readonly texts: readonly ReadonlySet<string>[]) {
    for (const term of new Set(wanted)) {
      const having = texts.filter(t => t.has(term)).length
      if (!having) this.missing.push(term)
      else this.weight.set(term, Math.max(0.2, Math.log((texts.length + 1) / (having + 0.5))))
    }
    for (const weight of this.weight.values()) this.total += weight
  }
  /**
   * Whether what was asked about is in none of the texts. If a known topic is there, such as sleep, other missing words are only
   * mentioned. Without one, a word that no paper uses is probably the topic itself.
   */
  get hopeless(): boolean {
    const topics = (terms: Iterable<string>) => [...terms].filter(t => t[0] === '#' && !WHO.has(t)).length
    const known = topics(this.weight.keys())
    if (known) return topics(this.missing) > known
    return this.missing.length * Math.log((this.texts.length + 1) / 0.5) > this.total
  }
  cover(text: ReadonlySet<string>): number {
    let sum = 0
    for (const [term, weight] of this.weight) if (text.has(term)) sum += weight
    return this.total ? sum / this.total : 0
  }
}

const STRENGTH: Record<Evidence, number> = { systematic_review: 1, human_trial: 1, review: 0.6, case_report: 0.5, animal_or_lab: 0.2, traditional_use: 0.3 }
const KINDS: Record<Topic, RegExp> = {
  risks: /\b(side effects?|adverse|toxic\w*|safe\w*|risks?|harm\w*|injur\w*|damage\w*|poison\w*|caution\w*|avoid\w*|contraindicat\w*|interact\w*|allerg\w*|death|fatal|irritat\w*|well.tolerated)\b/i,
  people: /\b(patients|participants|volunteers|placebo|trials?|women|men|adults|subjects|humans?)\b/i,
  lab: /\b(rats?|mice|mouse|rabbits?|in vitro|cells?|animals?)\b/i,
  tradition: /\b(tradition\w*|ayurved\w*|folk\w*|ancient\w*|ethno\w*|centuries|medieval|used (in|as|for|to))\b/i,
}
/** A sentence that reports something, rather than what the authors planned or how they counted. */
const RESULT = /\b(found|show(ed|s|n)|reduc\w+|increas\w+|improv\w+|decreas\w+|lower\w*|no (significant|difference|effect|evidence)|caus\w+|associated|reported|effective|significant\w*|induc\w+|inhibit\w+|prevent\w*|protect\w*|used|should|may|can)\b/i
const METHOD = /\b(aim(ed|s)?|objective|was to|were (searched|randomi[sz]ed|allocated|purchased|collected|divided|recorded|excluded|included)|we (search|review|includ|aim|used|will)\w*|protocol|inclusion criteria|this (review|article|paper|chapter|section)|tables? \d|figures? \d|fig\.|to (evaluate|investigate|assess|explore|determine|compare)|(was|were) (investigated|evaluated|assessed|examined|studied|introduced)|summari[sz]e[sd]?|et al|supplementary|p ?[<=] ?0|hypothes\w+|further (research|studies))\b/i

/** "It protects the liver" is no answer to "can it harm the liver?", though every word fits. */
const PROTECTS = /\b(protect\w*|hepatoprotect\w*|neuroprotect\w*|attenuat\w*|ameliorat\w*|alleviat\w*|against|prevent\w*|anti-?(allerg|hepatotox|inflam|toxic)\w*|relieve\w*|effective remedy)\b/i

/** Statistics, which say little to most visitors. */
const NUMBERS = /[=±<>]|\bCI\b|\bSEM?\b|(\d+(\.\d+)?%?.*){5}/

/** The share of the question that a text must cover, and the share that is worth reading. */
const ENOUGH = 0.45, SOME = 0.25
/** How many sentences the small reading model is given. */
const READ = 48
/** The lowest mark for a text that covers the question, and for one that covers only a part of it. */
const LIKELY = -2, SURE = 3

/** Cuts at the end of a sentence, but not after "E. coli", "vs." or "0.5". */
export const sentences = (text: string): string[] =>
  text.split(/(?<=[a-z0-9)\]%"”][.!?])\s+(?=[A-Z"“])/).filter(s => !/\b(vs|sp|spp|var|cf|e\.g|i\.e|etc|al|approx|no)\.$/i.test(s)).map(s => s.trim())

/** Every note that shares enough with the question. */
export function fromNotes(plant: PlantId, notes: Notes, { terms: wanted, topic }: Wanted, weights: Weights): Found[] {
  return (Object.entries(notes.topics) as [Topic, Notes['topics'][Topic]][]).flatMap(([of, { claims }]) => claims.flatMap(claim => {
    const cover = weights.cover(new Set(terms(claim.text)))
    if (wanted.length ? cover < SOME : of !== topic) return []
    // A note is in plain words and was checked, so it goes before a quotation that is about as good.
    return [{ ...claim, language: 'en', plant, topic: of, cover: wanted.length ? cover : 1, score: 3 * cover + (of === topic ? 1.5 : 0) + 2.5 + STRENGTH[claim.evidence] - (topic === 'risks' && of !== 'risks' && PROTECTS.test(claim.text) ? 3 : 0) }]
  }))
}

/** The sentences of the sources that share enough with the question. Sentences about amounts are left out, as in every answer. */
export function fromPassages(plant: PlantId, { sources, passages }: Library, texts: readonly ReadonlySet<string>[], { terms: wanted, topic }: Wanted, weights: Weights): Found[] {
  const out: Found[] = []
  passages.forEach(([id, section, text, evidence], i) => {
    const whole = wanted.length ? weights.cover(texts[i]!) : 1
    if (whole < SOME) return
    const from = sources[id.split('#')[0]!]!, aboutPlant = find(from.title).includes(plant)
    for (const sentence of sentences(text)) {
      if (sentence.length < 45 || sentence.length > 360 || AMOUNT.test(sentence) || !/^[A-Z"“]/.test(sentence) || !/[.!?]["”)]?$/.test(sentence)) continue
      const named = find(sentence)
      if (named.length ? !named.includes(plant) : !aboutPlant) continue
      const cover = wanted.length ? weights.cover(new Set(terms(sentence))) : 0, onTopic = !!topic && KINDS[topic].test(sentence)
      if (wanted.length ? cover < SOME : !onTopic) continue
      const score = 3 * cover + 0.5 * whole + (onTopic ? 1.5 : 0) + STRENGTH[evidence] + (RESULT.test(sentence) ? 0.5 : 0) + (named.length ? 0.7 : 0)
        - (METHOD.test(sentence) ? 2.5 : 0) - (NUMBERS.test(sentence) ? 1.5 : 0) - (topic === 'risks' && PROTECTS.test(sentence) ? 3 : 0) - (/^(this|these|those|however|it|they|he|she|her|his|moreover|furthermore|in addition|similarly|in another|likewise)\b/i.test(sentence) ? 1 : 0)
      out.push({ text: sentence, language: 'en', evidence, quote: true, plant, cover: wanted.length ? cover : 1, score, sources: [{ id, section, passage: text, evidence, title: from.title, url: from.url, licence: from.licence, year: from.year }] })
    }
  })
  return out.sort((a, b) => b.score - a.score).slice(0, READ)
}

/**
 * Puts the best answers first. The search only knows which words are shared; the small reading model tells whether a text answers
 * the question. Without the model, the words alone decide.
 */
export async function rank(question: string, found: Found[], reader: Reader | null): Promise<Found[]> {
  if (!reader || !found.length) return found.filter(f => f.cover >= ENOUGH).sort((a, b) => b.score - a.score)
  const marks = await reader(withOneName(question, found[0]!.plant), found.map(f => withOneName(f.text.replace(/^(It|This (plant|herb)|The (plant|herb))\b/, plantById(f.plant).name), f.plant)))
  return found
    .map((f, i) => ({ ...f, mark: marks[i]!, score: f.score + marks[i]! }))
    .filter(f => f.mark > (f.cover >= ENOUGH ? LIKELY : SURE))
    .sort((a, b) => b.score - a.score)
}

/** What to show when nothing answers the question: the passages that come nearest. */
export function closest({ sources, passages }: Library, texts: readonly ReadonlySet<string>[], weights: Weights, count: number): Source[] {
  return passages
    .map((p, i) => ({ p, cover: weights.cover(texts[i]!) }))
    .filter(x => x.cover > 0)
    .sort((a, b) => b.cover - a.cover)
    .slice(0, count)
    .map(({ p: [id, section, passage, evidence] }) => {
      const { title, url, licence, year } = sources[id.split('#')[0]!]!
      return { id, section, passage, evidence, title, url, licence, year }
    })
}
