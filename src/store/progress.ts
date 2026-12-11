import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AiReview, PlacementResult, Track, VocabItem } from '@/api/types'
import type { Edition, Reply } from '@/lib/bank'
import { dayKey, now, uid } from '@/lib/core'
import { useSession } from './session'
import { STARTER_VOCAB } from '@/data/practice'

export type ActivityType = 'lesson' | 'bank' | 'mock' | 'official' | 'tutor' | 'live' | 'pronunciation' | 'vocab' | 'writing' | 'placement' | 'guide'

export interface Activity {
  id: string
  type: ActivityType
  at: string
  speakingSec?: number
  meta?: string
}

export interface Mistake {
  id: string
  track: Track
  skill: string
  source: 'lesson' | 'bank' | 'guide' | 'official'
  questionId: string
  question: string
  choices?: string[]
  selected: string
  correct: string
  explanation: string
  topic: string
  createdAt: string
  status: 'open' | 'mastered'
  retries: number
}

export interface LocalWritingReview {
  code: 'empty' | 'unchanged' | 'punctuation' | 'long' | 'vague' | 'reason' | 'reader' | 'detail'
  sentence: string
  word?: string
  count?: number
}

export interface WritingEntry {
  id: string
  track: Track
  examId: string
  title: string
  prompt: string
  minWords?: number
  original: string
  revision: string
  review?: LocalWritingReview
  reviewedText?: string
  ai?: AiReview
  source: 'bank' | 'guide' | 'workshop'
  createdAt: string
  updatedAt: string
}

export interface BankAttempt {
  id: string
  ed: Edition
  slot: number
  track: Track
  timed: boolean
  start: string
  step: number
  replies: Record<string, Reply>
  plays: Record<string, number>
  deadline: number | null
  end?: string
}

export type OfficialSkill = 'listening' | 'reading' | 'writing' | 'speaking'

export interface OfficialAttempt {
  id: string
  edition: Edition
  paperVersion: string
  step: number
  start: string
  end?: string
  answers: Record<OfficialSkill, string[]>
  recorded: Record<number, boolean>
  reviews: Partial<Record<'writing' | 'speaking', AiReview>>
  errors: Partial<Record<'writing' | 'speaking', string>>
  consent: boolean
  uzKeys?: Record<'listening' | 'reading', string[][]>
}

export interface CallRecord {
  id: string
  partnerName: string
  country: string
  at: string
  durationSec: number
  rating?: number
  feedback?: { notes: string[]; words: string[]; corrections: { original: string; corrected: string }[] }
}

export interface ProgressData {
  days: string[]
  xp: number
  lessonsDone: Record<string, true>
  speaking: Record<string, number>
  activities: Activity[]
  mistakes: Mistake[]
  writing: WritingEntry[]
  vocab: VocabItem[]
  bankDone: Partial<Record<Track, Record<string, 1>>>
  bankPractice: Record<string, { id: string; replies: Record<string, Reply> }>
  bankMocks: Record<string, BankAttempt>
  bankSlots: Record<string, string>
  official: Record<string, OfficialAttempt>
  officialDraft: Partial<Record<Edition, string>>
  placement?: PlacementResult
  calls: CallRecord[]
  pronunciation: Record<string, { best: number; attempts: number }>
  skipHistory: number[]
  cooldownUntil?: number
}

const starter = (): VocabItem[] =>
  STARTER_VOCAB.map((v, i) => ({ id: 'v-starter-' + i, term: v.term, example: v.example, source: 'starter', ease: 2.5, interval: 0, reps: 0, nextReviewAt: now(), createdAt: now() }))

export const emptyProgress = (): ProgressData => ({
  days: [],
  xp: 0,
  lessonsDone: {},
  speaking: {},
  activities: [],
  mistakes: [],
  writing: [],
  vocab: starter(),
  bankDone: {},
  bankPractice: {},
  bankMocks: {},
  bankSlots: {},
  official: {},
  officialDraft: {},
  calls: [],
  pronunciation: {},
  skipHistory: [],
})

const EMPTY = emptyProgress()

interface ProgressState {
  data: Record<string, ProgressData>
  update(userId: string, fn: (d: ProgressData) => void): void
  clear(userId: string): void
}

export const useProgressStore = create<ProgressState>()(
  persist(
    (set) => ({
      data: {},
      update: (userId, fn) =>
        set((s) => {
          const draft = structuredClone(s.data[userId] ?? emptyProgress())
          fn(draft)
          return { data: { ...s.data, [userId]: draft } }
        }),
      clear: (userId) =>
        set((s) => {
          const next = { ...s.data }
          delete next[userId]
          return { data: next }
        }),
    }),
    { name: 'speakup:progress:v2' },
  ),
)

const currentId = () => useSession.getState().session?.user.id ?? 'guest'

/** Reactive selector over the signed-in learner's progress. Return existing references only. */
export function useProgress<T>(selector: (d: ProgressData) => T): T {
  const id = useSession((s) => s.session?.user.id ?? 'guest')
  return useProgressStore((s) => selector(s.data[id] ?? EMPTY))
}

export const progress = {
  get: (): ProgressData => useProgressStore.getState().data[currentId()] ?? EMPTY,
  update: (fn: (d: ProgressData) => void) => useProgressStore.getState().update(currentId(), fn),
}

const XP: Record<ActivityType, number> = { lesson: 10, bank: 5, mock: 30, official: 30, tutor: 15, live: 25, pronunciation: 5, vocab: 3, writing: 10, placement: 20, guide: 5 }

/** Records an activity, practice day, XP and speaking time (North Star metric). */
export function logActivity(type: ActivityType, opts: { speakingSec?: number; meta?: string } = {}) {
  progress.update((d) => {
    const today = dayKey()
    if (!d.days.includes(today)) d.days.push(today)
    d.xp += XP[type]
    if (opts.speakingSec) d.speaking[today] = (d.speaking[today] ?? 0) + Math.round(opts.speakingSec)
    d.activities.unshift({ id: uid(), type, at: now(), ...opts })
    d.activities = d.activities.slice(0, 400)
  })
}

export function streak(days: string[], today = new Date()): number {
  const set = new Set(days)
  let count = 0
  const d = new Date(today)
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1)
  while (set.has(dayKey(d))) {
    count++
    d.setDate(d.getDate() - 1)
  }
  return count
}

export function addMistake(m: Omit<Mistake, 'id' | 'createdAt' | 'status' | 'retries'>) {
  progress.update((d) => {
    const existing = d.mistakes.find((x) => x.questionId === m.questionId)
    if (existing) {
      existing.status = 'open'
      existing.selected = m.selected
      return
    }
    d.mistakes.unshift({ ...m, id: uid(), createdAt: now(), status: 'open', retries: 0 })
  })
}

export function addVocab(term: string, example: string, source: VocabItem['source']) {
  progress.update((d) => {
    if (d.vocab.some((v) => v.term.toLowerCase() === term.toLowerCase())) return
    d.vocab.unshift({ id: uid(), term, example, source, ease: 2.5, interval: 0, reps: 0, nextReviewAt: now(), createdAt: now() })
  })
}
