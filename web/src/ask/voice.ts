import { create } from 'zustand'
import type { Answer } from './answer'
import { EVIDENCE, type Claim } from './types'

export const VOICE_LANGUAGES = { en: ['en-IN', 'English'], hi: ['hi-IN', 'हिन्दी'], mr: ['mr-IN', 'मराठी'] } as const
export type VoiceLanguage = keyof typeof VOICE_LANGUAGES

/** The part of the browser's speech recognition that is used here. TypeScript does not ship it. */
interface Recognition {
  lang: string
  interimResults: boolean
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onerror: (event: { error: string }) => void
  onend: () => void
  start(): void
  abort(): void
}
const Recognizer = (globalThis as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition })
const Engine = Recognizer.SpeechRecognition ?? Recognizer.webkitSpeechRecognition
/** Firefox, for one, has no speech recognition. The question can always be typed instead. */
export const canListen = Engine !== undefined

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked for this site. You can type instead.',
  'service-not-allowed': 'The microphone is blocked for this site. You can type instead.',
  'no-speech': 'Nothing was heard. Try again, or type your question.',
  'language-not-supported': 'This browser cannot listen in that language. You can type instead.',
}

export const useVoice = create<{ listening: boolean; problem: string | null; reading: boolean }>(() => ({ listening: false, problem: null, reading: false }))

let current: Recognition | null = null

/** Listens for one question. `onText` gets the words so far, and whether they are final. */
export function listen(language: VoiceLanguage, onText: (text: string, final: boolean) => void) {
  if (!Engine) return
  current?.abort()
  const mine = (current = new Engine())
  mine.lang = VOICE_LANGUAGES[language][0]
  mine.interimResults = true
  mine.onresult = ({ results }) => {
    const parts = Array.from(results)
    onText(parts.map(r => r[0]!.transcript).join('').trim(), parts.every(r => r.isFinal))
  }
  mine.onerror = ({ error }) => {
    if (error !== 'aborted') useVoice.setState({ problem: PROBLEMS[error] ?? 'Listening did not work. You can type instead.' })
  }
  mine.onend = () => {
    if (current === mine) useVoice.setState({ listening: false })
  }
  stopReading()
  useVoice.setState({ listening: true, problem: null })
  mine.start()
}
export function stopListening() {
  current?.abort()
  useVoice.setState({ listening: false })
}

export const spokenClaim = ({ evidence, text }: Pick<Claim, 'evidence' | 'text'>, language = 'en'): Spoken[] =>
  [{ text: `${EVIDENCE[evidence][0]}.`, language: 'en' }, { text, language }]

/** What is read aloud: each piece with its language. The kind of evidence is always read with its claim. */
export function spoken(answer: Answer): Spoken[] {
  const { urgent, safety, text, claims } = answer
  const own = (s: string) => ({ text: s, language: /[\u0900-\u097f]/.test(s) ? devanagari(answer.question) : 'en' })
  return [
    ...[urgent, text, safety].filter(s => s !== null).map(own),
    ...claims.flatMap(c => spokenClaim(c, c.language)),
  ]
}
/** The app's own notes are in the language of the question. Marathi has a letter that Hindi does not use, and different small words. */
const devanagari = (question: string) => (/ळ|आहे|का\s*\?|साठी|मुळे/.test(question) ? 'mr' : 'hi')

export interface Spoken {
  text: string
  language: string
}
export const canRead = typeof speechSynthesis !== 'undefined'

/** Reads the pieces aloud, one after the other. `done` is not called when another reading or a stop comes first. */
export function read(parts: readonly Spoken[], done: () => void = () => {}) {
  if (!canRead || !parts.length) return done()
  stopReading()
  const mine = ++turn, voices = speechSynthesis.getVoices()
  const missing = parts.find(p => voices.length && !voices.some(v => v.lang.toLowerCase().startsWith(p.language)))
  useVoice.setState({ reading: true, problem: missing ? 'This device has no voice for part of the text, so that part may sound wrong or be skipped.' : null })
  parts.forEach(({ text, language }, i) => {
    const words = new SpeechSynthesisUtterance(text)
    words.lang = VOICE_LANGUAGES[language as VoiceLanguage][0]
    words.voice = voices.find(v => v.lang.replace('_', '-') === words.lang) ?? voices.find(v => v.lang.toLowerCase().startsWith(language)) ?? null
    if (i === parts.length - 1)
      words.onend = words.onerror = () => {
        if (mine !== turn) return
        useVoice.setState({ reading: false })
        done()
      }
    speechSynthesis.speak(words)
  })
}
let turn = 0
export function stopReading() {
  if (!canRead) return
  turn++ // the reading that is cut off is not done
  speechSynthesis.cancel()
  useVoice.setState({ reading: false })
}
