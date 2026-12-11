import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Card, EstimateView, Icon, PageHeader, Stat } from '@/components/ui'
import { LESSONS } from '@/data/lessons'
import { useFormat } from '@/i18n/format'
import { addDays, dayKey, formatClock, mondayOf } from '@/lib/core'
import { emptyProgress, streak, useProgressStore } from '@/store/progress'
import { useRequiredUser } from '@/store/session'
import { EDITION_NAMES } from '../exams/Exams'

export default function ProgressPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const user = useRequiredUser()
  const d = useProgressStore((s) => s.data[user.id]) ?? emptyProgress()
  const monday = mondayOf()
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const lastWeek = Array.from({ length: 7 }, (_, i) => addDays(monday, i - 7))
  const minutes = (days: Date[]) => Math.round(days.reduce((s, day) => s + (d.speaking[dayKey(day)] ?? 0), 0) / 60)
  const thisWeekMin = minutes(week)
  const prevWeekMin = minutes(lastWeek)
  const max = Math.max(10, ...week.map((day) => (d.speaking[dayKey(day)] ?? 0) / 60))
  const lessonsDone = Object.keys(d.lessonsDone).filter((k) => k.startsWith(user.track)).length
  const bankDone = Object.keys(d.bankDone[user.track] ?? {}).length
  const openMistakes = d.mistakes.filter((m) => m.status === 'open').length
  const mastered = d.mistakes.filter((m) => m.status === 'mastered').length
  const mocks = Object.values(d.bankMocks).filter((m) => m.end).sort((a, b) => (b.end ?? '').localeCompare(a.end ?? ''))
  const weekActivities = d.activities.filter((a) => new Date(a.at) >= monday)
  const byType = weekActivities.reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.type]: (acc[a.type] ?? 0) + 1 }), {})

  return (
    <div>
      <PageHeader eyebrow={t('progress.eyebrow')} title={t('progress.title')} lead={t('progress.lead')} />
      <Card className="northstar">
        <div>
          <p className="eyebrow">{t('progress.northStar')}</p>
          <p className="big-number">{t('common.minutesValue', { count: thisWeekMin })}</p>
          <p className="muted">{prevWeekMin ? t('progress.vsLastWeek', { prev: prevWeekMin }) : t('progress.firstWeek')} · {t('progress.target')}</p>
        </div>
        <div className="bars" role="img" aria-label={t('progress.chartLabel')}>
          {week.map((day) => {
            const m = (d.speaking[dayKey(day)] ?? 0) / 60
            return (
              <div key={dayKey(day)} className="bar">
                <span style={{ height: `${Math.max(4, (m / max) * 100)}%` }} title={t('common.minutesValue', { count: Math.round(m) })} />
                <small>{f.weekday(day, true)}</small>
              </div>
            )
          })}
        </div>
      </Card>
      <div className="grid-4">
        <Card><Stat icon="fire" label={t('home.streak')} value={streak(d.days)} /></Card>
        <Card><Stat icon="star" label="XP" value={f.number(d.xp)} /></Card>
        <Card><Stat icon="book" label={t('progress.lessons')} value={`${lessonsDone}/${LESSONS[user.track].length}`} /></Card>
        <Card><Stat icon="layers" label={t('progress.bank')} value={bankDone} /></Card>
      </div>
      <div className="grid-2">
        <Card>
          <h2>{t('progress.weekReport')}</h2>
          <ul className="kv">
            {(['lesson', 'tutor', 'live', 'pronunciation', 'bank', 'vocab', 'writing', 'mock'] as const).map((k) => (
              <li key={k}><span>{t(`progress.types.${k}`)}</span><b>{byType[k] ?? 0}</b></li>
            ))}
          </ul>
          <p className="muted small">{t('progress.mistakesSummary', { open: openMistakes, mastered })} <Link to="/mistakes" className="link">{t('nav.items.mistakes')}</Link></p>
        </Card>
        <Card>
          <h2>{t('progress.estimate')}</h2>
          {user.speakingBand ? <EstimateView estimate={user.speakingBand} /> : <p className="muted">{t('home.noEstimate')}</p>}
          {d.placement ? <p className="small">{t('progress.placement', { level: d.placement.cefr, date: f.date(d.placement.completedAt) })}</p> : <Link to="/placement" className="link">{t('home.findLevel')} <Icon name="next" /></Link>}
        </Card>
      </div>
      <div className="grid-2">
        <Card>
          <h2>{t('progress.mocks')}</h2>
          {mocks.length ? (
            <ul className="history-list">
              {mocks.slice(0, 6).map((m) => (
                <li key={m.id}><Link to={`/exams/${m.track}/result/${m.id}`}><b>{EDITION_NAMES[m.ed]} · {t('exams.variant', { n: String(m.slot).padStart(2, '0') })}</b><span className="muted">{f.shortDate(m.end!)}</span></Link></li>
              ))}
            </ul>
          ) : <p className="muted">{t('progress.noMocks')}</p>}
        </Card>
        <Card>
          <h2>{t('progress.calls')}</h2>
          {d.calls.length ? (
            <ul className="history-list">
              {d.calls.slice(0, 6).map((c) => (
                <li key={c.id}><span><b>{c.partnerName}</b> · {t(`countries.${c.country as 'AR'}`, { defaultValue: c.country })}</span><span className="muted">{formatClock(c.durationSec)} · {f.shortDate(c.at)}</span></li>
              ))}
            </ul>
          ) : <p className="muted">{user.ageBand === 'teen' ? t('progress.callsTeen') : t('progress.noCalls')}</p>}
        </Card>
      </div>
    </div>
  )
}
