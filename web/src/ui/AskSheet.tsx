import { useEffect, useRef, useState } from 'react'
import type { Answer } from '../ask/answer'
import { questionsAbout, STARTERS } from '../ask/questions'
import savedAnswers from '../ask/saved.json'
import { ask, showSaved, useAsk } from '../ask/store'
import type { AskEvent, Claim } from '../ask/types'
import { canRead, read, spoken, stopReading, useVoice } from '../ask/voice'
import { perform } from '../garden/actions'
import { plantById, type PlantId } from '../plants'
import { useStore } from '../store'
import { askNow } from './AskBar'
import { Mark, TESTED, TESTED_NAMES } from './Evidence'
import { Finding, Passage } from './Finding'
import { links } from './links'
import { Sheet } from './Sheet'
import { openCheck, openSheet, visit } from './view'

/** Answers of the language model, recorded with evals/save_answers.py. */
const saved = savedAnswers as { recorded: string; model: string; answers: { question: string; events: unknown[] }[] }
const STEPS = { understanding: 'Reading the question…', searching: 'Searching the sources…', answering: 'Writing from the sources…' }
const PROBLEMS: Partial<Record<string, string>> = {
  limit: 'The limit for questions has been reached for now. Please try again later.',
  error: 'The answer did not arrive. Check your connection, then ask again.',
}
const BY: Record<Answer['by'], string> = {
  device: 'Found on your device, in the notes and sources of this app. Your question was not sent anywhere.',
  server: 'Written by a language model, only from the sources below.',
  saved: `Saved answer from ${saved.recorded}, written by ${saved.model} from the sources below.`,
}

export function AskSheet() {
  const answers = useAsk(s => s.answers), last = answers.at(-1)?.id
  const end = useRef<HTMLLIElement>(null)
  useEffect(() => void end.current?.scrollIntoView({ block: 'start' }), [last])
  useEffect(() => stopReading, [])
  return (
    <Sheet
      label="Ask the garden" title="Ask the garden"
      foot={<p>For education only. It does not diagnose, prescribe or give doses. In an emergency, call <a href="tel:112">112</a>. <a href={links.results}>How well does it answer?</a></p>}
    >
      {!answers.length && <Start />}
      <ol className="thread">
        {answers.map(a => <li key={a.id} ref={a.id === last ? end : null}><AnswerView answer={a} last={a.id === last} /></li>)}
      </ol>
      {answers.length > 0 && <Saved />}
    </Sheet>
  )
}

function Start() {
  return (
    <>
      <p>Ask about any of the 30 plants. The garden shows you the plant, the kind of evidence, and the exact words of the source.</p>
      <ul className="asks" aria-label="Example questions">{STARTERS.slice(0, 6).map(q => <li key={q}><button onClick={() => askNow(q)}>{q}</button></li>)}</ul>
      <Saved />
    </>
  )
}

/** With a server, a language model writes the answers. Without one, these show what that looks like. */
function Saved() {
  if (useAsk(s => s.server) === 'live') return null
  return (
    <details className="saved">
      <summary>Five answers that a language model wrote earlier</summary>
      <ul className="asks" aria-label="Saved answers">{saved.answers.map(a => <li key={a.question}><button onClick={() => showSaved(a.question, a.events as AskEvent[])}>{a.question}</button></li>)}</ul>
    </details>
  )
}

function AnswerView({ answer, last }: { answer: Answer; last: boolean }) {
  const garden = useStore(s => s.garden)
  const { claims, outcome, plants, step } = answer
  const emergency = outcome === 'emergency' ? answer.text : answer.urgent
  const text = outcome === 'emergency' ? null : (answer.text ?? PROBLEMS[outcome ?? ''])
  // An answer about several plants says which finding belongs to which.
  const about = [...new Set(claims.map(c => c.plant))], only = plants.length === 1 ? plants[0] : undefined
  const asked = new Set([answer.question, ...useAsk.getState().answers.map(a => a.question)])
  return (
    <article className="answer" aria-busy={step !== null}>
      <h3>{answer.question}</h3>
      <div aria-live="polite">
        {emergency && (
          <div className="emergency" role="alert">
            <a href="tel:112">Call 112</a>
            <p>{emergency}</p>
          </div>
        )}
        {text && <p className="says">{text}</p>}
        {answer.safety && <p className="safety">{answer.safety}</p>}
        {claims.length > 0 && step === null && <Tally claims={claims} />}
        {about.map(plant => (
          <div key={plant ?? ''}>
            {plant && about.length > 1 && <h4><button className="link" onClick={() => visit(plant)}>{plantById(plant).name}</button></h4>}
            <ul className="findings">{claims.filter(c => c.plant === plant).map(c => <Finding key={c.text} claim={c} plant={only} meaning />)}</ul>
          </div>
        ))}
        {answer.missing.length > 0 && step === null && (
          <p className="unmentioned">No source {only ? `about ${plantById(only).name} ` : ''}mentions {answer.missing.map(w => `“${w}”`).join(' or ')}.</p>
        )}
        {step && <p className="step" role="status">{STEPS[step]}</p>}
      </div>
      {answer.options.length > 0 && (
        <div className="row" role="group" aria-label="Which plant?">
          {answer.options.map(o => <button key={o.plantId} onClick={() => void ask(answer.question, o.plantId)}><i lang="la">{o.name}</i></button>)}
        </div>
      )}
      {answer.closest.length > 0 && (
        <details className="closest">
          <summary>Read the closest passages</summary>
          {answer.closest.map(s => <Passage key={s.id} source={s} />)}
        </details>
      )}
      {step === null && (
        <>
          <div className="row" role="group" aria-label="With this answer">
            {garden && answer.actions.length > 0 && <button onClick={() => perform(garden, answer.actions)}>Show it in the garden</button>}
            {only && <button onClick={() => openPlant(only)}>All about {plantById(only).name}</button>}
            {answer.safety && <button onClick={() => openCheck(only)}>Check my plants and medicines</button>}
            {claims.length > 0 && canRead && <ReadAloud answer={answer} />}
            {outcome !== 'emergency' && answer.by !== 'saved' && <Share question={answer.question} plant={only} />}
          </div>
          {claims.length > 0 && <p className="by">{BY[answer.by]}</p>}
          {last && only && outcome !== 'emergency' && (
            <ul className="asks" aria-label="Ask next">{questionsAbout(only).filter(q => !asked.has(q)).slice(0, 2).map(q => <li key={q}><button onClick={() => askNow(q, only)}>{q}</button></li>)}</ul>
          )}
        </>
      )}
    </article>
  )
}

/** Turns from an answer to the sheet of a plant. */
export function openPlant(id: PlantId) {
  const { garden, plant } = useStore.getState()
  if (!garden) return void (location.href = links.plant(id))
  openSheet('plant')
  if (plant !== id) garden.flyTo(id)
}

/** How many of the findings come from tests in people. */
function Tally({ claims }: { claims: readonly Claim[] }) {
  return (
    <p className="tally">
      {(['people', 'mixed', 'none'] as const).map(tested => {
        const n = claims.filter(c => TESTED[c.evidence] === tested).length
        return n > 0 && <span key={tested}><Mark tested={tested} /> {n} {TESTED_NAMES[tested].toLowerCase()}</span>
      })}
    </p>
  )
}

/** A link that asks the same question again. It is made only when the visitor asks for it, because it holds their question. */
function Share({ question, plant }: { question: string; plant: PlantId | undefined }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = links.question(question, plant)
    // Phones have a menu of their own for this. Closing it is not an error.
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) return navigator.share({ url }).catch(() => {})
    await navigator.clipboard.writeText(url)
    setCopied(true)
  }
  return <button onClick={() => void share()}>{copied ? 'Link copied, with your question in it' : 'Share this question'}</button>
}

function ReadAloud({ answer }: { answer: Answer }) {
  const reading = useVoice(s => s.reading)
  return <button onClick={() => (reading ? stopReading() : read(spoken(answer)))}>{reading ? 'Stop reading' : 'Read aloud'}</button>
}
