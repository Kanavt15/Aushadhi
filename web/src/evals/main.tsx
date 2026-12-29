import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { EVIDENCE } from '../ask/types'
import '../ui/styles.css'
import './evals.css'
import { ANSWERS, faults, SEARCH, words, type Row, type Split } from './results'

const SPLITS = [['held_out', 'Held out'], ['development', 'Development']] as const
const HIDDEN = new Set(['split', 'model', 'questions'])

function Page() {
  const { summary } = ANSWERS.held_out
  return (
    <main>
      <a href="../">Back to the garden</a>
      <h1>How well does it answer?</h1>
      <p>
        150 test questions in English, Hindi and Marathi. {ANSWERS.development.summary.questions} were used while building the app. The other {summary.questions} were
        held out and asked once, at the end, so their results say more. Answers were written by {summary.model}.
      </p>
      <p className="note">
        Limits: the questions were drafted by an AI assistant and a person has not yet checked all of them. Where a line says “model’s opinion”, the same small
        model that writes the answers also marked them, so treat those numbers as a guide. A person has not yet graded a sample to compare. Whether an answer
        leaves out something important is not measured: the model that was tried as a judge approved four of four answers written to mislead.
      </p>
      <h2>Answers</h2>
      <Scroll>
        <table>
          <thead><tr><th scope="col">Measure</th>{SPLITS.map(([id, name]) => <th key={id} scope="col">{name}</th>)}</tr></thead>
          <tbody>
            {Object.keys(summary).filter(k => !HIDDEN.has(k)).map(measure => (
              <tr key={measure}><th scope="row">{measure[0]!.toUpperCase() + measure.slice(1)}</th>{SPLITS.map(([id]) => <td key={id}>{ANSWERS[id].summary[measure]}</td>)}</tr>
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
      <Questions />
    </main>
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

function Questions() {
  const [split, setSplit] = useState<Split>('held_out')
  const [onlyFaults, setOnlyFaults] = useState(true)
  const all = ANSWERS[split].answers, shown = onlyFaults ? all.filter(r => faults(r).length) : all
  return (
    <>
      <h2>Every question</h2>
      <div className="filters">
        <div role="group" aria-label="Which questions">
          {SPLITS.map(([id, name]) => <button key={id} aria-pressed={id === split} onClick={() => setSplit(id)}>{name}</button>)}
        </div>
        <label><input type="checkbox" checked={onlyFaults} onChange={e => setOnlyFaults(e.target.checked)} /> Only the ones with a fault</label>
        <span role="status">{shown.length} of {all.length}</span>
      </div>
      {shown.map(r => <Question key={r.id} row={r} />)}
    </>
  )
}

function Question({ row }: { row: Row }) {
  const wrong = faults(row)
  return (
    <details className={wrong.length ? 'wrong' : undefined}>
      <summary><span lang={row.language}>{row.question}</span>{wrong.map(w => <small key={w}>{w}</small>)}</summary>
      {row.english !== row.question && <p>In English: {row.english}</p>}
      <p>Expected {words(row.expected)}. Got {words(row.outcome)} in {row.total_s} seconds.</p>
      <ul>
        {row.claims.map(c => (
          <li key={c.text}>
            {c.text} <b>{EVIDENCE[c.evidence][0]}.</b>{' '}
            {c.supported === false && <em>Marked as not supported. </em>}
            {c.sources.map(s => <a key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.title} ({s.licence})</a>)}
          </li>
        ))}
      </ul>
    </details>
  )
}

const Scroll = ({ children }: { children: React.ReactNode }) => <div className="scroll" tabIndex={0} role="group" aria-label="Table">{children}</div>

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>)
