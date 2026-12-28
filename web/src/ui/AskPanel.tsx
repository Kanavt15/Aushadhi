import { useEffect, useRef, useState } from 'react'
import savedAnswers from '../ask/saved.json'
import type { Answer } from '../ask/answer'
import { ask, openAsk, showSaved, useAsk } from '../ask/store'
import { EVIDENCE, type AskEvent, type Evidence, type Source } from '../ask/types'
import { plantById } from '../plants'
import { useStore } from '../store'

/** Real answers, recorded with evals/save_answers.py. */
const saved = savedAnswers as { recorded: string; answers: { question: string; events: unknown[] }[] }
const EXAMPLES = ['Does ashwagandha help people sleep?', 'क्या हल्दी से लिवर को नुकसान हो सकता है?', 'गुळवेल कशासाठी वापरतात?']
const STEPS = { understanding: 'Reading the question…', searching: 'Searching the sources…', answering: 'Writing from the sources…' }
const PROBLEMS: Partial<Record<string, string>> = {
  limit: 'The limit for questions has been reached for now. Please try again later.',
  error: 'Something went wrong before the answer was finished. Please try again.',
}

export function AskButton() {
  const open = useAsk(s => s.open)
  return (
    <button className="ask-button" aria-expanded={open} aria-controls="ask" onClick={() => (open ? useAsk.setState({ open: false }) : void openAsk())}>
      Ask
    </button>
  )
}

export function AskPanel() {
  const { open, api, answer } = useAsk()
  const [question, setQuestion] = useState('')
  const [source, setSource] = useState<Source | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  useEffect(() => setSource(null), [answer?.question])
  if (!open) return null

  const send = (text: string) => {
    if (text.trim().length < 2) return
    void ask(text.trim())
    setQuestion('') // the question stays above its answer
  }
  return (
    <section id="ask" className="ask" aria-label="Ask the garden" onKeyDown={e => e.key === 'Escape' && useAsk.setState({ open: false })}>
      <div className="ask-head">
        <h2>Ask the garden</h2>
        <button aria-label="Close" onClick={() => useAsk.setState({ open: false })}>✕</button>
      </div>
      {api === 'saved' ? (
        <p className="note">Live answers are not available right now. These are saved answers, recorded on {saved.recorded}.</p>
      ) : (
        <form onSubmit={e => (e.preventDefault(), send(question))}>
          <input ref={input} value={question} maxLength={300} onChange={e => setQuestion(e.target.value)} aria-label="Your question" placeholder="English, हिन्दी or मराठी" />
          <button type="submit">Ask</button>
        </form>
      )}
      <div className="ask-body">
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
      <p className="ask-foot">For education only. It does not diagnose, prescribe or give doses. In an emergency, call <a href="tel:112">112</a>.</p>
    </section>
  )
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
              {c.sources.map(s => (
                <button key={s.id} className="cite" aria-label={`Source ${number(s)}: ${s.title}`} title={s.title} onClick={() => onSource(s)}>{number(s)}</button>
              ))}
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
      {garden && answer.plants.length > 0 && (
        <div className="options" role="group" aria-label="Show in the garden">
          {answer.plants.map(p => <button key={p} onClick={() => garden.flyTo(p)}>Show {plantById(p).name}</button>)}
        </div>
      )}
    </article>
  )
}

function EvidenceLabel({ evidence }: { evidence: Evidence }) {
  const [name, meaning] = EVIDENCE[evidence]
  return <span className={`evidence ${evidence}`}><b>{name}</b> {meaning}</span>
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
