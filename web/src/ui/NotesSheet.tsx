import { useState } from 'react'
import { asText, byPlant, clearKept, toggleKept, useKept } from '../kept'
import { plantById } from '../plants'
import { EvidenceLabel } from './Evidence'
import { Sheet } from './Sheet'

/** The findings a visitor kept, ready to print or to copy. */
export function NotesSheet() {
  const kept = useKept(s => s.kept)
  const [copied, setCopied] = useState(false), [sure, setSure] = useState(false)
  return (
    <Sheet label="Kept notes" title="Kept notes">
      {kept.length ? (
        <>
          <p>You can print these and show them to a doctor or a pharmacist. They are stored only in this browser.</p>
          <div className="row noprint">
            <button className="primary" onClick={() => print()}>Print</button>
            <button onClick={() => void navigator.clipboard.writeText(asText(kept)).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy as text'}</button>
            <button onClick={() => (sure ? (clearKept(), setSure(false)) : setSure(true))} onBlur={() => setSure(false)}>{sure ? `Yes, remove all ${kept.length}` : 'Remove all'}</button>
          </div>
          {byPlant(kept).map(({ id, kept }) => (
            <section key={id} aria-label={plantById(id).name}>
              <h3>{plantById(id).name} <i lang="la">{plantById(id).botanicalName}</i></h3>
              <ul className="findings">
                {kept.map(k => (
                  <li key={k.text} className="finding">
                    <p>{k.text}</p>
                    <EvidenceLabel evidence={k.evidence} />
                    <p className="from">{k.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}</p>
                    <button className="keep noprint" onClick={() => toggleKept(id, { ...k, sources: [] })}>Remove</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="unmentioned">For education only. These notes are not medical advice.</p>
        </>
      ) : (
        <p>Nothing kept yet. Every finding has a “Keep” button. What you keep is listed here with its sources, so that you can print it or show it to a doctor.</p>
      )}
    </Sheet>
  )
}
