import { expect, it } from 'vitest'
import { newAnswer, type Answer } from '../../src/ask/answer'
import { canListen, spoken } from '../../src/ask/voice'

const answer = (more: Partial<Answer>): Answer => ({ ...newAnswer('Is neem oil safe for children?'), ...more })

it('the emergency notice and the risks are read before the claims', () => {
  const parts = spoken(answer({ urgent: 'Call 112 now.', safety: 'Known risks are shown first.', claims: [{ text: 'It harmed children.', language: 'en', evidence: 'review', sources: [] }] }))
  expect(parts.map(p => p.text)).toEqual(['Call 112 now.', 'Known risks are shown first.', 'Review article.', 'It harmed children.'])
})

it('a claim is never read without its kind of evidence', () => {
  const claims = (['animal_or_lab', 'traditional_use'] as const).map(evidence => ({ text: 'It helped.', language: 'en', evidence, sources: [] }))
  expect(spoken(answer({ claims })).map(p => p.text)).toEqual(['Animal or lab study.', 'It helped.', 'Traditional use.', 'It helped.'])
})

it('each piece is read in its own language', () => {
  const claims = [{ text: 'It harmed the liver.', language: 'en', evidence: 'case_report' as const, sources: [] }]
  expect(spoken({ ...answer({ safety: 'ज्ञात जोखिम पहले दिखाए गए हैं।', claims }), question: 'क्या गिलोय से नुकसान हो सकता है?' }).map(p => p.language)).toEqual(['hi', 'en', 'en'])
  expect(spoken({ ...answer({ safety: 'ज्ञात धोके आधी दाखवले आहेत.' }), question: 'गुळवेल सुरक्षित आहे का?' })[0]!.language).toBe('mr')
})

it('without speech recognition, the app knows that it cannot listen', () => expect(canListen).toBe(false))
