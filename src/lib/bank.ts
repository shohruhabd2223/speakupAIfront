import type { AiReview, Track } from '@/api/types'
import { normalAnswer, wordCount } from './text'
import { asset } from './asset'

export type Skill = 'listening' | 'reading' | 'writing' | 'speaking'
export type Edition = 'academic' | 'general' | 'multi'
export const SKILLS: Skill[] = ['listening', 'reading', 'writing', 'speaking']

export interface BankItem {
  id: string
  prompt: string
  type: 'choice' | 'multi' | 'text' | 'writing' | 'speaking'
  answer?: string | string[]
  options?: string[]
  explanation?: string
  model?: string
  rubric?: string[]
  target?: string
  minWords?: number
  maxWords?: number
  supplemental?: boolean
}

export interface BankGroup {
  id: string
  track: Track
  variant: 'shared' | Edition
  skill: Skill
  set: number
  part: string
  title: string
  instruction?: string
  transcript?: string
  stimulus?: string
  diagram?: { caption: string; rows: string[][]; kind?: string }
  scene?: { left?: string; right?: string }
  items: BankItem[]
}

export interface BankData {
  track: Track
  groups: BankGroup[]
  byId: Map<string, BankGroup>
  count: number
}

export interface Reply {
  value?: string | string[]
  aloud?: boolean
  recorded?: boolean
  checked?: boolean
  aiReview?: AiReview
}

const cache = new Map<Track, Promise<BankData>>()

/** Lazy-loads the question bank JSON (≈400 KB per track) only when needed. */
export function loadBank(track: Track): Promise<BankData> {
  let pending = cache.get(track)
  if (!pending) {
    pending = fetch(asset(`data/bank/${track.toLowerCase()}.json`))
      .then((r) => {
        if (!r.ok) throw new Error('bank_load')
        return r.json() as Promise<BankGroup[]>
      })
      .then((groups) => {
        const byId = new Map<string, BankGroup>()
        for (const g of groups) {
          g.part = String(g.part)
          g.items.forEach((q, i) => (q.id = `${g.id}-q${i + 1}`))
          byId.set(g.id, g)
        }
        return { track, groups, byId, count: groups.reduce((n, g) => n + g.items.length, 0) }
      })
      .catch((error) => {
        cache.delete(track)
        throw error
      })
    cache.set(track, pending)
  }
  return pending
}

export const asList = <T,>(v: T | T[] | undefined | null): T[] => (Array.isArray(v) ? v : v == null ? [] : [v])
export const isObjective = (q: BankItem) => q.type === 'choice' || q.type === 'multi' || q.type === 'text'

export function isAnswered(q: BankItem, r: Reply = {}): boolean {
  return (q.type === 'speaking' && (!!r.aloud || !!r.recorded)) || asList(r.value).some((x) => String(x).trim() !== '')
}

export function isCorrect(q: BankItem, value: Reply['value']): boolean {
  const key = asList(q.answer).map(normalAnswer)
  if (q.type !== 'multi') return typeof value === 'string' && key.includes(normalAnswer(value))
  const answers = [...new Set(asList(value).map(normalAnswer))]
  return answers.length === key.length && key.every((x) => answers.includes(x))
}

/** Structured note for open answers; the UI translates it. */
export type OpenNote =
  | { kind: 'empty' }
  | { kind: 'speaking'; recorded: boolean; aloud: boolean }
  | { kind: 'writing'; words: number; missing: number; over: number; punctuation: boolean }

export function openNote(q: BankItem, r: Reply = {}): OpenNote {
  if (!isAnswered(q, r)) return { kind: 'empty' }
  if (q.type === 'speaking') return { kind: 'speaking', recorded: !!r.recorded, aloud: !!r.aloud }
  const text = String(r.value ?? '')
  const n = wordCount(text)
  return {
    kind: 'writing',
    words: n,
    missing: q.minWords && n < q.minWords ? q.minWords - n : 0,
    over: q.maxWords && n > q.maxWords ? n - q.maxWords : 0,
    punctuation: !/[.!?][’”"')]*$/.test(text.trim()),
  }
}

export const editionsFor = (track: Track): Edition[] => (track === 'CEFR' ? ['multi'] : ['academic', 'general'])
export const matches = (g: BankGroup, ed: Edition | '') => !ed || g.variant === 'shared' || g.variant === ed
const sets = (groups: BankGroup[]) => [...new Set(groups.map((g) => g.set))].sort((a, b) => a - b)

export function mockSlots(data: BankData, ed: Edition): number {
  return sets(data.groups.filter((g) => matches(g, ed) && g.skill === 'reading')).length
}

/** Builds a full mock from the bank (same selection as the original engine). */
export function mockPlan(data: BankData, ed: Edition, slot: number): { g: BankGroup; items: BankItem[] }[] {
  const groups = data.groups.filter((g) => matches(g, ed))
  const reading = sets(groups.filter((g) => g.skill === 'reading'))
  if (!Number.isInteger(slot) || slot < 1 || slot > reading.length) throw new Error('slot')
  const index = slot - 1
  const sharedIndex = index + (ed === 'general' ? reading.length : 0)
  const from = (skill: Skill, n: number) => {
    const pool = groups.filter((g) => g.skill === skill)
    const ids = sets(pool)
    return pool.filter((g) => g.set === ids[n % ids.length]).sort((a, b) => parseFloat(a.part) - parseFloat(b.part))
  }
  const speaking = from('speaking', sharedIndex)
  const extra = data.track === 'IELTS' ? [1, 2].flatMap((o) => from('speaking', sharedIndex + 6 * o).filter((g) => g.part === '1')) : []
  const all = [
    ...from('listening', sharedIndex),
    ...from('reading', index),
    ...from('writing', index),
    ...speaking.filter((g) => g.part === '1'),
    ...extra,
    ...speaking.filter((g) => g.part !== '1'),
  ]
  return all.map((g) => ({
    g,
    items: g.items.filter((q, i) => !q.supplemental && !(g.track === 'CEFR' && g.skill === 'speaking' && g.part === '3' && i > 0)),
  }))
}

/** Minutes per skill in timed mode. */
export const TIME_LIMITS: Record<Track, Record<Skill, number>> = {
  IELTS: { listening: 30, reading: 60, writing: 60, speaking: 14 },
  CEFR: { listening: 45, reading: 60, writing: 60, speaking: 16 },
}

export const playLimit = (track: Track) => (track === 'IELTS' ? 1 : 2)
