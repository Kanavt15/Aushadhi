import { useId, useMemo, useState } from 'react'
import { DICTIONARIES, withWords } from '../words'

/** A text in which medical words can be tapped. The explanation opens under the text, so it covers nothing. */
export function Words({ text }: { text: string }) {
  const parts = useMemo(() => withWords(text), [text]), id = useId()
  const [open, setOpen] = useState<string | null>(null)
  const meaning = parts.find(p => typeof p !== 'string' && p.text === open) as Exclude<(typeof parts)[number], string> | undefined
  return (
    <>
      {parts.map((p, i) => typeof p === 'string' ? p : (
        <button key={i} className="word" aria-expanded={p.text === open} aria-controls={id} onClick={() => setOpen(p.text === open ? null : p.text)}>{p.text}</button>
      ))}
      <span id={id} className="meaning" role="status" hidden={!meaning}>
        {meaning && <><b>{meaning.text}:</b> {meaning.meaning.says} <a href={meaning.meaning.url} target="_blank" rel="noreferrer">{DICTIONARIES[meaning.meaning.from]}</a></>}
      </span>
    </>
  )
}
