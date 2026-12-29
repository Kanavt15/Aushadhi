import csv from '../../../data/sources.csv?raw'
import { EVIDENCE, type Evidence } from '../ask/types'
import { matches } from '../find/names'
import { isPlantId, type PlantId } from '../plants'
import { TESTED, TESTED_NAMES } from '../ui/Evidence'

export type Tested = keyof typeof TESTED_NAMES
export interface Source {
  id: string
  title: string
  url: string
  licence: string
  year: number
  evidence: Evidence
  plants: PlantId[]
}

/** A value may stand in quotation marks, and then hold commas, line breaks and doubled quotation marks. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push(quoted?.replaceAll('""', '"') ?? plain!)
    if (end === '') break
    if (end !== ',') rows.push([])
  }
  const [head, ...body] = rows.filter(r => r.length > 1)
  return body.map(r => Object.fromEntries(head!.map((name, i) => [name, r[i] ?? ''])))
}

/** Every source that the app may answer from: the list that the ingest wrote. Newest first. */
export const SOURCES: Source[] = parseCsv(csv)
  .map(r => ({ id: r.id!, title: r.title!, url: r.url!, licence: r.licence!, year: Number(r.year), evidence: r.evidence_type as Evidence, plants: r.plants!.split(' ').filter(isPlantId) }))
  .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))

export const KINDS = Object.keys(EVIDENCE) as Evidence[]
export const countOf = (kind: Evidence) => SOURCES.filter(s => s.evidence === kind).length

export interface Year extends Record<Tested, number> {
  year: number
  all: number
}
/** One entry for each year from the oldest source to the newest, also for years without any. */
export const YEARS: Year[] = (() => {
  const first = Math.min(...SOURCES.map(s => s.year)), last = Math.max(...SOURCES.map(s => s.year))
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const of = SOURCES.filter(s => s.year === first + i), count = (t: Tested) => of.filter(s => TESTED[s.evidence] === t).length
    return { year: first + i, all: of.length, people: count('people'), mixed: count('mixed'), none: count('none') }
  })
})()

export interface Filter {
  text: string
  plant: PlantId | ''
  kind: Evidence | ''
  year: number | null
}
/** The text may be in the title, or be a name of the plant in any of the three languages. */
export const filtered = ({ text, plant, kind, year }: Filter) => {
  const wanted = text.trim().toLowerCase()
  return SOURCES.filter(s => (!plant || s.plants.includes(plant)) && (!kind || s.evidence === kind) && (year === null || s.year === year)
    && (!wanted || s.title.toLowerCase().includes(wanted) || s.plants.some(p => matches(p, wanted))))
}
