import { PLANTS } from '../plants'

/** The same plants as a plain page, for browsers that cannot draw the garden. */
export function PlantList() {
  return (
    <main className="list">
      <h1>Aushadhi</h1>
      <p>
        The 3D garden could not start in this browser. Try Chrome, Edge or Safari with hardware acceleration on. The
        plants are listed below.
      </p>
      <ul>
        {PLANTS.map(p => (
          <li key={p.id}>
            <h2>{p.name}</h2>
            <i lang="la">{p.botanicalName}</i>
            <p>{p.description}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
