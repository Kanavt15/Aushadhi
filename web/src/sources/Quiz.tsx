import { useEffect, useState } from 'react'
import { EVIDENCE } from '../ask/types'
import type { NoteClaim } from '../notes'
import { plantById, type PlantId } from '../plants'
import { Mark, TESTED, TESTED_NAMES } from '../ui/Evidence'
import { Finding } from '../ui/Finding'
import type { Tested } from './list'
import { QUIZ, quizNote } from './questions'

/** Nine notes of the garden. The visitor guesses how each is known, then sees the source. */
export function Quiz() {
  const [at, setAt] = useState(0), [right, setRight] = useState(0)
  const [note, setNote] = useState<{ plant: PlantId; claim: NoteClaim } | null>(null)
  const [guess, setGuess] = useState<Tested | null>(null)
  const over = at === QUIZ.length
  useEffect(() => {
    if (over) return
    let left = false
    void quizNote(at).then(n => !left && setNote(n))
    return () => void (left = true)
  }, [at, over])
  if (over)
    return (
      <div className="quiz" role="status">
        <p className="says">You got {right} of {QUIZ.length}. In the garden you never have to guess: the circle at every note shows it.</p>
        <button onClick={() => (setAt(0), setRight(0))}>Start again</button>
      </div>
    )
  if (!note) return <div className="quiz" />
  const { plant, claim } = note, answer = TESTED[claim.evidence]
  return (
    <div className="quiz">
      <p className="step">Note {at + 1} of {QUIZ.length}, about {plantById(plant).name}</p>
      {guess ? (
        <div role="status">
          <p><b>{guess === answer ? 'Right.' : 'No.'}</b> {EVIDENCE[claim.evidence][0]}: {lower(EVIDENCE[claim.evidence][1])}.</p>
          <ul className="findings"><Finding claim={claim} plant={plant} /></ul>
          <button className="primary" onClick={() => (setNote(null), setGuess(null), setAt(at + 1))}>{at + 1 < QUIZ.length ? 'Next note' : 'See how many you got'}</button>
        </div>
      ) : (
        <>
          <p className="says">{claim.text}</p>
          <div className="row" role="group" aria-label="How is this known?">
            {(Object.keys(TESTED_NAMES) as Tested[]).map(t => (
              <button key={t} onClick={() => (setGuess(t), t === answer && setRight(right + 1))}><Mark tested={t} /> {TESTED_NAMES[t]}</button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
const lower = (s: string) => s[0]!.toLowerCase() + s.slice(1)
