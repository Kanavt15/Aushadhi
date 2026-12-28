import { PLANTS_BY_AREA } from '../plants'
import { useStore } from '../store'
import { AskButton } from './AskPanel'

/** The same plants as a plain page: for screen readers, by choice, or when the browser cannot draw the garden. */
export function PlantList({ failed = false }: { failed?: boolean }) {
  return (
    <main className="list">
      <div>
        <h1>Aushadhi</h1>
        {failed ? (
          <p>
            The 3D garden could not start in this browser. Try Chrome, Edge or Safari with hardware acceleration on. The
            plants are listed below.
          </p>
        ) : (
          <button onClick={() => useStore.setState({ list: false })}>Back to the 3D garden</button>
        )}{' '}
        <AskButton />
        {PLANTS_BY_AREA.map(({ area, name, plants }) => (
          <section key={area} aria-label={name}>
            <h2>{name}</h2>
            <ul>
              {plants.map(p => (
                <li key={p.id}>
                  <h3>{p.name}</h3>
                  <i lang="la">{p.botanicalName}</i>
                  <p>{p.description}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
