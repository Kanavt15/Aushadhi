import rules from '../../../../data/safety.json'

/** The same rules as the server's, from the same file. They run before any search. */
const any = ({ words, also }: { words: string[]; also: string[] }) => new RegExp(`\\b(${words.join('|')})\\b|${also.join('|')}`, 'i')
export const EMERGENCY = any(rules.emergency)
export const ADVICE = any(rules.advice)
export const RISK = any(rules.risk)
export const AMOUNT = new RegExp(rules.amount, 'i')
const MARATHI = new RegExp(rules.marathi)

export type Language = 'en' | 'hi' | 'mr'
export const TEXT = rules.text as Record<'emergency' | 'advice' | 'risk' | 'not_found' | 'in_english' | 'off_topic' | 'which_brahmi', Record<Language, string>>
export const languageOf = (text: string): Language => (!/[\u0900-\u097f]/.test(text) ? 'en' : MARATHI.test(text) ? 'mr' : 'hi')
