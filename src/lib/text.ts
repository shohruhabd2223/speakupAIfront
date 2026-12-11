/** Text analysis used by local checks. Server-side AI replaces these when the backend is connected. */

const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu

export const words = (text: string): string[] => String(text ?? '').match(WORD) ?? []
export const wordCount = (text: string) => words(text).length

export const sentences = (text: string): string[] =>
  (String(text ?? '').match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []).map((s) => s.trim()).filter(Boolean)

/** Normalises an objective answer the same way the original bank engine did. */
export function normalAnswer(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/[‑–]/g, '-')
    .replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/[.!?]$/, '')
    .trim()
}

export const LINKERS = [
  'however', 'therefore', 'moreover', 'although', 'whereas', 'because', 'since', 'for example', 'for instance',
  'in addition', 'on the other hand', 'as a result', 'in contrast', 'firstly', 'secondly', 'finally', 'overall',
  'in conclusion', 'nevertheless', 'consequently', 'while', 'unless', 'despite',
]

export interface TextStats {
  words: number
  sentences: number
  avgSentence: number
  lexicalDiversity: number
  linkers: number
  longWords: number
}

export function textStats(text: string): TextStats {
  const list = words(text).map((w) => w.toLowerCase())
  const sents = sentences(text)
  const lower = ` ${String(text).toLowerCase()} `
  return {
    words: list.length,
    sentences: sents.length,
    avgSentence: sents.length ? list.length / sents.length : 0,
    lexicalDiversity: list.length ? new Set(list).size / list.length : 0,
    linkers: LINKERS.filter((l) => lower.includes(` ${l} `) || lower.includes(` ${l},`)).length,
    longWords: list.filter((w) => w.length >= 8).length,
  }
}

/** Common learner errors for Uzbek/Russian speakers, used by the demo tutor and post-call feedback. */
const PAST: Record<string, string> = { go: 'went', see: 'saw', eat: 'ate', buy: 'bought', take: 'took', have: 'had', make: 'made', meet: 'met' }

export const GRAMMAR_RULES: { pattern: RegExp; fix: string | ((match: string, ...groups: string[]) => string); rule: string }[] = [
  { pattern: /\bI am agree\b/i, fix: 'I agree', rule: 'agree' },
  { pattern: /\bI am disagree\b/i, fix: 'I disagree', rule: 'agree' },
  { pattern: /\b(he|she|it) (go|have|do|want|like|live|work)\b/i, fix: '$1 $2s', rule: 'third_person' },
  { pattern: /\b(he|she|it) haves\b/i, fix: '$1 has', rule: 'third_person' },
  { pattern: /\bI have (\d+) years\b/i, fix: 'I am $1 years old', rule: 'age' },
  { pattern: /\bmore better\b/i, fix: 'better', rule: 'comparative' },
  { pattern: /\b(yesterday|last week|last year|last night) I (go|see|eat|buy|take|have|make|meet)\b/i, fix: (_m, when, verb) => `${when} I ${PAST[verb.toLowerCase()]}`, rule: 'past_simple' },
  { pattern: /\bdid you went\b/i, fix: 'did you go', rule: 'past_simple' },
  { pattern: /\bI was went\b/i, fix: 'I went', rule: 'past_simple' },
  { pattern: /\bexplain me\b/i, fix: 'explain to me', rule: 'explain' },
  { pattern: /\bdepend of\b/i, fix: 'depend on', rule: 'preposition' },
  { pattern: /\bdiscuss about\b/i, fix: 'discuss', rule: 'preposition' },
  { pattern: /\bin the internet\b/i, fix: 'on the internet', rule: 'preposition' },
  { pattern: /\bmake a photo\b/i, fix: 'take a photo', rule: 'collocation' },
  { pattern: /\bmake homework\b/i, fix: 'do homework', rule: 'collocation' },
  { pattern: /\ba informations?\b/i, fix: 'information', rule: 'uncountable' },
  { pattern: /\badvices\b/i, fix: 'advice', rule: 'uncountable' },
  { pattern: /\bpeoples\b/i, fix: 'people', rule: 'plural' },
  { pattern: /\bi\b/, fix: 'I', rule: 'capital_i' },
]

export function findCorrections(text: string) {
  const out: { original: string; corrected: string; rule: string }[] = []
  for (const r of GRAMMAR_RULES) {
    const match = text.match(r.pattern)
    if (match) out.push({ original: match[0], corrected: typeof r.fix === 'string' ? match[0].replace(r.pattern, r.fix) : match[0].replace(r.pattern, r.fix as (m: string, ...g: string[]) => string), rule: r.rule })
  }
  return out
}
