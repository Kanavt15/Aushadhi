import { Fragment, useEffect, useState } from 'react'
import { EVIDENCE, type Evidence } from '../ask/types'
import { loadNotes, TOPICS, type Article, type Notes, type Topic } from '../notes'
import { AREA_NAMES, plantById, type PlantId } from '../plants'
import { namesOf } from '../plants/names'
import { originOf, relativesOf } from '../plants/origin'
import { Mark, TESTED } from './Evidence'
import { Finding } from './Finding'
import { links } from './links'

/** The notes of a plant, null while they load. */
export function useNotes(id: PlantId) {
  const [state, setState] = useState<{ id: PlantId; notes: Notes | null; failed: boolean }>({ id, notes: null, failed: false })
  useEffect(() => {
    let left = false
    loadNotes(id).then(notes => !left && setState({ id, notes, failed: false })).catch(() => !left && setState({ id, notes: null, failed: true }))
    return () => void (left = true)
  }, [id])
  return state.id === id ? state : { id, notes: null, failed: false }
}

export const TOPIC_NAMES: Record<Topic, [heading: string, short: string]> = {
  risks: ['Risks and interactions', 'Risks'],
  people: ['What studies in people found', 'In people'],
  lab: ['What animal and lab studies found', 'Animals and lab'],
  tradition: ['How it is traditionally used', 'Tradition'],
}
const EMPTY: Record<Topic, [says: string, kinds: Evidence[]]> = {
  risks: ['The app found no risks in its sources. That does not mean there are none.', []],
  people: ['The app holds no study in people about this plant.', ['systematic_review', 'human_trial']],
  lab: ['The app holds no animal or lab study about this plant.', ['animal_or_lab']],
  tradition: ['The app found no traditional use in its sources.', []],
}
const REJECTED = 'No note about this passed the check against its source. That is not a result either way: read the sources in the list below.'
const UNANSWERED = 'The app holds studies of this kind, but found no clear result in them. They are in the list below.'
function empty(topic: Topic, { topics, articles }: Notes): string {
  const [none, kinds] = EMPTY[topic]
  // Risks and traditional use can come from any kind of source, so they list no kinds.
  if (kinds.length && !articles.some(a => kinds.includes(a.evidence))) return none
  return topics[topic].rejected ? REJECTED : kinds.length ? UNANSWERED : none
}

/** Everything the app knows about a plant without being asked. Risks come first, as in every answer. */
export function Topics({ id, notes }: { id: PlantId; notes: Notes }) {
  return (
    <>
      {TOPICS.map(topic => (
        <section key={topic} aria-labelledby={topic} className={`topic ${topic}`}>
          <h2 id={topic}>{TOPIC_NAMES[topic][0]}</h2>
          {topic === 'tradition' && <p className="caution">This is not proof that it works. A snake bite or a poisoning needs a hospital: call <a href="tel:112">112</a>.</p>}
          {notes.topics[topic].claims.length ? (
            <ul className="findings">{notes.topics[topic].claims.map(c => <Finding key={c.text} claim={c} plant={id} />)}</ul>
          ) : (
            <p>{empty(topic, notes)}</p>
          )}
        </section>
      ))}
    </>
  )
}

export const Made = ({ notes }: { notes: Notes }) => (
  <p className="made">
    {notes.model} wrote these notes on {notes.recorded}, only from the passages under each one. An AI assistant then compared every note with its passages and removed those that
    said more. No doctor or pharmacist has checked them.
  </p>
)

/** The list of names also holds substances from the plants, because visitors ask about those. They are not names of the plant. */
const COMPOUNDS = /curcumin|glycyrrhizin|andrographolide|gugulipid|guggulsterone/

/** `onPlant` is left out where a plant is a link to its page. */
export function Names({ id, onPlant }: { id: PlantId; onPlant?: (id: PlantId) => void }) {
  const plant = plantById(id), names = namesOf(id), { family, growth, climate, native } = originOf(id), relatives = relativesOf(id)
  const others = names.en.filter(n => n !== plant.name.toLowerCase() && !COMPOUNDS.test(n)).map(n => n[0]!.toUpperCase() + n.slice(1))
  return (
    <>
    <dl className="names">
      <div>
        <dt>Botanical name</dt>
        <dd>
          <i lang="la">{plant.nameCheck.acceptedName}</i> {plant.nameCheck.author},{' '}
          <a href={`https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:${plant.nameCheck.powoId}`} target="_blank" rel="noreferrer">accepted by Kew</a>
        </dd>
      </div>
      <div><dt>Marathi</dt><dd lang="mr">{names.mr.join(', ')}</dd></div>
      <div><dt>Hindi</dt><dd lang="hi">{names.hi.join(', ')}</dd></div>
      {others.length > 0 && <div><dt>Also called</dt><dd>{others.join(', ')}</dd></div>}
      {plant.synonyms.length > 0 && <div><dt>Other botanical names</dt><dd><i lang="la">{plant.synonyms.join(', ')}</i></dd></div>}
      <div>
        <dt>Family</dt>
        <dd>
          <i lang="la">{family}</i>
          {relatives.length > 0 && <>, like {relatives.map((r, i) => <Fragment key={r.id}>{i > 0 && (i === relatives.length - 1 ? ' and ' : ', ')}{onPlant ? <button className="link" onClick={() => onPlant(r.id)}>{r.name}</button> : <a href={links.plant(r.id)}>{r.name}</a>}</Fragment>)}</>}
        </dd>
      </div>
      <div><dt>Native to</dt><dd>{native}</dd></div>
      <div><dt>Grows as</dt><dd>{growth}</dd></div>
      <div><dt>Climate</dt><dd>{climate}</dd></div>
      <div><dt>In the garden</dt><dd>{AREA_NAMES[plant.area]}</dd></div>
    </dl>
    <p className="made">Family, origin, growth and climate: World Checklist of Vascular Plants 16, Royal Botanic Gardens, Kew, <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>.</p>
    </>
  )
}

export function Articles({ id, articles }: { id: PlantId; articles: Article[] }) {
  return (
    <section className="articles" aria-labelledby="sources">
      <h2 id="sources">All {articles.length} sources about {plantById(id).name}</h2>
      {(Object.keys(EVIDENCE) as Evidence[]).filter(kind => articles.some(a => a.evidence === kind)).map(kind => {
        const of = articles.filter(a => a.evidence === kind)
        return (
          <section key={kind}>
            <h3><Mark tested={TESTED[kind]} /> {EVIDENCE[kind][0]}<small>{of.length}</small></h3>
            <p>{EVIDENCE[kind][1]}</p>
            <ul>{of.map(a => <li key={a.id}><a href={a.url} target="_blank" rel="noreferrer">{a.title}</a> {a.year}, {a.licence}</li>)}</ul>
          </section>
        )
      })}
    </section>
  )
}
