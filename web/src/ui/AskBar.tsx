import { useEffect, useRef, useState } from 'react'
import { suggest } from '../ask/questions'
import { ask, getReady, useAsk } from '../ask/store'
import { canListen, listen, stopListening, useVoice, VOICE_LANGUAGES, type VoiceLanguage } from '../ask/voice'
import { useStore } from '../store'
import { boardNames } from '../plants/names'
import { plantById, type PlantId } from '../plants'
import { Icon } from './Icon'
import { PHONE } from './layout'
import { links } from './links'
import { useWindowSize } from './useWindowSize'
import { openSheet, toggleSheet, useView, visit } from './view'

/** Asks, and shows the answer beside the garden. Give the plant if the visitor chose the question at that plant. */
export function askNow(question: string, plant?: PlantId) {
  const text = question.trim()
  if (text.length < 2) return
  void ask(text, plant)
  useAsk.setState({ draft: '' }) // the question stays above its answer
  openSheet('ask')
}

/** The one place to ask. It is always on screen. */
export function AskBar() {
  const draft = useAsk(s => s.draft)
  const plant = useStore(s => s.plant), garden = useStore(s => s.garden)
  const sheet = useView(s => s.sheet)
  const { listening, problem } = useVoice(), { width } = useWindowSize()
  const [open, setOpen] = useState<'suggestions' | 'languages' | null>(null)
  const form = useRef<HTMLFormElement>(null), input = useRef<HTMLInputElement>(null)
  const setDraft = (text: string) => useAsk.setState({ draft: text })

  useEffect(() => {
    // As on many sites, a slash leads to the search box.
    const slash = (e: KeyboardEvent) => {
      if (e.key !== '/' || (e.target instanceof Element && e.target.closest('input, textarea, select'))) return
      e.preventDefault()
      input.current?.focus()
    }
    addEventListener('keydown', slash)
    return () => removeEventListener('keydown', slash)
  }, [])

  const send = (text: string, about?: PlantId) => {
    if (text.trim().length < 2) return input.current?.focus()
    stopListening()
    setOpen(null)
    if (matchMedia('(pointer: coarse)').matches) input.current?.blur() // the keyboard would cover the answer
    askNow(text, about)
  }
  const { plants, questions } = open === 'suggestions' ? suggest(draft, plant) : { plants: [], questions: [] }
  /** The arrow keys move through what is offered. */
  const move = (e: React.KeyboardEvent, by: number) => {
    const all = [input.current!, ...form.current!.querySelectorAll<HTMLElement>('.offers button, .offers a')]
    e.preventDefault()
    all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus()
  }

  return (
    <form
      ref={form} className="askbar" aria-label="Ask a question"
      onSubmit={e => (e.preventDefault(), send(draft))}
      onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setOpen(null)}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setOpen(null)
          input.current?.focus()
        } else if (open && e.key === 'ArrowDown') move(e, 1)
        else if (open && e.key === 'ArrowUp') move(e, -1)
      }}
    >
      {plants.length + questions.length > 0 && (
        <ul className="offers" aria-label="Suggestions">
          {plants.map(id => (
            <li key={id}>
              {garden ? <button type="button" onClick={() => (setOpen(null), setDraft(''), visit(id))}><b>{plantById(id).name}</b><span lang="hi">{boardNames(id).join(' ')}</span></button>
                : <a href={links.plant(id)}><b>{plantById(id).name}</b><span lang="hi">{boardNames(id).join(' ')}</span></a>}
            </li>
          ))}
          {questions.map(q => <li key={q.text}><button type="button" onClick={() => send(q.text, q.plant)}>{q.text}</button></li>)}
        </ul>
      )}
      {open === 'languages' && (
        <div className="offers languages" role="group" aria-label="Language to speak in">
          <p>Which language will you speak? Your browser’s speech service hears you, not this app.</p>
          {(Object.entries(VOICE_LANGUAGES) as [VoiceLanguage, readonly [string, string]][]).map(([id, [, name]]) => (
            <button key={id} type="button" lang={id} onClick={() => {
              setOpen(null)
              void getReady()
              listen(id, (text, final) => (final ? send(text) : setDraft(text)))
            }}>{name}</button>
          ))}
        </div>
      )}
      {(listening || problem) && <p className="heard" role="status">{listening ? 'Listening…' : problem}</p>}
      <input
        ref={input} value={draft} maxLength={300} aria-label="Your question" autoComplete="off" enterKeyHint="send"
        placeholder={plant ? `Ask about ${plantById(plant).name}` : width > PHONE ? 'Ask in English, हिन्दी or मराठी' : 'English, हिन्दी, मराठी'}
        onFocus={() => {
          setOpen('suggestions')
          void getReady()
        }}
        onChange={e => {
          setDraft(e.target.value)
          setOpen('suggestions')
          useVoice.setState({ problem: null })
        }}
      />
      {canListen && (
        <button type="button" className="tool" aria-label={listening ? 'Stop listening' : 'Speak'} aria-pressed={listening}
          onClick={() => (listening ? stopListening() : setOpen(open === 'languages' ? null : 'languages'))}><Icon name="mic" /></button>
      )}
      <button type="button" className="tool" aria-label="Name a plant from a photo" aria-pressed={sheet === 'photo'} onClick={() => toggleSheet('photo')}><Icon name="camera" /></button>
      <button type="submit" className="send">Ask</button>
    </form>
  )
}
