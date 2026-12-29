import { useEffect, useRef, useState } from 'react'
import { check, checkAsText, flipPlant, flipSituation, inCommon, situationName, useCheck, type Checked, type Chosen } from '../find/check'
import { SITUATIONS } from '../find/topics'
import { isPlantId, plantById, PLANTS, type PlantId } from '../plants'
import { Finding } from './Finding'
import { PlantLink } from './PlantLink'

const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)
const lower = (name: string) => name[0]!.toLowerCase() + name.slice(1)

/** What the sources say about the risks of the plants someone uses, in their situation, ready to show to a doctor. */
export function Check({ onPlant }: { onPlant?: ((id: PlantId) => void) | undefined }) {
  const { plants, situations } = useCheck()
  return (
    <>
      <p className="noprint">Which of these plants do you use, and what applies to you? You get every note about risks that fits. Nothing you choose here is stored or sent.</p>
      <fieldset className="noprint">
        <legend>Your plants</legend>
        <ul className="topics">
          {plants.map(id => <li key={id}><button aria-pressed onClick={() => flipPlant(id)} aria-label={`Remove ${plantById(id).name}`}>{plantById(id).name}<span aria-hidden="true">×</span></button></li>)}
          <li>
            <select aria-label="Add a plant" value="" onChange={e => isPlantId(e.target.value) && flipPlant(e.target.value)}>
              <option value="" disabled>{plants.length ? 'Add another…' : 'All 30, or choose…'}</option>
              {PLANTS.filter(p => !plants.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </li>
        </ul>
      </fieldset>
      <fieldset className="noprint">
        <legend>What applies to you</legend>
        <ul className="topics">{SITUATIONS.map(s => <li key={s.word}><button aria-pressed={situations.includes(s.word)} onClick={() => flipSituation(s.word)}>{s.name}</button></li>)}</ul>
      </fieldset>
      <div aria-live="polite">{(plants.length > 0 || situations.length > 0) && <Result chosen={{ plants, situations }} onPlant={onPlant} />}</div>
    </>
  )
}

function Result({ chosen, onPlant }: { chosen: Chosen; onPlant: ((id: PlantId) => void) | undefined }) {
  const { plants, situations } = chosen
  const [found, setFound] = useState<Checked[] | null>(null), [copied, setCopied] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let left = false
    setCopied(false)
    void check({ plants, situations }).then(f => !left && setFound(f))
    return () => void (left = true)
  }, [plants, situations])
  if (!found) return null
  const common = inCommon(plants), silent = PLANTS.length - found.length
  return (
    <div className="check" ref={box}>
      <h3>
        {plants.length ? listed(plants.map(p => plantById(p).name)) : 'All 30 plants'}
        {situations.length > 0 && <small>{listed(situations.map((w, i) => (i ? lower(situationName(w)) : situationName(w))))}</small>}
      </h3>
      <p className="safety">These are notes from studies, not advice. Before you use any of these plants, ask a doctor or a pharmacist, and show them this list.</p>
      <div className="row noprint">
        <button className="primary" onClick={() => {
          box.current?.querySelectorAll<HTMLDetailsElement>('details.others').forEach(d => (d.open = true)) // paper cannot be opened
          setTimeout(print)
        }}>Print</button>
        <button onClick={() => void navigator.clipboard.writeText(checkAsText(chosen, found)).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy as text'}</button>
      </div>
      {common.length > 0 && (
        <div className="common">
          <p>The notes about more than one of your plants mention:</p>
          <ul>{common.map(c => <li key={c.word}><b>{c.name}</b> {listed(c.plants.map(p => plantById(p).name))}</li>)}</ul>
          <p>What they do together was not looked at here.</p>
        </div>
      )}
      {found.map(({ plant, fits, others, silent }) => (
        <section key={plant} aria-label={plantById(plant).name}>
          <PlantLink id={plant} onPlant={onPlant} />
          {fits.length > 0 && <ul className="findings">{fits.map(f => <Finding key={f.claim.text} claim={f.claim} plant={plant} />)}</ul>}
          {plants.length > 0 && silent.length > 0 && (
            <p className="unmentioned">No note about {plantById(plant).name} mentions {listed(silent.map(w => `“${lower(situationName(w))}”`))}. That does not mean it is safe.</p>
          )}
          {others.length > 0 && (situations.length ? (
            <details className="others">
              <summary>{others.length} other {others.length === 1 ? 'note' : 'notes'} about its risks</summary>
              <ul className="findings">{others.map(c => <Finding key={c.text} claim={c} plant={plant} />)}</ul>
            </details>
          ) : (
            <ul className="findings">{others.map(c => <Finding key={c.text} claim={c} plant={plant} />)}</ul>
          ))}
          {!fits.length && !others.length && <p className="unmentioned">The app has no note about its risks. That does not mean there are none.</p>}
        </section>
      ))}
      {!plants.length && (
        <p className="unmentioned">
          {found.length ? `The notes about the other ${silent} plants do not mention this. That does not mean they are safe.` : 'No note about any of the 30 plants mentions this. That does not mean they are safe.'}
        </p>
      )}
    </div>
  )
}
