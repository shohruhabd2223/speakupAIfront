import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { PlacementResult } from '@/api/types'
import { AiBadge, Badge, Banner, Button, ButtonLink, Card, EstimateView, Icon, PageHeader, Progress } from '@/components/ui'
import { LEVELS, nextItem, PLACEMENT_ITEMS, PLACEMENT_LENGTH } from '@/data/placement'
import { cx } from '@/lib/core'
import { logActivity, progress, useProgress } from '@/store/progress'
import { useRequiredUser, useSession } from '@/store/session'

type Answer = { itemId: string; choice: number; correct: boolean; level: string }

export default function Placement() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const first = Boolean((location.state as { first?: boolean } | null)?.first)
  const user = useRequiredUser()
  const setUser = useSession((s) => s.setUser)
  const saved = useProgress((d) => d.placement)
  const [phase, setPhase] = useState<'intro' | 'test' | 'result'>(saved && !first ? 'result' : 'intro')
  const [levelIndex, setLevelIndex] = useState(2)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [result, setResult] = useState<PlacementResult | null>(saved ?? null)
  const [busy, setBusy] = useState(false)

  const used = useMemo(() => new Set(answers.map((a) => a.itemId)), [answers])
  const item = phase === 'test' ? nextItem(levelIndex, used) : undefined

  async function submit(all: Answer[]) {
    setBusy(true)
    try {
      const res = await api.placement.submit(all)
      progress.update((d) => (d.placement = res))
      logActivity('placement')
      setUser({ ...user, cefr: res.cefr, speakingBand: res.speaking })
      setResult(res)
      setPhase('result')
    } finally {
      setBusy(false)
    }
  }

  function answer() {
    if (!item || picked == null) return
    const full = PLACEMENT_ITEMS.find((i) => i.id === item.id)!
    const correct = full.correct === picked
    const next = [...answers, { itemId: item.id, choice: picked, correct, level: item.level }]
    setAnswers(next)
    setPicked(null)
    setLevelIndex((i) => Math.max(0, Math.min(LEVELS.length - 1, i + (correct ? 1 : -1))))
    if (next.length >= PLACEMENT_LENGTH || !nextItem(levelIndex + (correct ? 1 : -1), new Set(next.map((a) => a.itemId)))) void submit(next)
  }

  if (phase === 'intro') {
    return (
      <div className="narrow">
        <PageHeader eyebrow={t('placement.eyebrow')} title={t('placement.title')} lead={t('placement.lead')} />
        <Card className="placement-intro">
          <ul className="check-list">
            <li><Icon name="clock" /> {t('placement.point1', { n: PLACEMENT_LENGTH })}</li>
            <li><Icon name="target" /> {t('placement.point2')}</li>
            <li><Icon name="sparkle" /> {t('placement.point3')}</li>
          </ul>
          <Banner tone="info">{t('placement.contentNote')}</Banner>
          <div className="actions">
            <Button size="lg" icon="play" onClick={() => setPhase('test')}>{t('placement.start')}</Button>
            {first ? <Button variant="ghost" onClick={() => navigate('/', { replace: true })}>{t('placement.later')}</Button> : null}
          </div>
        </Card>
      </div>
    )
  }

  if (phase === 'test' && item) {
    return (
      <div className="narrow">
        <div className="test-top">
          <span>{t('placement.question', { n: answers.length + 1, total: PLACEMENT_LENGTH })}</span>
          <Badge tone="neutral">{t(`skills.${item.skill}`)}</Badge>
        </div>
        <Progress value={answers.length} max={PLACEMENT_LENGTH} label={t('placement.progress')} />
        <Card className="question-card">
          {item.context ? <p className="quote" lang="en">{item.context}</p> : null}
          <h2 lang="en">{item.prompt}</h2>
          <div className="options">
            {item.choices.map((c, i) => (
              <button key={c} type="button" className={cx('option', picked === i && 'is-selected')} onClick={() => setPicked(i)} aria-pressed={picked === i} lang="en">
                <span className="option-key">{String.fromCharCode(65 + i)}</span>
                {c}
              </button>
            ))}
          </div>
          <div className="actions end">
            <Button onClick={answer} disabled={picked == null} loading={busy}>{t('common.next')}</Button>
          </div>
        </Card>
      </div>
    )
  }

  if (!result) return null
  return (
    <div className="narrow">
      <PageHeader eyebrow={t('placement.resultEyebrow')} title={t('placement.resultTitle', { level: result.cefr })} lead={t('placement.resultLead')} />
      <div className="grid-2">
        <Card>
          <div className="row-between"><h3>{t('placement.level')}</h3><AiBadge /></div>
          <p className="big-level">{result.cefr}</p>
          <Badge tone="warning">{t('ai.estimateBadge')}</Badge>
          <ul className="kv">
            {(['grammar', 'vocabulary', 'reading'] as const).map((s) => (
              <li key={s}><span>{t(`skills.${s}`)}</span><b>{result.skills[s]}</b></li>
            ))}
          </ul>
        </Card>
        <Card>
          <h3>{t('placement.speaking')}</h3>
          <EstimateView estimate={result.speaking} />
          <p className="muted small">{t('placement.speakingNote')}</p>
        </Card>
      </div>
      <Card>
        <h3>{t('placement.focus')}</h3>
        <div className="chips">
          {result.weakAreas.map((w) => <Badge key={w} tone="brand">{t(`skills.${w}` as never)}</Badge>)}
        </div>
        <p>{t('placement.planReady', { minutes: user.dailyMinutes })}</p>
        <div className="actions">
          <ButtonLink to="/plan" icon="plan">{t('placement.openPlan')}</ButtonLink>
          {user.ageBand === 'adult' && !user.ageVerifiedAt ? <ButtonLink to="/verify-age" variant="secondary" icon="shield">{t('placement.verifyAge')}</ButtonLink> : null}
          <Button variant="ghost" icon="refresh" onClick={() => { setAnswers([]); setLevelIndex(2); setPhase('test') }}>{t('placement.retake')}</Button>
        </div>
      </Card>
    </div>
  )
}
