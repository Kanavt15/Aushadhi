import { PLANTS } from '../plants'
import { AskButton } from './AskPanel'
import { Board } from './Board'
import { links } from './links'

/** When the browser cannot draw the garden: the boards of all plants, each leading to its page. */
export function FailedView() {
  return (
    <main className="failed">
      <h1>Aushadhi</h1>
      <p>
        The 3D garden could not start in this browser. Try Chrome, Edge or Safari with hardware acceleration on. You can still ask
        questions, and every plant has a page.
      </p>
      <AskButton />
      <ul>{PLANTS.map(p => <li key={p.id}><a href={links.plant(p.id)}><Board plant={p.id} as="h2" botanical /></a></li>)}</ul>
    </main>
  )
}
