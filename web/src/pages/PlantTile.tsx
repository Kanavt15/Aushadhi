import counts from '../../../data/evidence_counts.json'
import type { Evidence } from '../ask/types'
import type { PlantId } from '../plants'
import { Board } from '../ui/Board'
import { Mark, TESTED } from '../ui/Evidence'
import { links } from '../ui/links'

/** How many sources of each kind the app has for a plant. */
export function sourcesOf(id: PlantId) {
  const of = { people: 0, mixed: 0, none: 0 }
  for (const [kind, n] of Object.entries((counts as Record<string, Partial<Record<Evidence, number>>>)[id] ?? {})) of[TESTED[kind as Evidence]] += n
  return { ...of, all: of.people + of.mixed + of.none }
}

export function PlantTile({ id, as = 'h3' }: { id: PlantId; as?: 'h2' | 'h3' }) {
  const n = sourcesOf(id)
  return (
    <a className="tile" href={links.plant(id)}>
      <img src={links.photo(id, '-small')} alt="" width="560" height="420" loading="lazy" />
      <Board plant={id} as={as} />
      <span className="tally">
        <span className="marks" aria-hidden="true">
          {(['people', 'mixed', 'none'] as const).flatMap(tested => Array.from({ length: n[tested] }, (_, i) => <Mark key={tested + i} tested={tested} />))}
        </span>
        {n.all} sources, {n.people ? `${n.people} with tests in people` : 'none with tests in people'}
      </span>
    </a>
  )
}
