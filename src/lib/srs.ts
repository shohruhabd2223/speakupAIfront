import type { VocabItem } from '@/api/types'

export type Grade = 'again' | 'hard' | 'good' | 'easy'

/** Simplified SM-2 scheduling. Returns the updated card. */
export function schedule(card: VocabItem, grade: Grade, at: Date = new Date()): VocabItem {
  let { ease, interval, reps } = card
  if (grade === 'again') {
    reps = 0
    interval = 0
    ease = Math.max(1.3, ease - 0.2)
  } else {
    const bonus = grade === 'hard' ? -0.15 : grade === 'easy' ? 0.15 : 0
    ease = Math.max(1.3, ease + bonus)
    reps += 1
    if (reps === 1) interval = grade === 'easy' ? 3 : 1
    else if (reps === 2) interval = grade === 'hard' ? 3 : 6
    else interval = Math.round(interval * ease * (grade === 'hard' ? 0.8 : grade === 'easy' ? 1.3 : 1))
  }
  const next = new Date(at)
  if (interval === 0) next.setMinutes(next.getMinutes() + 10)
  else next.setDate(next.getDate() + interval)
  return { ...card, ease: Number(ease.toFixed(2)), interval, reps, nextReviewAt: next.toISOString() }
}

export function isDue(card: VocabItem, at: Date = new Date()): boolean {
  return new Date(card.nextReviewAt).getTime() <= at.getTime()
}
