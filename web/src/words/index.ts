import glossary from './glossary.json'

/** A medical word and what an official dictionary says about it. Made by api/app/ingest/glossary.py. */
export interface Explained {
  word: string
  says: string
  from: 'NCI' | 'MeSH'
  url: string
}
export const WORDS = glossary as (Explained & { finds: string })[]
export const DICTIONARIES = {
  NCI: 'NCI Dictionary, National Cancer Institute',
  MeSH: 'MeSH, National Library of Medicine',
} as const

const PATTERNS = WORDS.map(w => new RegExp(`(?<![\\p{L}\\d-])(?:${w.finds})(?![\\p{L}\\d-])`, 'iu'))

/** Cuts a text at the words that can be explained. Each word counts once, where it first stands. */
export function withWords(text: string): (string | { text: string; meaning: Explained })[] {
  const found = PATTERNS.map((pattern, i) => ({ match: pattern.exec(text), meaning: WORDS[i]! }))
    .filter((f): f is { match: RegExpExecArray; meaning: (typeof WORDS)[number] } => f.match !== null)
    // "Acute liver failure" goes before "liver".
    .sort((a, b) => a.match.index - b.match.index || b.match[0].length - a.match[0].length)
  const parts: ReturnType<typeof withWords> = []
  let at = 0
  for (const { match, meaning } of found) {
    if (match.index < at) continue
    if (match.index > at) parts.push(text.slice(at, match.index))
    parts.push({ text: match[0], meaning })
    at = match.index + match[0].length
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}
