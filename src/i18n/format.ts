import { useTranslation } from 'react-i18next'
import type { Lang } from '@/api/types'

/**
 * Dates and numbers are formatted from our own locale tables, so Uzbek works the same
 * in every browser (ICU data for "uz" is incomplete in some of them).
 */
export function useFormat() {
  const { t, i18n } = useTranslation()
  const lang = (i18n.language as Lang) || 'uz'
  const months = t('date.months', { returnObjects: true }) as string[]
  const monthsShort = t('date.monthsShort', { returnObjects: true }) as string[]
  const weekdays = t('date.weekdays', { returnObjects: true }) as string[]
  const weekdaysShort = t('date.weekdaysShort', { returnObjects: true }) as string[]

  const toDate = (v: string | number | Date) => (v instanceof Date ? v : new Date(v))
  const pad = (n: number) => String(n).padStart(2, '0')

  return {
    lang,
    date(v: string | number | Date) {
      const d = toDate(v)
      return t('date.format', { day: d.getDate(), month: months[d.getMonth()], year: d.getFullYear() })
    },
    shortDate(v: string | number | Date) {
      const d = toDate(v)
      return t('date.formatShort', { day: d.getDate(), month: monthsShort[d.getMonth()] })
    },
    time(v: string | number | Date) {
      const d = toDate(v)
      return `${pad(d.getHours())}:${pad(d.getMinutes())}`
    },
    dateTime(v: string | number | Date) {
      const d = toDate(v)
      return `${t('date.formatShort', { day: d.getDate(), month: monthsShort[d.getMonth()] })}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
    },
    weekday(v: string | number | Date, short = false) {
      const i = (toDate(v).getDay() + 6) % 7
      return short ? weekdaysShort[i] : weekdays[i]
    },
    number(n: number, digits = 0) {
      const fixed = n.toFixed(digits)
      const [int, frac] = fixed.split('.')
      const sep = lang === 'en' ? ',' : ' '
      const dec = lang === 'en' ? '.' : ','
      return int.replace(/\B(?=(\d{3})+(?!\d))/g, sep) + (frac ? dec + frac : '')
    },
    minutes(sec: number) {
      return Math.round(sec / 60)
    },
  }
}
