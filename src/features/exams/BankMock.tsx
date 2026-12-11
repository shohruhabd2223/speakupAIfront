import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Track } from '@/api/types'
import { Banner, Button, ButtonLink, Card, Icon, Progress, Segmented, Spinner } from '@/components/ui'
import { isAnswered, mockPlan, SKILLS, TIME_LIMITS, type Edition, type Reply } from '@/lib/bank'
import { formatClock, now, pad, uid } from '@/lib/core'
import { logActivity, progress, useProgress, type BankAttempt } from '@/store/progress'
import { QuestionCard, Stimulus } from '../bank/components'
import { logBankResponse, markDone } from '../bank/log'
import { useBank } from '../bank/useBank'
import { EDITION_NAMES } from './Exams'

export default function BankMock() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const track: Track = params.track === 'CEFR' ? 'CEFR' : 'IELTS'
  const ed = (params.ed ?? 'academic') as Edition
  const slot = Number(params.slot)
  const { data, error, retry } = useBank(track)
  const attemptId = useProgress((d) => d.bankSlots[`${ed}:${slot}`])
  const attempt = useProgress((d) => (attemptId ? d.bankMocks[attemptId] : undefined))
  const [timed, setTimed] = useState(false)
  const [confirm, setConfirm] = useState(0)
  const [tick, setTick] = useState(Date.now())

  const pages = useMemo(() => {
    if (!data) return null
    try {
      return mockPlan(data, ed, slot)
    } catch {
      return null
    }
  }, [data, ed, slot])

  const running = attempt && !attempt.end
  useEffect(() => {
    if (!running || !attempt?.timed) return
    const id = setInterval(() => setTick(Date.now()), 500)
    return () => clearInterval(id)
  }, [running, attempt?.timed])

  // Timed mode: when the time for a skill runs out, move to the next skill (or finish).
  useEffect(() => {
    if (!attempt || attempt.end || !attempt.timed || !attempt.deadline || !pages) return
    if (tick < attempt.deadline) return
    let step = attempt.step
    let deadline = attempt.deadline
    let skill = pages[step].g.skill
    while (deadline <= tick) {
      while (step < pages.length && pages[step].g.skill === skill) step++
      if (step >= pages.length) {
        finish()
        return
      }
      skill = pages[step].g.skill
      deadline += TIME_LIMITS[track][skill] * 60_000
    }
    update((a) => {
      a.step = step
      a.deadline = deadline
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick])

  useEffect(() => {
    if (attempt?.end) navigate(`/exams/${track}/result/${attempt.id}`, { replace: true })
  }, [attempt?.end, attempt?.id, navigate, track])

  if (error) return <Banner tone="danger" action={<Button size="sm" onClick={retry}>{t('common.retry')}</Button>}>{t('bank.loadError')}</Banner>
  if (!data) return <Spinner label={t('bank.loading')} />
  if (!pages) return <Banner tone="warning" action={<ButtonLink to={`/exams/${track}`} size="sm">{t('exams.title')}</ButtonLink>}>{t('exams.notFound')}</Banner>

  function update(fn: (a: BankAttempt) => void) {
    if (!attemptId) return
    progress.update((d) => {
      const a = d.bankMocks[attemptId]
      if (a) fn(a)
    })
  }

  function begin() {
    const id = uid()
    const attempt: BankAttempt = { id, ed, slot, track, timed, start: now(), step: 0, replies: {}, plays: {}, deadline: timed ? Date.now() + TIME_LIMITS[track].listening * 60_000 : null }
    progress.update((d) => {
      d.bankMocks[id] = attempt
      d.bankSlots[`${ed}:${slot}`] = id
    })
  }

  function finish() {
    const current = progress.get().bankMocks[attemptId!]
    if (!current || !pages) return
    const submitted = []
    for (const { g, items } of pages) {
      for (const q of items) {
        const r = current.replies[q.id]
        if (isAnswered(q, r)) {
          submitted.push(q)
          logBankResponse(track, g, q, r ?? {})
        }
      }
    }
    markDone(track, submitted)
    update((a) => (a.end = now()))
    logActivity('mock', { meta: `${ed}-${slot}`, speakingSec: 6 * 60 })
  }

  if (!attempt) {
    const totals = SKILLS.map((s) => [s, pages.filter((p) => p.g.skill === s).reduce((n, p) => n + p.items.length, 0)] as const)
    return (
      <div className="narrow">
        <Link to={`/exams/${track}`} className="back-link"><Icon name="back" /> {t('exams.title')}</Link>
        <Card className="exam-intro">
          <p className="eyebrow">{EDITION_NAMES[ed]}</p>
          <h1>{t('exams.variant', { n: pad(slot) })}</h1>
          <div className="skill-stats">
            {totals.map(([s, n]) => (
              <div key={s}><b>{n}</b><span>{t(`skills.${s}`)}</span></div>
            ))}
          </div>
          <p>{t(track === 'IELTS' ? 'exams.introIelts' : 'exams.introCefr')}</p>
          <div>
            <p className="field-label">{t('exams.mode')}</p>
            <Segmented label={t('exams.mode')} value={timed ? 'timed' : 'free'} onChange={(v) => setTimed(v === 'timed')} options={[{ value: 'free', label: t('exams.free') }, { value: 'timed', label: t('exams.timed') }]} />
          </div>
          {timed ? (
            <p className="muted small">
              {t('exams.timeLimits')}: {SKILLS.map((s) => `${t(`skills.${s}`)} ${TIME_LIMITS[track][s]} ${t('common.min')}`).join(' · ')}. {t('exams.timerNote')}
            </p>
          ) : null}
          <div className="actions">
            <Button size="lg" icon="play" onClick={begin}>{t('exams.begin')}</Button>
          </div>
        </Card>
      </div>
    )
  }

  if (attempt.end) return <Spinner />
  const step = Math.min(attempt.step, pages.length - 1)
  const page = pages[step]
  const remaining = attempt.deadline ? Math.max(0, Math.ceil((attempt.deadline - tick) / 1000)) : null
  const canBack = step > 0 && (!attempt.timed || pages[step - 1].g.skill === page.g.skill)
  const last = step === pages.length - 1
  const missing = pages.reduce((n, p) => n + p.items.filter((q) => !isAnswered(q, attempt.replies[q.id])).length, 0)

  const patch = (id: string, p: Partial<Reply>) => update((a) => (a.replies[id] = { ...a.replies[id], ...p }))

  function move(to: number) {
    if (to >= pages!.length) {
      if (missing && confirm !== step + 1) {
        setConfirm(step + 1)
        return
      }
      finish()
      return
    }
    const nextSkill = pages![to].g.skill
    update((a) => {
      if (a.timed && page.g.skill !== nextSkill) a.deadline = Date.now() + TIME_LIMITS[track][nextSkill] * 60_000
      a.step = to
    })
    setConfirm(0)
    window.scrollTo(0, 0)
  }

  return (
    <div className="bank-view">
      <div className="exam-bar">
        <b>{EDITION_NAMES[ed]} · {t('exams.variant', { n: pad(slot) })}</b>
        <span>{t('exams.page', { n: step + 1, total: pages.length })}</span>
        {remaining != null ? <span className={`timer${remaining < 120 ? ' is-low' : ''}`}><Icon name="clock" /> {t(`skills.${page.g.skill}`)} · {formatClock(remaining)}</span> : null}
      </div>
      <Progress value={step + 1} max={pages.length} label={t('exams.progress')} />
      <div className="split">
        <div className="split-left">
          <Stimulus g={page.g} mode="mock" plays={attempt.plays[page.g.id] ?? 0} onPlay={() => update((a) => (a.plays[page.g.id] = (a.plays[page.g.id] ?? 0) + 1))} />
        </div>
        <div className="split-right">
          {page.items.map((q, i) => (
            <QuestionCard key={q.id} q={q} g={page.g} index={i} mode="mock" reply={attempt.replies[q.id] ?? {}} clipKey={`mock:${attempt.id}:${q.id}`} onChange={(p) => patch(q.id, p)} />
          ))}
          {confirm === step + 1 ? (
            <Banner tone="warning" title={t('exams.missingTitle', { count: missing })} action={<Button size="sm" onClick={finish}>{t('exams.submitAnyway')}</Button>}>
              {t('exams.missingText')}
            </Banner>
          ) : null}
          <div className="actions sticky-actions">
            {canBack ? <Button variant="ghost" icon="back" onClick={() => move(step - 1)}>{t('exams.prev')}</Button> : null}
            <Button onClick={() => move(step + 1)}>{last ? t('exams.submit') : t('exams.nextPart')}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
