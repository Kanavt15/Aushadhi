import { useEffect, useState } from 'react'
import type { Word } from '../ask/device/words'
import { matches } from '../find/names'
import { nameOf, notesAbout, TOPIC_LIST, type Noted } from '../find/topics'
import { PLANTS, plantById, PLANTS_BY_AREA, type PlantId } from '../plants'
import { Check } from './Check'
import { sourcesOf } from './counts'
import { Mark } from './Evidence'
import { Finding } from './Finding'
import { PlantLink } from './PlantLink'
import { useView } from './view'

const WAYS = { place: 'By place', topic: 'By health topic', check: 'Check my plants' } as const

/** Two ways to find a plant, and one to look up the risks of several at once. */
export function Ways() {
  const by = useView(s => s.by)
  return (
    <div className="tabs" role="group" aria-label="Find plants">
      {(Object.keys(WAYS) as (keyof typeof WAYS)[]).map(way => <button key={way} aria-pressed={by === way} onClick={() => useView.setState({ by: way })}>{WAYS[way]}</button>)}
    </div>
  )
}

type Go = ((id: PlantId) => void) | undefined
/** `onPlant` is left out where a plant is a link to its page. */
export function Finder({ onPlant }: { onPlant?: Go }) {
  const by = useView(s => s.by)
  return (
    <div className="finder">
      <Ways />
      {by === 'place' ? <ByPlace onPlant={onPlant} /> : by === 'topic' ? <ByTopic onPlant={onPlant} /> : <Check onPlant={onPlant} />}
    </div>
  )
}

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
            {plants.map(({ id }) => {
              const { people, all } = sourcesOf(id)
              return (
                <li key={id}>
                  <PlantLink id={id} onPlant={onPlant}>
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

/** The notes that mention a health topic. */
export function ByTopic({ onPlant }: { onPlant?: Go }) {
  const [word, setWord] = useState<Word | null>(null)
  const [found, setFound] = useState<{ plant: PlantId; notes: Noted[] }[] | null>(null)
  useEffect(() => {
    if (!word) return
    let left = false
    setFound(null)
    void notesAbout(word).then(f => !left && setFound(f))
    return () => void (left = true)
  }, [word])
  if (!word)
    return (
      <>
        <p>What have plants been studied or traditionally used for? Being listed does not mean that a plant works.</p>
        <ul className="topics">{TOPIC_LIST.map(t => <li key={t.word}><button onClick={() => setWord(t.word)}>{t.name} <small>{t.plants} plants</small></button></li>)}</ul>
      </>
    )
  return (
    <div aria-live="polite">
      <p><button className="link" onClick={() => setWord(null)}>All health topics</button></p>
      <h3>{nameOf(word)}</h3>
      {found?.map(({ plant, notes }) => (
        <section key={plant} aria-label={plantById(plant).name}>
          <PlantLink id={plant} onPlant={onPlant} />
          <ul className="findings">{notes.map(n => <Finding key={n.claim.text} claim={n.claim} plant={plant} />)}</ul>
        </section>
      ))}
    </div>
  )
}
