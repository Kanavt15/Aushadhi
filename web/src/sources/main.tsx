import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EVIDENCE, type Evidence } from '../ask/types'
import { Site } from '../pages/Site'
import '../ui/base.css'
import '../pages/pages.css'
import './sources.css'
import { plantById, PLANTS, type PlantId } from '../plants'
import { Mark, TESTED } from '../ui/Evidence'
import { links } from '../ui/links'
import { DICTIONARIES, WORDS } from '../words'
import { countOf, filtered, KINDS, SOURCES, type Filter } from './list'
import { Quiz } from './Quiz'
import { Years } from './Years'

/** What a dictionary says about a kind of study, where it has the word. */
const MORE: Partial<Record<Evidence, string>> = {
  systematic_review: 'systematic review', human_trial: 'randomized clinical trial', case_report: 'case report', animal_or_lab: 'animal model', traditional_use: 'Ayurveda',
}
const SHORT = 25
const NOTHING: Filter = { text: '', plant: '', kind: '', year: null }

function Page() {
  const people = SOURCES.filter(s => TESTED[s.evidence] === 'people').length
  return (
    <Site here="Sources">
      <main className="sources">
        <h1>Where the answers come from</h1>
        <p className="lead">
          Everything the garden says about health comes from {SOURCES.length} sources, and each answer shows which. In {people} of them the plant was tested in people. The
          rest are overviews, single cases, studies in animals or in a laboratory, and records of traditional use.
        </p>
        <Kinds />
        <section aria-labelledby="guess">
          <h2 id="guess">Can you tell how they know?</h2>
          <p>A sentence can sound sure and still rest on a study in rats. These are notes from the garden. Guess, then see the source.</p>
          <Quiz />
        </section>
        <All />
        <section aria-labelledby="words">
          <h2 id="words">Medical words</h2>
          <p>In the notes and answers you can tap these words. The explanations are quoted from two dictionaries of the United States government, both free to reuse.</p>
          <details className="glossary">
            <summary>Read all {WORDS.length} explanations</summary>
            <dl>
              {[...WORDS].sort((a, b) => a.word.localeCompare(b.word, 'en', { sensitivity: 'base' })).map(w => (
                <div key={w.word}><dt>{w.word}</dt><dd>{w.says} <a href={w.url} target="_blank" rel="noreferrer" title={DICTIONARIES[w.from]}>{w.from}</a></dd></div>
              ))}
            </dl>
          </details>
        </section>
      </main>
    </Site>
  )
}

function Kinds() {
  return (
    <section aria-labelledby="kinds">
      <h2 id="kinds">Six kinds of evidence</h2>
      <p>The circle beside a note is full when people were tested, half full when the evidence is mixed, and empty when nobody was tested.</p>
      <ul className="kinds">
        {KINDS.map(kind => {
          const more = WORDS.find(w => w.word === MORE[kind])
          return (
            <li key={kind}>
              <h3><Mark tested={TESTED[kind]} /> {EVIDENCE[kind][0]}</h3>
              <p>{EVIDENCE[kind][1]}. {countOf(kind)} {countOf(kind) === 1 ? 'source' : 'sources'}.</p>
              {more && <p className="quoted">{capital(more.word)}: “{more.says}” <a href={more.url} target="_blank" rel="noreferrer">{DICTIONARIES[more.from]}</a></p>}
            </li>
          )
        })}
      </ul>
      <p className="made">
        Rules decide the kind from the labels that PubMed gives an article, its title and its summary. An article that stays unclear is left out, and so is one that was
        retracted. A kind says how something was studied, not how well.
      </p>
    </section>
  )
}

function All() {
  const [filter, setFilter] = useState<Filter>(NOTHING), [long, setLong] = useState(false)
  const change = (part: Partial<Filter>) => (setFilter({ ...filter, ...part }), setLong(false))
  const found = filtered(filter), any = Object.keys(NOTHING).some(k => filter[k as keyof Filter] !== NOTHING[k as keyof Filter])
  return (
    <section aria-labelledby="all">
      <h2 id="all">All {SOURCES.length} sources</h2>
      <p>By the year they were published. Choose a column to see the sources of that year.</p>
      <Years chosen={filter.year} onChoose={year => change({ year })} />
      <form className="filters" role="search" onSubmit={e => e.preventDefault()}>
        <label>Find a source<input type="search" value={filter.text} onChange={e => change({ text: e.target.value })} placeholder="A word in the title, or a plant" /></label>
        <label>
          Plant
          <select value={filter.plant} onChange={e => change({ plant: e.target.value as PlantId | '' })}>
            <option value="">All 30</option>
            {PLANTS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>
          Kind of evidence
          <select value={filter.kind} onChange={e => change({ kind: e.target.value as Evidence | '' })}>
            <option value="">All six</option>
            {KINDS.map(k => <option key={k} value={k}>{EVIDENCE[k][0]}</option>)}
          </select>
        </label>
        {any && <button type="button" onClick={() => change(NOTHING)}>Show all</button>}
      </form>
      <p role="status">{found.length} {found.length === 1 ? 'source' : 'sources'}{filter.year !== null && ` from ${filter.year}`}</p>
      <ul className="source-list">
        {(long ? found : found.slice(0, SHORT)).map(s => (
          <li key={s.id}>
            <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
            <p><Mark tested={TESTED[s.evidence]} /> {EVIDENCE[s.evidence][0]}, {s.year}, {s.licence}. About {s.plants.map((p, i) => <span key={p}>{i > 0 && ' and '}<a href={links.plant(p)}>{plantById(p).name}</a></span>)}</p>
          </li>
        ))}
      </ul>
      {!long && found.length > SHORT && <button onClick={() => setLong(true)}>Show the other {found.length - SHORT}</button>}
    </section>
  )
}
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>)
