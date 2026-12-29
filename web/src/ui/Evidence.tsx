import { EVIDENCE, type Evidence } from '../ask/types'

/** How close a kind of evidence is to a test in people. */
export const TESTED: Record<Evidence, 'people' | 'mixed' | 'none'> = {
  systematic_review: 'people', human_trial: 'people', review: 'mixed', case_report: 'mixed', animal_or_lab: 'none', traditional_use: 'none',
}
export const TESTED_NAMES = { people: 'Tested in people', mixed: 'Mixed, or only a few people', none: 'Not tested in people' }

export function Mark({ tested }: { tested: keyof typeof TESTED_NAMES }) {
  return (
    <svg className="mark" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="5" />
      {tested !== 'none' && <path d={tested === 'people' ? 'M6 1a5 5 0 0 1 0 10a5 5 0 0 1 0-10' : 'M6 1a5 5 0 0 0 0 10'} />}
    </svg>
  )
}

export function EvidenceLabel({ evidence, meaning = true }: { evidence: Evidence; meaning?: boolean }) {
  const [name, says] = EVIDENCE[evidence]
  return <span className="evidence"><Mark tested={TESTED[evidence]} /><span><b>{name}.</b>{meaning && ` ${says}.`}</span></span>
}
