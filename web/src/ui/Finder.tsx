import { useEffect, useState } from 'react'
import type { Word } from '../ask/device/words'
import { matches } from '../find/names'
import { nameOf, notesAbout, SITUATIONS, TOPIC_LIST, type Noted, type TopicIndex } from '../find/topics'
import { PLANTS, plantById, PLANTS_BY_AREA, type PlantId } from '../plants'
import { boardNames } from '../plants/names'
import { sourcesOf } from './counts'
import { Mark } from './Evidence'
import { Finding } from './Finding'
import { links } from './links'
import { useView } from './view'

const WAYS = { place: 'By place', topic: 'By health topic', care: 'Take care if…' } as const

/** Three ways to find a plant. */
export function Ways() {
  const by = useView(s => s.by)
  return (
    <div className="tabs" role="group" aria-label="Find plants">
      {(Object.keys(WAYS) as (keyof typeof WAYS)[]).map(way => <button key={way} aria-pressed={by === way} onClick={() => useView.setState({ by: way })}>{WAYS[way]}</button>)}
    </div>
  )
}
/** `onPlant` is left out where a plant is a link to its page. */
export function Finder({ onPlant }: { onPlant?: ((id: PlantId) => void) | undefined }) {
  const by = useView(s => s.by)
  return (
    <div className="finder">
      <Ways />
      {by === 'place' ? <ByPlace onPlant={onPlant} /> : <ByTopic key={by} kind={by === 'topic' ? 'studied' : 'risks'} onPlant={onPlant} />}
    </div>
  )
}

type Go = ((id: PlantId) => void) | undefined
const PlantLink = ({ id, onPlant, children }: { id: PlantId; onPlant: Go; children: React.ReactNode }) =>
  onPlant ? <button className="plant-row" onClick={() => onPlant(id)}>{children}</button> : <a className="plant-row" href={links.plant(id)}>{children}</a>

function ByPlace({ onPlant }: { onPlant: Go }) {
  const [text, setText] = useState('')
  const areas = PLANTS_BY_AREA.map(a => ({ ...a, plants: a.plants.filter(p => matches(p.id, text)) })).filter(a => a.plants.length)
  return (
    <>
      <input type="search" value={text} onChange={e => setText(e.target.value)} aria-label="Find a plant" placeholder="Name in any language" />
      {!areas.length && <p>No plant here has that name. <button className="link" onClick={() => setText('')}>Show all {PLANTS.length}</button></p>}
      {areas.map(({ area, name, plants }) => (
        <section key={area} aria-label={name}>
          <h3>{name}</h3>
          <ul className="plant-rows">
            {plants.map(({ id, name }) => {
              const { people, all } = sourcesOf(id)
              return (
                <li key={id}>
                  <PlantLink id={id} onPlant={onPlant}>
                    <img src={links.photo(id, '-small')} alt="" width="560" height="420" loading="lazy" />
                    <b>{name}</b> <span lang="hi">{boardNames(id).join(' ')}</span>
                    <small>{all} sources, {people ? <><Mark tested="people" /> {people} tested in people</> : <><Mark tested="none" /> none tested in people</>}</small>
                  </PlantLink>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}

/** The notes that mention a health topic, or a situation in which someone should take care. */
export function ByTopic({ kind, onPlant }: { kind: keyof TopicIndex; onPlant: Go }) {
  const [word, setWord] = useState<Word | null>(null)
  const [found, setFound] = useState<{ plant: PlantId; notes: Noted[] }[] | null>(null)
  useEffect(() => {
    if (!word) return
    let left = false
    setFound(null)
    void notesAbout(word, kind).then(f => !left && setFound(f))
    return () => void (left = true)
  }, [word, kind])
  const care = kind === 'risks', list = care ? SITUATIONS : TOPIC_LIST
  const name = list.find(t => t.word === word)?.name ?? (word && nameOf(word))
  if (!word)
    return (
      <>
        <p>{care ? 'What do the sources say about risks in your situation? Nothing you choose here is stored or sent.' : 'What have plants been studied or traditionally used for? Being listed does not mean that a plant works.'}</p>
        <ul className="topics">{list.map(t => <li key={t.word}><button onClick={() => setWord(t.word)}>{t.name} <small>{t.plants} {t.plants === 1 ? 'plant' : 'plants'}</small></button></li>)}</ul>
      </>
    )
  const others = PLANTS.filter(p => !found?.some(f => f.plant === p.id))
  return (
    <div aria-live="polite">
      <p><button className="link" onClick={() => setWord(null)}>{care ? 'All situations' : 'All health topics'}</button></p>
      <h3>{name}</h3>
      {care && <p className="safety">These are notes from studies, not advice. Before you use any of these plants, ask a doctor or a pharmacist, and show them the notes.</p>}
      {found?.map(({ plant, notes }) => (
        <section key={plant} aria-label={plantById(plant).name}>
          <PlantLink id={plant} onPlant={onPlant}><img src={links.photo(plant, '-small')} alt="" width="560" height="420" loading="lazy" /><b>{plantById(plant).name}</b> <span lang="hi">{boardNames(plant).join(' ')}</span></PlantLink>
          <ul className="findings">{notes.map(n => <Finding key={n.claim.text} claim={n.claim} plant={plant} />)}</ul>
        </section>
      ))}
      {found && care && (
        <p className="unmentioned">
          {found.length ? `The notes about the other ${others.length} plants do not mention this. That does not mean they are safe.` : 'No note about any of the 30 plants mentions this. That does not mean they are safe.'}
          {' '}You can also ask about one plant, which searches all of its sources.
        </p>
      )}
    </div>
  )
}
