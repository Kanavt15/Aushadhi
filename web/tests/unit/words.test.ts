import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PLANTS } from '../../src/plants'
import { originOf, relativesOf } from '../../src/plants/origin'
import { realPhotos, SHOWS } from '../../src/plants/real'
import { withWords, WORDS } from '../../src/words'

const explained = (text: string) => withWords(text).flatMap(p => (typeof p === 'string' ? [] : [[p.text, p.meaning.word]]))

it('medical words are found as whole words, in any form', () => {
  expect(explained('In vitro, CYP3A4 was inhibited; hepatotoxicity was not seen.')).toEqual([['In vitro', 'in vitro'], ['CYP3A4', 'cytochrome P450 enzyme system'], ['hepatotoxicity', 'liver injury']])
  expect(explained('A placebo-controlled trial of ulcers')).toEqual([['placebo-controlled', 'placebo'], ['ulcers', 'ulcer']])
  expect(explained('Salt, a placeboing and preinsulin')).toEqual([])
})

it('the longer of two words wins, and a word counts once', () => {
  expect(explained('Acute liver failure, then acute liver failure again')).toEqual([['Acute liver failure', 'acute liver failure']])
})

it('no letter of a text is lost', () => {
  for (const { id } of PLANTS)
    for (const { claims } of Object.values(JSON.parse(readFileSync(`src/pages/notes/${id}.json`, 'utf8')).topics) as { claims: { text: string }[] }[])
      for (const { text } of claims) expect(withWords(text).map(p => (typeof p === 'string' ? p : p.text)).join('')).toBe(text)
})

it('every explanation is a whole sentence with a link to its dictionary', () => {
  expect(new Set(WORDS.map(w => w.word)).size).toBe(WORDS.length)
  for (const { word, says, url } of WORDS) {
    expect(says, word).toMatch(/^[A-Z].*\.$/)
    expect(url, word).toMatch(/^https:\/\/(www\.cancer\.gov\/publications\/dictionaries|meshb\.nlm\.nih\.gov\/record)\//)
  }
})

it('every plant has its origin from Kew, and relatives are of the same family', () => {
  for (const { id } of PLANTS) for (const fact of Object.values(originOf(id))) expect(fact, id).toMatch(/^[A-Z]/)
  expect(relativesOf('turmeric').map(p => p.id)).toEqual(['ginger'])
  expect(relativesOf('babul').map(p => p.id).sort()).toEqual(['methi', 'mulethi'])
})

it('every real photo has a file, a licence that allows it, and names the photographer where the licence asks for that', () => {
  for (const { id } of PLANTS) {
    expect(realPhotos(id).length, id).toBeGreaterThan(1)
    realPhotos(id).forEach(({ shows, by, licence, link }, i) => {
      expect(readFileSync(`public/real/${id}-${i + 1}.webp`).length).toBeGreaterThan(5000)
      expect(SHOWS[shows], id).toBeTruthy()
      expect(['CC BY', 'CC0']).toContain(licence)
      if (licence === 'CC BY') expect(by, link).not.toBe('')
      expect(link).toMatch(/^https:\/\/www\.inaturalist\.org\/observations\/\d+$/)
    })
  }
})
