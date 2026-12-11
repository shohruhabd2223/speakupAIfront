import { describe, expect, it } from 'vitest'
import { emptyProgress } from '@/store/progress'
import { mergeProgress } from '@/store/sync'

describe('mergeProgress', () => {
  it('keeps work from both devices', () => {
    const a = emptyProgress()
    a.days = ['2026-12-07']
    a.xp = 40
    a.lessonsDone = { 'IELTS-0': true }
    a.activities = [{ id: 'x1', type: 'lesson', at: '2026-12-07T10:00:00Z' }]
    a.writing = [{ id: 'w1', track: 'IELTS', examId: 'e', title: 't', prompt: 'p', original: 'old', revision: 'old', source: 'workshop', createdAt: '1', updatedAt: '2026-12-07' }]
    const b = emptyProgress()
    b.days = ['2026-12-08']
    b.xp = 25
    b.lessonsDone = { 'CEFR-1': true }
    b.activities = [{ id: 'x2', type: 'tutor', at: '2026-12-08T10:00:00Z' }]
    b.writing = [{ ...a.writing[0], revision: 'new', updatedAt: '2026-12-08' }]
    b.pronunciation = { think: { best: 90, attempts: 3 } }
    const m = mergeProgress(a, b)
    expect(m.days).toEqual(['2026-12-07', '2026-12-08'])
    expect(m.xp).toBe(40)
    expect(m.lessonsDone).toEqual({ 'IELTS-0': true, 'CEFR-1': true })
    expect(m.activities.map((x) => x.id)).toEqual(['x2', 'x1'])
    expect(m.writing[0].revision).toBe('new')
    expect(m.pronunciation.think.best).toBe(90)
    expect(m.vocab.length).toBe(a.vocab.length)
  })
})
