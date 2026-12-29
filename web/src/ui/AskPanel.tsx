import { useEffect, useRef, useState } from 'react'
import savedAnswers from '../ask/saved.json'
import type { Answer } from '../ask/answer'
import { ask, openAsk, showSaved, useAsk } from '../ask/store'
import type { AskEvent, Source } from '../ask/types'
import { canListen, listen, read, stopListening, stopReading, useVoice, VOICE_LANGUAGES, type VoiceLanguage } from '../ask/voice'
import { plantById } from '../plants'
import { useStore } from '../store'
import { EvidenceLabel } from './Evidence'
import { IdentifyView } from './IdentifyView'
import { links } from './links'

/** Real answers, recorded with evals/save_answers.py. */
const saved = savedAnswers as { recorded: string; model: string; answers: { question: string; events: unknown[] }[] }
const EXAMPLES = ['Does ashwagandha help people sleep?', 'क्या हल्दी से लिवर को नुकसान हो सकता है?', 'गुळवेल कशासाठी वापरतात?']
const STEPS = { understanding: 'Reading the question…', searching: 'Searching the sources…', answering: 'Writing from the sources…' }
const PROBLEMS: Partial<Record<string, string>> = {
  limit: 'The limit for questions has been reached for now. Please try again later.',
  error: 'Something went wrong before the answer was finished. Please try again.',
}

export function AskButton() {
  const open = useAsk(s => s.open)
  return (
    <button className="primary" aria-expanded={open} aria-controls="ask" onClick={() => (open ? useAsk.setState({ open: false }) : void openAsk())}>
      Ask
    </button>
  )
}

export function AskPanel() {
  const { open, api, answer, draft } = useAsk()
  const { listening, problem } = useVoice()
  const setDraft = (text: string) => useAsk.setState({ draft: text })
  const [source, setSource] = useState<Source | null>(null)
  const [photo, setPhoto] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
    else {
      stopListening()
      stopReading()
    }
  }, [open])
  useEffect(() => setSource(null), [answer?.question])
  if (!open) return null

  const send = (text: string) => {
    if (text.trim().length < 2) return
    stopListening()
    void ask(text.trim())
    setDraft('') // the question stays above its answer
  }
  return (
    <section id="ask" className="ask" aria-label="Ask the garden" onKeyDown={e => e.key === 'Escape' && useAsk.setState({ open: false })}>
      <div className="ask-head">
        <h2>Ask the garden</h2>
        <button aria-label="Close" onClick={() => useAsk.setState({ open: false })}>✕</button>
      </div>
      <div className="tabs" role="group" aria-label="Ask or identify">
        <button aria-pressed={!photo} onClick={() => setPhoto(false)}>Question</button>
        <button aria-pressed={photo} onClick={() => setPhoto(true)}>Photo of a plant</button>
      </div>
      {photo ? null : api === 'saved' ? (
        <p className="note">Live answers are not available right now. These are saved answers, written by {saved.model} on {saved.recorded}.</p>
      ) : (
        <>
          <form onSubmit={e => (e.preventDefault(), send(draft))}>
            <input ref={input} value={draft} maxLength={300} onChange={e => setDraft(e.target.value)} aria-label="Your question" placeholder="English, हिन्दी or मराठी" />
            <button className="primary" type="submit">Ask</button>
          </form>
          {canListen && <Voice onQuestion={send} onWords={setDraft} />}
        </>
      )}
      {problem && !listening && !photo && <p className="note" role="status">{problem}</p>}
      {photo && <div className="ask-body"><IdentifyView /></div>}
      <div className="ask-body" hidden={photo}>
        {api === 'waking' && !answer && <p className="note" role="status">Waking the server…</p>}
        {source ? <SourceView source={source} onBack={() => setSource(null)} /> : answer && <AnswerView answer={answer} onSource={setSource} />}
        {!source && (api === 'saved' || !answer) && (
          <ul className="examples" aria-label={api === 'saved' ? 'Saved answers' : 'Example questions'}>
            {api === 'saved'
              ? saved.answers.map(a => <li key={a.question}><button onClick={() => showSaved(a.question, a.events as AskEvent[])}>{a.question}</button></li>)
              : EXAMPLES.map(q => <li key={q}><button onClick={() => send(q)}>{q}</button></li>)}
          </ul>
        )}
      </div>
      <p className="ask-foot">For education only. It does not diagnose, prescribe or give doses. In an emergency, call <a href="tel:112">112</a>. <a href={links.results}>How well does it answer?</a></p>
    </section>
  )
}

/** Speech in one of three languages. It fills the text box, so a visitor sees what was understood. */
function Voice({ onQuestion, onWords }: { onQuestion: (text: string) => void; onWords: (text: string) => void }) {
  const listening = useVoice(s => s.listening)
  const [language, setLanguage] = useState<VoiceLanguage>(() => (['hi', 'mr'] as const).find(l => navigator.language.startsWith(l)) ?? 'en')
  return (
    <div className="voice">
      <button aria-pressed={listening} onClick={() => (listening ? stopListening() : listen(language, (text, final) => (final ? onQuestion(text) : onWords(text))))}>
        {listening ? 'Stop' : 'Speak'}
      </button>
      <select aria-label="Language to speak in" value={language} disabled={listening} onChange={e => setLanguage(e.target.value as VoiceLanguage)}>
        {Object.entries(VOICE_LANGUAGES).map(([id, [, name]]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <span className="note" role="status">{listening ? 'Listening…' : 'Your browser’s speech service hears you, not this app.'}</span>
    </div>
  )
}

function ReadAloud({ answer }: { answer: Answer }) {
  const reading = useVoice(s => s.reading)
  if (typeof speechSynthesis === 'undefined') return null
  return <button onClick={() => (reading ? stopReading() : read(answer))}>{reading ? 'Stop reading' : 'Read aloud'}</button>
}

function AnswerView({ answer, onSource }: { answer: Answer; onSource: (source: Source) => void }) {
  const garden = useStore(s => s.garden)
  const { claims, outcome } = answer
  const emergency = outcome === 'emergency' ? answer.text : answer.urgent
  const text = outcome === 'emergency' ? null : (answer.text ?? PROBLEMS[outcome ?? ''])
  const cited = [...new Map(claims.flatMap(c => c.sources).map(s => [s.id, s])).values()]
  const number = (s: Source) => cited.findIndex(c => c.id === s.id) + 1
  return (
    <article className="answer" aria-busy={answer.step !== null}>
      <h3>{answer.question}</h3>
      {answer.saved && <p className="saved">Saved answer from {saved.recorded}</p>}
      <div aria-live="polite">
        {emergency && (
          <div className="emergency" role="alert">
            <a href="tel:112">Call 112</a>
            <p>{emergency}</p>
          </div>
        )}
        {text && <p>{text}</p>}
        {answer.safety && <p className="safety">{answer.safety}</p>}
        <ul className="claims">
          {claims.map(c => (
            <li key={c.text}>
              <p lang={c.language}>{c.text}</p>
              <EvidenceLabel evidence={c.evidence} />
              <div className="cites">
                {c.sources.map(s => (
                  <button key={s.id} className="cite" aria-label={`Source ${number(s)}: ${s.title}`} title={s.title} onClick={() => onSource(s)}>Source {number(s)}</button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        {answer.step && <p className="note" role="status">{STEPS[answer.step]}</p>}
      </div>
      {answer.options.length > 0 && (
        <div className="options" role="group" aria-label="Which plant?">
          {answer.options.map(o => <button key={o.plantId} onClick={() => void ask(answer.question, o.plantId)}><i lang="la">{o.name}</i></button>)}
        </div>
      )}
      {answer.closest.length > 0 && (
        <ul className="closest" aria-label="Closest passages">
          {answer.closest.map(s => <li key={s.id}><button onClick={() => onSource(s)}>{s.title}</button></li>)}
        </ul>
      )}
      {answer.step === null && (
        <div className="options" role="group" aria-label="More">
          <ReadAloud answer={answer} />
          {garden && answer.plants.map(p => <button key={p} onClick={() => garden.flyTo(p)}>Show {plantById(p).name}</button>)}
        </div>
      )}
    </article>
  )
}

function SourceView({ source, onBack }: { source: Source; onBack: () => void }) {
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => back.current?.focus(), [source])
  const livertox = source.id.startsWith('livertox')
  return (
    <article className="source" aria-label="Source">
      <button ref={back} onClick={onBack}>Back to the answer</button>
      <h3>{source.title}</h3>
      <EvidenceLabel evidence={source.evidence} />
      <h4>{source.section}</h4>
      <blockquote>{source.passage}</blockquote>
      <p>
        {source.year && <>{source.year}. </>}Licence: {source.licence}. <a href={source.url} target="_blank" rel="noreferrer">Read the {livertox ? 'record' : 'article'}</a>
      </p>
      {livertox && <p className="note">Text from LiverTox, National Library of Medicine, which does not endorse this site.</p>}
    </article>
  )
}
