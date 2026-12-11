import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en'
import ru from '@/i18n/locales/ru'
import uz from '@/i18n/locales/uz'

type Tree = { [k: string]: unknown }
function leaves(obj: unknown, prefix = ''): [string, string][] {
  if (typeof obj === 'string') return [[prefix, obj]]
  if (Array.isArray(obj)) return obj.flatMap((v, i) => leaves(v, `${prefix}[${i}]`))
  return Object.entries(obj as Tree).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const CYRILLIC = /[Ѐ-ӿ]/
// Brand, exam and product names are the same in every language.
const SAME_IN_ALL = /^(SpeakUp AI|SpeakUp Premium|IELTS|XP|Premium|Payme|Click|App Store|Google Play|OneID|Email|SLA|MAE|Writing · Task [12]|Argentina|T[0-3]|\{\{track\}\}|\{\{code\}\}|AI|demo|Chat|Чат|SpeakUp)$/

describe('translations', () => {
  const E = new Map(leaves(en))
  const U = new Map(leaves(uz))
  const R = new Map(leaves(ru))

  it('every language has exactly the same keys', () => {
    expect([...U.keys()].sort()).toEqual([...E.keys()].sort())
    expect([...R.keys()].sort()).toEqual([...E.keys()].sort())
  })

  it('keeps the same placeholders', () => {
    const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join(',')
    for (const [k, v] of E) {
      expect(ph(U.get(k) ?? ''), `uz ${k}`).toBe(ph(v))
      expect(ph(R.get(k) ?? ''), `ru ${k}`).toBe(ph(v))
    }
  })

  it('Uzbek and English contain no Cyrillic; Russian sentences are in Cyrillic', () => {
    for (const [k, v] of U) expect(CYRILLIC.test(v), `uz ${k}: ${v}`).toBe(false)
    for (const [k, v] of E) expect(CYRILLIC.test(v), `en ${k}: ${v}`).toBe(false)
    for (const [k, v] of R) {
      const letters = v.replace(/\{\{\w+\}\}/g, '').replace(/[^A-Za-zЀ-ӿ]/g, '')
      if (letters.length > 12 && !SAME_IN_ALL.test(v)) expect(CYRILLIC.test(v), `ru ${k}: ${v}`).toBe(true)
    }
  })

  it('no sentence was left untranslated (identical to English)', () => {
    const suspicious: string[] = []
    for (const [k, v] of E) {
      if (v.length < 18 || SAME_IN_ALL.test(v) || !v.replace(/\{\{\w+\}\}/g, '').replace(/[^A-Za-z]/g, '')) continue
      if (U.get(k) === v) suspicious.push(`uz ${k}`)
      if (R.get(k) === v) suspicious.push(`ru ${k}`)
    }
    expect(suspicious).toEqual([])
  })

  it('no empty strings except intentionally empty plan terms', () => {
    for (const [map, name] of [[E, 'en'], [U, 'uz'], [R, 'ru']] as const) {
      for (const [k, v] of map) if (k !== 'premium.plans.free.terms') expect(v.trim(), `${name} ${k}`).not.toBe('')
    }
  })
})
