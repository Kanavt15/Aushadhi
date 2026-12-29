import type { PlantId } from '../plants'
import { Board } from '../ui/Board'
import { sourcesOf } from '../ui/counts'
import { Mark } from '../ui/Evidence'
import { links } from '../ui/links'

export function PlantTile({ id, as = 'h3' }: { id: PlantId; as?: 'h2' | 'h3' }) {
  const n = sourcesOf(id)
  return (
    <a className="tile" href={links.plant(id)}>
      <img src={links.photo(id, '-small')} alt="" width="560" height="420" loading="lazy" />
      <Board plant={id} as={as} />
      <span className="count">
        <span className="marks" aria-hidden="true">
          {(['people', 'mixed', 'none'] as const).flatMap(tested => Array.from({ length: n[tested] }, (_, i) => <Mark key={tested + i} tested={tested} />))}
        </span>
        {n.all} sources, {n.people ? `${n.people} with tests in people` : 'none with tests in people'}
      </span>
    </a>
  )
}
