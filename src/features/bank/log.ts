import type { Track } from '@/api/types'
import { asList, isCorrect, isObjective, type BankGroup, type BankItem, type Reply } from '@/lib/bank'
import { now, uid } from '@/lib/core'
import { addMistake, progress } from '@/store/progress'

/** Records the outcome of a bank answer: mistakes for objective items, drafts for writing. */
export function logBankResponse(track: Track, g: BankGroup, q: BankItem, r: Reply) {
  if (isObjective(q)) {
    if (!isCorrect(q, r.value)) {
      addMistake({
        track,
        skill: g.skill,
        source: 'bank',
        questionId: q.id,
        question: q.prompt,
        choices: q.options,
        selected: asList(r.value).join(' + '),
        correct: asList(q.answer).join(q.type === 'multi' ? ' + ' : ' / '),
        explanation: q.explanation ?? '',
        topic: g.title,
      })
    }
    return
  }
  const text = String(r.value ?? '').trim()
  if (q.type !== 'writing' || !text) return
  progress.update((d) => {
    const existing = d.writing.find((w) => w.examId === q.id)
    if (existing) {
      existing.original = text
      existing.updatedAt = now()
      return
    }
    d.writing.unshift({
      id: uid(),
      track,
      examId: q.id,
      title: g.title,
      prompt: q.prompt,
      minWords: q.minWords,
      original: text,
      revision: text,
      source: 'bank',
      createdAt: now(),
      updatedAt: now(),
    })
  })
}

export function markDone(track: Track, items: BankItem[]) {
  if (!items.length) return
  progress.update((d) => {
    const map = (d.bankDone[track] ??= {})
    for (const q of items) map[q.id] = 1
  })
}
