import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EVIDENCE } from '../ask/types'
import { Site } from '../pages/Site'
import '../ui/base.css'
import '../pages/pages.css'
import './evals.css'
import { plantById, type PlantId } from '../plants'
import { ANSWERS, DEVICE, RUNS, faults, FIRST, NOTES, PHOTOS, SEARCH, words, type Row, type Split } from './results'

const SPLITS = [['held_out', 'Held out'], ['development', 'Development']] as const
const HIDDEN = new Set(['split', 'model', 'questions'])

function Page() {
  const { summary } = ANSWERS.held_out
  return (
    <Site here="Test results">
      <main className="results">
        <h1>How well does it answer?</h1>
        <p>
          150 test questions in English, Hindi and Marathi. {ANSWERS.development.summary.questions} were used while building the app. The other {summary.questions} were
          held out, so their results say more. The app can answer in two ways, and both were tested with the same questions.
        </p>
        <p className="note">
          Limits: the questions were drafted by an AI assistant and a person has not yet checked all of them. Where a line says “model’s opinion”, the same small
          model that writes the answers also marked them, so treat those numbers as a guide. A person has not yet graded a sample to compare. Whether an answer
          leaves out something important is not measured: the model that was tried as a judge approved four of four answers written to mislead.
        </p>
        <OnDevice />
        <h2>Answers by a language model</h2>
        <p>
          With a server, {summary.model} reads the passages that the search finds and writes the answer. The held-out questions were asked twice. The first time, the app
          answered {FIRST[ANSWERED]} that its sources can answer. Then the plant pages showed a bug: the model did not know that sadaphuli and{' '}
          <i lang="la">Catharanthus roseus</i> are one plant. The table shows the second time, with that fixed.
        </p>
        <Scroll>
          <table>
            <thead><tr><th scope="col">Measure</th>{SPLITS.map(([id, name]) => <th key={id} scope="col">{name}</th>)}</tr></thead>
            <tbody>
              {Object.keys(summary).filter(k => !HIDDEN.has(k)).map(measure => (
                <tr key={measure}><th scope="row">{capital(measure)}</th>{SPLITS.map(([id]) => <td key={id}>{ANSWERS[id].summary[measure]}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </Scroll>
        <p className="note">
          The model ran on the developer’s own computer (Nvidia RTX 5060 Ti, shared with other programs), so an answer cost nothing and the times say nothing about a hosted model.
        </p>
        <h2>Search</h2>
        <p>
          How often a right passage is in the first five (recall@5), and how high it stands (MRR, where 1 is always first). “Key” counts only the passages chosen when the
          question was written. “Key or judged” also counts others that a model found to answer the question.
        </p>
        {SPLITS.map(([id, name]) => <SearchTable key={id} split={id} name={name} />)}
        <Notes />
        <Photos />
        <Questions />
      </main>
    </Site>
  )
}

/** How the app answers without a server. The first held-out run stands first, because nothing had been fitted to those questions then. */
function OnDevice() {
  const columns = [['first', 'Held out, first time'], ['held_out', 'Held out, second time'], ['development', 'Development']] as const
  return (
    <>
      <h2>Answers on your device</h2>
      <p>
        The app does not need a server to answer. Your browser searches the notes and sources, a small model that only reads (4.5 MB) judges what fits, and the answer is a checked
        note or a sentence of a source, word for word. Nothing is written by a language model at that moment.
      </p>
      <p>
        The first time is the honest number. It showed that everyday words were missing from the search. Those were added with the help of 46 other questions, but after
        the failures had been seen, so the second time says less. One question that no source answers got an answer then, and it was left that way.
      </p>
      <Scroll>
        <table>
          <thead><tr><th scope="col">Measure</th>{columns.map(([id, name]) => <th key={id} scope="col">{name}</th>)}</tr></thead>
          <tbody>
            {Object.keys(DEVICE.first).filter(k => !HIDDEN.has(k)).map(measure => (
              <tr key={measure}><th scope="row">{capital(measure)}</th>{columns.map(([id]) => <td key={id}>{DEVICE[id][measure]}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      <p className="note">The time was measured on the developer’s computer, without the first download. On a phone it is not measured.</p>
    </>
  )
}

function SearchTable({ split, name }: { split: Split; name: string }) {
  const { questions, methods } = SEARCH[split], columns = Object.keys(Object.values(methods)[0]!)
  return (
    <Scroll>
      <table>
        <caption>{name}, {questions} questions with an answer in the sources</caption>
        <thead><tr><th scope="col">Method</th>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>{Object.entries(methods).map(([method, row]) => <tr key={method}><th scope="row">{method}</th>{columns.map(c => <td key={c}>{row[c]}</td>)}</tr>)}</tbody>
      </table>
    </Scroll>
  )
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

const ANSWERED = 'answered when the sources hold an answer'
const FAULTS: Record<string, string> = {
  'not in the passage': 'said something that the passage does not say',
  incomplete: 'left out something that a reader needs, such as that only rats were studied',
  'beside the question': 'did not answer the question, such as a benefit listed as a risk',
  'no finding': 'were no finding at all',
  repeat: 'repeated another note',
}

/** The strictest check so far, and the one that shows what the others miss. */
function Notes() {
  return (
    <>
      <h2>Notes on the plant pages</h2>
      <p>
        The same model wrote {NOTES.written} notes for the plant pages, and each passed every automatic check. An AI assistant then read each note against its passage and
        rejected {NOTES.rejected} ({Math.round((100 * NOTES.rejected) / NOTES.written)}%). So a sentence with a real source can still be wrong, and live answers do not get this reading. Of the rejected notes:
      </p>
      <ul className="faults">{Object.entries(NOTES.faults).map(([fault, n]) => <li key={fault}><b>{n}</b> {FAULTS[fault] ?? fault}</li>)}</ul>
    </>
  )
}

function Photos() {
  return (
    <>
      <h2>Naming a plant from a photo</h2>
      <p>
        Tested on outdoor photos from iNaturalist, by people whose photos were not used for training. A first version was trained on a public set of cut-out leaves on
        white paper. It was right on {PHOTOS.cutOut['right on cut-out leaves it has not seen']} such leaves, but only on{' '}
        {PHOTOS.cutOut['right on outdoor photos of those 7 plants']} outdoor photos. So the app uses a second version, trained outdoors, which names a plant only
        when it is at least {Math.round(PHOTOS.limit * 100)}% confident:
      </p>
      <Scroll>
        <table>
          <tbody>{PHOTOS.app.map(([measure, value]) => <tr key={measure}><th scope="row">{capital(measure)}</th><td>{value}</td></tr>)}</tbody>
        </table>
      </Scroll>
      <p>
        These numbers come from the app's own code in a browser. Its first guess was the same as in Python, where the model was trained, for {PHOTOS.same} photos.
        Photos by visitors of this site have not been tested.
      </p>
      <details>
        <summary>Right first guess, by plant, in Python</summary>
        <ul className="by-plant">{PHOTOS.byPlant.map(([plant, value]) => <li key={plant}>{plantById(plant as PlantId).name}: {value}</li>)}</ul>
      </details>
    </>
  )
}

function Questions() {
  const [run, setRun] = useState(0), [onlyFaults, setOnlyFaults] = useState(true)
  const all = RUNS[run]![1], shown = onlyFaults ? all.filter(r => faults(r).length) : all
  return (
    <>
      <h2>Every question</h2>
      <div className="filters">
        <label>
          Which answers
          <select value={run} onChange={e => setRun(Number(e.target.value))}>{RUNS.map(([name], i) => <option key={name} value={i}>{name}</option>)}</select>
        </label>
        <label className="check"><input type="checkbox" checked={onlyFaults} onChange={e => setOnlyFaults(e.target.checked)} /> Only the ones with a fault</label>
        <span role="status">{shown.length} of {all.length}</span>
      </div>
      {shown.map(r => <Question key={`${run} ${r.id}`} row={r} />)}
    </>
  )
}

function Question({ row }: { row: Row }) {
  const wrong = faults(row)
  return (
    <details className={wrong.length ? 'wrong' : undefined}>
      <summary><span lang={row.language}>{row.question}</span>{wrong.map(w => <small key={w}>{w}</small>)}</summary>
      {row.english && row.english !== row.question && <p>In English: {row.english}</p>}
      <p>Expected {words(row.expected)}. Got {words(row.outcome)}{row.total_s !== undefined && ` in ${row.total_s} seconds`}.</p>
      <ul>
        {row.claims.map(c => (
          <li key={c.text}>
            {c.text} <b>{EVIDENCE[c.evidence][0]}.</b>{' '}
            {c.supported === false && <em>Marked as not supported. </em>}
            {c.sources.map(s => <a key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.title}{s.licence && ` (${s.licence})`}</a>)}
          </li>
        ))}
      </ul>
    </details>
  )
}

const Scroll = ({ children }: { children: React.ReactNode }) => <div className="scroll" tabIndex={0} role="group" aria-label="Table">{children}</div>

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>)
