import { EVIDENCE, type Evidence } from '../ask/types'
import { splitViews } from '../garden/camera/split'
import { AREA_NAMES, plantById, type PlantId } from '../plants'
import { useAsk } from '../ask/store'
import { useStore } from '../store'
import { kindsOf } from './counts'
import { TOPIC_NAMES, useNotes } from './facts'
import { Finding } from './Finding'
import { coverOf } from './layout'
import { PART_NAMES } from './PlantSheet'
import { Sheet } from './Sheet'
import { visit } from './view'
import { useWindowSize } from './useWindowSize'

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join())

/** What can be said about the plants without asking: how they look, what was found about each, and how much there is to read. */
export function CompareSheet() {
  const { garden, compared } = useStore()
  if (!garden || !compared.length) return null
  const plants = compared.map(plantById), names = list(plants.map(p => p.name))
  const kinds = (Object.keys(EVIDENCE) as Evidence[]).filter(kind => compared.some(id => kindsOf(id)[kind]))
  return (
    <Sheet label="Compare" title="Side by side">
      <table className="compare">
        <thead>
          <tr><td />{plants.map(p => <th key={p.id} scope="col"><button className="link" onClick={() => visit(p.id as PlantId)}>{p.name}</button><br /><i lang="la">{p.botanicalName}</i></th>)}</tr>
        </thead>
        <tbody>
          <tr><th scope="row">Where</th>{plants.map(p => <td key={p.id}>{AREA_NAMES[p.area]}</td>)}</tr>
          <tr><th scope="row">Looks like</th>{plants.map(p => <td key={p.id}>{p.description}</td>)}</tr>
          <tr><th scope="row">Parts shown</th>{compared.map(id => <td key={id}>{garden.partsOf(id).map(part => PART_NAMES[part]).join(', ')}</td>)}</tr>
          <tr className="group"><th scope="rowgroup" colSpan={plants.length + 1}>Sources in this app</th></tr>
          {kinds.map(kind => <tr key={kind}><th scope="row">{EVIDENCE[kind][0]}</th>{compared.map(id => <td key={id}>{kindsOf(id)[kind] ?? 0}</td>)}</tr>)}
        </tbody>
      </table>
      <p className="unmentioned">More sources do not mean that a plant works better. They show how much there is to read.</p>
      <button className="primary" onClick={() => {
        useAsk.setState({ draft: `Compare ${names} for ` })
        document.querySelector<HTMLInputElement>('.askbar input')?.focus()
      }}>Ask about {plants.length === 2 ? 'both' : 'all three'}</button>
      {(['risks', 'people'] as const).map(topic => (
        <section key={topic} className={`topic ${topic}`} aria-label={TOPIC_NAMES[topic][0]}>
          <h2>{TOPIC_NAMES[topic][0]}</h2>
          {compared.map(id => <Some key={id} id={id} topic={topic} />)}
        </section>
      ))}
    </Sheet>
  )
}

/** The first notes of a plant. The rest are on its own sheet. */
function Some({ id, topic }: { id: PlantId; topic: 'risks' | 'people' }) {
  const claims = useNotes(id).notes?.topics[topic].claims
  if (!claims) return null
  return (
    <>
      <h3>{plantById(id).name}</h3>
      {claims.length ? <ul className="findings">{claims.slice(0, 2).map(c => <Finding key={c.text} claim={c} plant={id} />)}</ul> : <p>{topic === 'risks' ? 'The app found no risks in its sources. That does not mean there are none.' : 'No note from studies in people.'}</p>}
      {claims.length > 2 && <p><button className="link" onClick={() => visit(id)}>All {claims.length} notes about {plantById(id).name}</button></p>}
    </>
  )
}

/** The name of each plant above its view. */
export function CompareLabels() {
  const compared = useStore(s => s.compared)
  const { width, height } = useWindowSize()
  if (!compared.length) return null
  const views = splitViews(width, height, compared.length, coverOf(width, height, true, null))
  return (
    <div className="labels" aria-hidden="true">
      {views.map((view, i) => <span key={compared[i]} className="board" style={{ left: view.left + view.width / 2 + view.shiftX }}>{plantById(compared[i]!).name}</span>)}
      {views.slice(1).map(view => <hr key={view.left} style={{ left: view.left }} />)}
    </div>
  )
}
