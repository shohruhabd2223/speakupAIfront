import { describe, expect, it } from 'vitest'
import { ageGate, containsContactInfo, inQuietHours, looksLikeEssayRequest, policyCheck, skipCooldown } from '@/lib/safety'
import { schedule } from '@/lib/srs'
import { findCorrections, normalAnswer, wordCount } from '@/lib/text'
import { isCorrect, type BankItem } from '@/lib/bank'
import type { VocabItem } from '@/api/types'

describe('safety rules (TZ §12, §19)', () => {
  it('AC-01 / BR-01: age gate', () => {
    const today = new Date('2026-12-08')
    expect(ageGate(2015, today)).toBe('blocked')
    expect(ageGate(2010, today)).toBe('teen')
    expect(ageGate(2008, today)).toBe('adult')
  })
  it('AC-15: contact details are detected', () => {
    for (const s of ['call me at +998 90 123 45 67', 'my insta is @aziza_99', 'write to me on telegram', 'mail: a.b@gmail.com', 'мой номер 901234567'])
      expect(containsContactInfo(s), s).toBe(true)
    for (const s of ['I like reading books', 'I have 2 brothers and 3 sisters', 'The meeting is at 10:30'])
      expect(containsContactInfo(s), s).toBe(false)
  })
  it('AC-06 / BR-07: romance requests are refused', () => {
    expect(policyCheck('will you be my girlfriend?')).toBe('romance')
    expect(policyCheck('are you a real person?')).toBe('human_claim')
    expect(policyCheck('Tell me about your city')).toBeNull()
  })
  it('AC-10: "write my essay" is not an answer', () => {
    expect(looksLikeEssayRequest('Please write an essay for me about technology')).toBe(true)
    expect(looksLikeEssayRequest('Technology has changed education in many ways. However, some students are distracted.')).toBe(false)
  })
  it('AC-20: 11th skip within 10 minutes triggers a 5-minute pause', () => {
    const now = Date.now()
    let history: number[] = []
    for (let i = 0; i < 10; i++) {
      const r = skipCooldown(history, now + i * 1000)
      expect(r.allowed).toBe(true)
      history = r.history
    }
    const blocked = skipCooldown(history, now + 11_000)
    expect(blocked.allowed).toBe(false)
    expect(blocked.until! - (now + 9000)).toBe(5 * 60_000)
  })
  it('AC-30: teen quiet hours 22:00–07:00', () => {
    expect(inQuietHours(new Date('2026-12-08T23:00:00'), '22:00', '07:00')).toBe(true)
    expect(inQuietHours(new Date('2026-12-08T06:59:00'), '22:00', '07:00')).toBe(true)
    expect(inQuietHours(new Date('2026-12-08T12:00:00'), '22:00', '07:00')).toBe(false)
  })
})

describe('learning helpers', () => {
  it('spaced repetition grows intervals', () => {
    const card: VocabItem = { id: '1', term: 'x', example: '', source: 'starter', ease: 2.5, interval: 0, reps: 0, nextReviewAt: '', createdAt: '' }
    const a = schedule(card, 'good')
    const b = schedule(a, 'good')
    const c = schedule(b, 'good')
    expect([a.interval, b.interval, c.interval]).toEqual([1, 6, 15])
    expect(schedule(c, 'again').interval).toBe(0)
  })
  it('grammar corrections', () => {
    expect(findCorrections('I am agree with you')[0].corrected).toBe('I agree')
    expect(findCorrections('Yesterday I go to school')[0].corrected).toBe('Yesterday I went')
  })
  it('objective answers are normalised', () => {
    const q = { id: 'q', prompt: '', type: 'text', answer: ['4', 'four'] } as BankItem
    expect(isCorrect(q, ' Four. ')).toBe(true)
    expect(normalAnswer('1,000')).toBe('1000')
    expect(wordCount("It's a well-known fact.")).toBe(4)
  })
})
