import type { Claim, Source } from '../ask/types'
import { toggleKept, useKept } from '../kept'
import type { PlantId } from '../plants'
import { EvidenceLabel } from './Evidence'
import { Icon } from './Icon'
import { Words } from './Words'

type Shown = Omit<Claim, 'language'> & { language?: string }

/** One finding, its kind of evidence, and the exact text it comes from. It looks the same wherever it is shown. */
export function Finding({ claim, plant, meaning = false }: { claim: Shown; plant?: PlantId | undefined; /** Says what the kind of evidence means. */ meaning?: boolean }) {
  const { text, quote, language, evidence, sources } = claim, about = claim.plant ?? plant
  return (
    <li className="finding">
      <p lang={language}><Words text={quote ? `“${text}”` : text} /></p>
      <EvidenceLabel evidence={evidence} meaning={meaning} />
      <div className="finding-more">
        {sources.length > 0 && (
          <details>
            <summary>{sources.length > 1 ? `Read the ${sources.length} sources` : 'Read the source'}</summary>
            {sources.map(s => <Passage key={s.id} source={s} quote={quote ? text : undefined} />)}
          </details>
        )}
        <p className="paper">{[...new Map(sources.map(s => [s.url, s])).values()].map(s => <a key={s.url} href={s.url}>{s.title}</a>)}</p>
        {about && <Keep plant={about} claim={claim} />}
      </div>
    </li>
  )
}

function Keep({ plant, claim }: { plant: PlantId; claim: Shown }) {
  const kept = useKept(s => s.kept.some(k => k.plant === plant && k.text === claim.text))
  return <button className="keep" aria-pressed={kept} onClick={() => toggleKept(plant, claim)}><Icon name="keep" />{kept ? 'Kept' : 'Keep'}</button>
}

export function Passage({ source, quote }: { source: Source; quote?: string | undefined }) {
  const { title, section, passage, url, licence, year } = source, at = quote ? passage.indexOf(quote) : -1
  return (
    <figure>
      <blockquote>{at < 0 ? passage : <>{passage.slice(0, at)}<mark>{quote}</mark>{passage.slice(at + quote!.length)}</>}</blockquote>
      <figcaption>
        <a href={url} target="_blank" rel="noreferrer">{title}</a>, {section}. {year && `${year}. `}Licence: {licence}.
        {source.id.startsWith('livertox') && ' From LiverTox, National Library of Medicine, which does not endorse this site.'}
      </figcaption>
    </figure>
  )
}
