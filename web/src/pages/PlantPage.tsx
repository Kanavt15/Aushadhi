import { useEffect, useState } from 'react'
import { AREA_NAMES, plantById, PLANTS, type PlantId } from '../plants'
import { Board } from '../ui/Board'
import { Articles, Made, Names, Topics, useNotes } from '../ui/facts'
import { links } from '../ui/links'
import { RealPhotos } from '../ui/RealPhotos'
import { PlantTile } from './PlantTile'
import { Site } from './Site'

export function PlantPage({ id }: { id: PlantId }) {
  const plant = plantById(id), { notes, failed } = useNotes(id)
  const [root, setRoot] = useState(false)
  const hasRoot = 'root' in plant.model && !!plant.model.root
  useEffect(() => void (document.title = `${plant.name} (${plant.botanicalName}), Aushadhi`), [plant])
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
          <div className="about">
            <p>{plant.description}</p>
            <div className="actions">
              <a className="button ask" href={links.inGarden(id, 'ask')}>Ask about {plant.name}</a>
              <a className="button" href={links.inGarden(id, 'walk')}>Stand in front of it</a>
              <a className="button" href={links.inGarden(id)}>See it in the garden</a>
              <a className="button" href={links.check(id)}>Check it with my medicines</a>
            </div>
          </div>
          <div><Names id={id} /></div>
        </div>
        <RealPhotos id={id} />

        {failed && <p className="body">The notes did not load. Check your connection and reload the page.</p>}
        {notes && (
          <>
            <div className="notes"><Topics id={id} notes={notes} /><Made notes={notes} /></div>
            <Articles id={id} articles={notes.articles} />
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
