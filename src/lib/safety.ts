/**
 * Client-side safety helpers. These are a first line only: the server (AI-14, AI-G3)
 * remains authoritative. The client blocks obvious cases before anything is sent.
 */

const CONTACT_PATTERNS: RegExp[] = [
  /(?:\+?\d[\s\-().]*){7,}/, // phone numbers
  /@[a-z0-9_.]{3,}/i, // @handles
  /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i, // e-mail
  /\b(?:t\.me|telegram|tg|insta(?:gram)?|whats\s?app|wa\.me|snap(?:chat)?|facebook|fb\.com|vk\.com|discord|tiktok|imo|viber|signal)\b/i,
  /\b(?:telegramm?|инстаграм|телеграм|ватсап|вотсап)\b/i,
  /\b(?:my number|my phone|call me at|add me on|text me|номер телефона|мой номер|raqamim|nomerim)\b/i,
]

export function containsContactInfo(text: string): boolean {
  return CONTACT_PATTERNS.some((pattern) => pattern.test(text))
}

/** Policy filter for the AI tutor (BR-07, AI-G3). Returns the refusal reason or null. */
const ROMANCE = /\b(?:girlfriend|boyfriend|date me|be my (?:wife|husband|lover)|kiss|romantic|flirt|sexy|sex|nude|naked|love you|marry me|roleplay as my)\b/i
const HUMAN_CLAIM = /\b(?:are you (?:a )?(?:human|real person|real)|you are human)\b/i
const ESSAY_REQUEST = /\b(?:write|make|create|generate)\b[^.?!]{0,40}\b(?:essay|composition|task 2|task 1|letter|answer)\b[^.?!]{0,30}\b(?:for me|instead of me)?/i

export type PolicyHit = 'romance' | 'human_claim' | 'essay_request' | null

export function policyCheck(text: string): PolicyHit {
  if (ROMANCE.test(text)) return 'romance'
  if (HUMAN_CLAIM.test(text)) return 'human_claim'
  if (ESSAY_REQUEST.test(text) && /\b(?:for me|write me|instead)\b/i.test(text)) return 'essay_request'
  return null
}

/** Heuristic: does the submitted text look like a request rather than an essay (AC-10)? */
export function looksLikeEssayRequest(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.split(/\s+/).length > 60) return false
  return /^(?:please\s+)?(?:can you\s+|could you\s+)?(?:write|make|generate|create)\b/i.test(trimmed) || ESSAY_REQUEST.test(trimmed)
}

/** Age helpers (BR-01). */
export function ageFromBirthYear(year: number, today = new Date()): number {
  return today.getFullYear() - year
}

export type AgeGate = 'blocked' | 'teen' | 'adult'

export function ageGate(year: number, today = new Date()): AgeGate {
  const age = ageFromBirthYear(year, today)
  if (age < 13) return 'blocked'
  if (age < 18) return 'teen'
  return 'adult'
}

/** Quiet hours check, e.g. Teen accounts get no notifications 22:00–07:00 (SR-10, AC-30). */
export function inQuietHours(date: Date, start: string, end: string): boolean {
  const minutes = date.getHours() * 60 + date.getMinutes()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const s = sh * 60 + sm
  const e = eh * 60 + em
  return s <= e ? minutes >= s && minutes < e : minutes >= s || minutes < e
}

/** Skip limit for live matching: more than 10 "next" in 10 minutes → 5 minute pause (SR-02, AC-20). */
export function skipCooldown(history: number[], at = Date.now()): { allowed: boolean; history: number[]; until?: number } {
  const recent = history.filter((t) => at - t < 10 * 60_000)
  if (recent.length >= 10) return { allowed: false, history: recent, until: Math.max(...recent) + 5 * 60_000 }
  return { allowed: true, history: [...recent, at] }
}
