import { useEffect, useState } from 'react'
import { EVIDENCE, type Claim, type Evidence } from '../ask/types'
import { AREA_NAMES, plantById, PLANTS, type PlantId } from '../plants'
import { Board, namesOf } from '../ui/Board'
import { EvidenceLabel, Mark, TESTED } from '../ui/Evidence'
import { links } from '../ui/links'
import { PlantTile } from './PlantTile'
import { Site } from './Site'

interface Article {
  id: string
  title: string
  url: string
  licence: string
  year: string
  evidence: Evidence
}
type Topic = 'risks' | 'people' | 'lab' | 'tradition'
/** Written by evals/save_notes.py. */
interface Notes {
  recorded: string
  model: string
  /** `rejected` counts the notes that said more than their source. */
  topics: Record<Topic, { questions: string[]; claims: Omit<Claim, 'language'>[]; rejected: number }>
  articles: Article[]
}
const NOTES = import.meta.glob<{ default: Notes }>('./notes/*.json')

// Risks come first, as in every answer.
const TOPICS: Record<Topic, [heading: string, empty: string, kinds: Evidence[]]> = {
  risks: ['Risks and interactions', 'The app found no risks in its sources. That does not mean there are none.', []],
  people: ['What studies in people found', 'The app holds no study in people about this plant.', ['systematic_review', 'human_trial']],
  lab: ['What animal and lab studies found', 'The app holds no animal or lab study about this plant.', ['animal_or_lab']],
  tradition: ['How it is traditionally used', 'The app found no traditional use in its sources.', []],
}

const REJECTED = 'No note about this passed the check against its source. That is not a result either way: read the sources in the list below.'
const UNANSWERED = 'The app holds studies of this kind, but found no clear result in them. They are in the list below.'
function empty(topic: Topic, { topics, articles }: Notes): string {
  const [, none, kinds] = TOPICS[topic]
  // Risks and traditional use can come from any kind of source, so they list no kinds.
  if (kinds.length && !articles.some(a => kinds.includes(a.evidence))) return none
  return topics[topic].rejected ? REJECTED : kinds.length ? UNANSWERED : none
}

/** The list of names also holds substances from the plants, because visitors ask about those. They are not names of the plant. */
const COMPOUNDS = /curcumin|glycyrrhizin|andrographolide|gugulipid|guggulsterone/

export function PlantPage({ id }: { id: PlantId }) {
  const plant = plantById(id), names = namesOf(id)
  const others = names.en.filter(n => n !== plant.name.toLowerCase() && !COMPOUNDS.test(n)).map(n => n[0]!.toUpperCase() + n.slice(1))
  const [notes, setNotes] = useState<Notes | null>(null)
  const [failed, setFailed] = useState(false)
  const [root, setRoot] = useState(false)
  const hasRoot = 'root' in plant.model && !!plant.model.root
  useEffect(() => {
    document.title = `${plant.name} (${plant.botanicalName}), Aushadhi`
    NOTES[`./notes/${id}.json`]?.().then(m => setNotes(m.default)).catch(() => setFailed(true))
  }, [id, plant])
  const neighbours = PLANTS.filter(p => p.area === plant.area && p.id !== id).slice(0, 4)
  return (
    <Site here="Plants">
      <main className="plant">
        <div className="portrait">
          <img src={links.photo(id)} alt={`${plant.name} in the 3D garden`} width="1440" height="810" fetchPriority="high" />
          {hasRoot && <img src={links.photo(id, '-root')} alt={root ? `The root of ${plant.name}, with the ground opened` : ''} width="1440" height="810" className={root ? 'root shown' : 'root'} />}
          <div className="post"><Board plant={id} as="h1" botanical /></div>
          {hasRoot && (
            <div className="ground" role="group" aria-label="Picture">
              <button aria-pressed={!root} onClick={() => setRoot(false)}>Above ground</button>
              <button aria-pressed={root} onClick={() => setRoot(true)}>Root</button>
            </div>
          )}
        </div>

        <div className="body">
          <div className="lead">
            <p>{plant.description}</p>
            <div className="actions">
              <a className="button primary" href={links.inGarden(id, true)}>Ask about {plant.name}</a>
              <a className="button" href={links.inGarden(id)}>See it in the garden</a>
            </div>
          </div>
          <dl className="facts">
            <div>
              <dt>Botanical name</dt>
              <dd>
                <i lang="la">{plant.nameCheck.acceptedName}</i> {plant.nameCheck.author},{' '}
                <a href={`https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:${plant.nameCheck.powoId}`}>accepted by Kew</a>
              </dd>
            </div>
            <div><dt>Marathi</dt><dd lang="mr">{names.mr.join(', ')}</dd></div>
            <div><dt>Hindi</dt><dd lang="hi">{names.hi.join(', ')}</dd></div>
            {others.length > 0 && <div><dt>Also called</dt><dd>{others.join(', ')}</dd></div>}
            {plant.synonyms.length > 0 && <div><dt>Other botanical names</dt><dd><i lang="la">{plant.synonyms.join(', ')}</i></dd></div>}
            <div><dt>In the garden</dt><dd>{AREA_NAMES[plant.area]}</dd></div>
          </dl>
        </div>

        {failed && <p className="body">The notes did not load. Check your connection and reload the page.</p>}
        {notes && (
          <>
            <div className="notes">
              {(Object.keys(TOPICS) as Topic[]).map(topic => (
                <section key={topic} aria-labelledby={topic} className={topic}>
                  <h2 id={topic}>{TOPICS[topic][0]}</h2>
                  {topic === 'tradition' && <p className="caution">This is not proof that it works. A snake bite or a poisoning needs a hospital: call <a href="tel:112">112</a>.</p>}
                  {notes.topics[topic].claims.length ? (
                    <ul>{notes.topics[topic].claims.map(c => <Note key={c.text} claim={c} />)}</ul>
                  ) : (
                    <p>{empty(topic, notes)}</p>
                  )}
                </section>
              ))}
              <p className="made">
                {notes.model} wrote these notes on {notes.recorded}, only from the passages under each one. An AI assistant then compared every note with its
                passages and removed those that said more. No doctor or pharmacist has checked them.
              </p>
            </div>
            <Articles articles={notes.articles} name={plant.name} />
          </>
        )}

        <section className="neighbours" aria-labelledby="near">
          <h2 id="near">Also growing here: {AREA_NAMES[plant.area].toLowerCase()}</h2>
          <ul className="tiles">{neighbours.map(p => <li key={p.id}><PlantTile id={p.id} /></li>)}</ul>
        </section>
      </main>
    </Site>
  )
}

/** One fact, its kind of evidence, and the exact text it comes from. */
function Note({ claim }: { claim: Omit<Claim, 'language'> }) {
  return (
    <li>
      <p>{claim.text}</p>
      <details>
        <summary><EvidenceLabel evidence={claim.evidence} meaning={false} /> <span className="read">Read the source</span></summary>
        {claim.sources.map(s => (
          <figure key={s.id}>
            <blockquote>{s.passage}</blockquote>
            <figcaption>
              <a href={s.url}>{s.title}</a>, {s.section}. {s.year && `${s.year}. `}Licence: {s.licence}.
            </figcaption>
          </figure>
        ))}
      </details>
    </li>
  )
}

function Articles({ articles, name }: { articles: Article[]; name: string }) {
  return (
    <section className="articles" aria-labelledby="sources">
      <h2 id="sources">All {articles.length} sources about {name}</h2>
      {(Object.keys(EVIDENCE) as Evidence[]).filter(kind => articles.some(a => a.evidence === kind)).map(kind => {
        const of = articles.filter(a => a.evidence === kind)
        return (
          <section key={kind}>
            <h3><Mark tested={TESTED[kind]} /> {EVIDENCE[kind][0]}<small>{of.length}</small></h3>
            <p>{EVIDENCE[kind][1]}</p>
            <ul>{of.map(a => <li key={a.id}><a href={a.url}>{a.title}</a> {a.year}, {a.licence}</li>)}</ul>
          </section>
        )
      })}
    </section>
  )
}
