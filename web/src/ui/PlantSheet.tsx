import type { PlantPart } from '../plants/schema'
import { realPhotos } from '../plants/real'
import { isPlantId, plantById, PLANTS, type PlantId } from '../plants'
import { TOPICS } from '../notes'
import { useStore } from '../store'
import { askNow } from './AskBar'
import { questionsAbout } from '../ask/questions'
import { Board } from './Board'
import { Articles, Made, Names, TOPIC_NAMES, Topics, useNotes } from './facts'
import { links } from './links'
import { RealPhotos } from './RealPhotos'
import { Sheet } from './Sheet'
import { openCheck, visit } from './view'

export const PART_NAMES: Record<PlantPart, string> = {
  leaf: 'Leaves', flower: 'Flowers', fruit: 'Fruit', stem: 'Stems', bark: 'Bark', resin: 'Resin', root: 'Roots',
}

/** Everything about one plant, beside the plant. */
export function PlantSheet({ id }: { id: PlantId }) {
  const { garden, part, walking } = useStore(), plant = plantById(id)
  const { notes, failed } = useNotes(id)
  return (
    <Sheet label={plant.name} top={<Board plant={id} as="h2" botanical />}>
      <p className="lead">{plant.description}</p>
      {garden && (
        <div className="row" role="group" aria-label="Light up a part">
          {garden.partsOf(id).map(p => (
            <button key={p} aria-pressed={p === part} onClick={() => garden.highlightPart(id, p === part ? null : p)}>{PART_NAMES[p]}</button>
          ))}
        </div>
      )}
      <ul className="asks" aria-label={`Ask about ${plant.name}`}>{questionsAbout(id).map(q => <li key={q}><button onClick={() => askNow(q, id)}>{q}</button></li>)}</ul>
      <div className="row">
        {garden && !walking && <button onClick={() => garden.walk(true)}>Stand in front of it</button>}
        <button onClick={() => openCheck(id)}>Check it with my medicines</button>
        {garden && (
          <select aria-label={`Compare ${plant.name} with`} value="" onChange={e => isPlantId(e.target.value) && garden.compare([id, e.target.value])}>
            <option value="" disabled>Compare with…</option>
            {PLANTS.filter(p => p.id !== id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
      </div>

      {failed && <p>The notes did not load. Check your connection, then open the plant again.</p>}
      {notes && (
        <>
          <nav className="jump" aria-label="On this sheet">
            {TOPICS.map(t => <a key={t} href={`#${t}`} onClick={jump}>{TOPIC_NAMES[t][1]} <b>{notes.topics[t].claims.length}</b></a>)}
            <a href="#real" onClick={jump}>Photographs <b>{realPhotos(id).length}</b></a>
            <a href="#sources" onClick={jump}>Sources <b>{notes.articles.length}</b></a>
          </nav>
          <Topics id={id} notes={notes} />
          <RealPhotos id={id} />
          <section aria-labelledby="names" className="topic"><h2 id="names">Names and origin</h2><Names id={id} onPlant={visit} /></section>
          <Articles id={id} articles={notes.articles} />
          <Made notes={notes} />
        </>
      )}
      <p><a href={links.plant(id)}>Open the page of {plant.name}</a></p>
    </Sheet>
  )
}

/** Scrolls the sheet without changing the address, which would count as a step back in the browser. */
function jump(e: React.MouseEvent<HTMLAnchorElement>) {
  e.preventDefault()
  const heading = document.getElementById(e.currentTarget.hash.slice(1))
  heading?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  heading?.setAttribute('tabindex', '-1')
  heading?.focus({ preventScroll: true })
}
