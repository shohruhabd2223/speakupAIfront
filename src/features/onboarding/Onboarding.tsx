import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Cefr, ConsentType, Goal, Track } from '@/api/types'
import { Banner, Button, Field, Icon, Progress, Segmented, Switch } from '@/components/ui'
import { ageGate } from '@/lib/safety'
import { cx } from '@/lib/core'
import { usePrefs } from '@/store/prefs'
import { useSession, useUser } from '@/store/session'
import { useProgressStore } from '@/store/progress'

const GOALS: Goal[] = ['ielts', 'work', 'travel', 'conversation', 'study']
const INTERESTS = ['technology', 'travel', 'music', 'sport', 'food', 'movies', 'books', 'business', 'science', 'art', 'games', 'nature'] as const
const L1 = ['uz', 'ru', 'kk', 'tg', 'ky', 'tr', 'other'] as const
const CONSENTS: ConsentType[] = ['ai_feedback', 'captions', 'evidence_buffer', 'training']

export default function Onboarding() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useUser()
  const setUser = useSession((s) => s.setUser)
  const setSession = useSession((s) => s.setSession)
  const lang = usePrefs((s) => s.lang)
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const year = new Date().getFullYear()
  const [birthYear, setBirthYear] = useState<number | ''>('')
  const [name, setName] = useState(user?.name ?? '')
  const [l1, setL1] = useState<string>(lang === 'ru' ? 'ru' : 'uz')
  const [track, setTrack] = useState<Track>('IELTS')
  const [goals, setGoals] = useState<Goal[]>(['ielts'])
  const [interests, setInterests] = useState<string[]>([])
  const [minutes, setMinutes] = useState<10 | 20 | 30>(20)
  const [targetBand, setTargetBand] = useState(7)
  const [targetLevel, setTargetLevel] = useState<Cefr>('B2')
  const [examDate, setExamDate] = useState('')
  const [consents, setConsents] = useState<Record<ConsentType, boolean>>({ ai_feedback: true, captions: false, evidence_buffer: true, training: false })

  // Already onboarded (e.g. opened /onboarding directly): go home once, on mount only.
  useEffect(() => {
    if (user?.onboarded) navigate('/', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!user && !blocked) return <Navigate to="/welcome" replace />

  const gate = birthYear ? ageGate(birthYear) : null
  const teen = gate === 'teen'
  const steps = ['age', 'about', 'plan', 'consents'] as const

  async function confirmAge() {
    if (!birthYear) return
    if (gate === 'blocked') {
      // AC-01: registration stops and nothing about the child is kept.
      setBusy(true)
      try {
        await api.profile.remove()
      } catch {
        /* nothing stored yet */
      }
      if (user) useProgressStore.getState().clear(user.id)
      setSession(null)
      setBlocked(true)
      setBusy(false)
      return
    }
    setStep(1)
  }

  async function finish() {
    setBusy(true)
    try {
      for (const type of CONSENTS) await api.consents.set(type, consents[type])
      const updated = await api.profile.update({
        name: name.trim(),
        birthYear: Number(birthYear),
        ageBand: teen ? 'teen' : 'adult',
        l1,
        track,
        goals,
        interests,
        dailyMinutes: minutes,
        targetBand: track === 'IELTS' ? targetBand : undefined,
        targetLevel: track === 'CEFR' ? targetLevel : undefined,
        examDate: examDate || undefined,
        uiLang: lang,
        onboarded: true,
      })
      setUser(updated)
      navigate('/placement', { replace: true, state: { first: true } })
    } finally {
      setBusy(false)
    }
  }

  if (blocked) {
    return (
      <div className="onboarding">
        <div className="card onboarding-card center">
          <span className="iconbox big"><Icon name="shield" /></span>
          <h1>{t('onboarding.blockedTitle')}</h1>
          <p className="lead">{t('onboarding.blockedText')}</p>
          <Button variant="secondary" onClick={() => navigate('/welcome', { replace: true })}>{t('onboarding.blockedBack')}</Button>
        </div>
      </div>
    )
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <div className="onboarding">
      <div className="card onboarding-card">
        <div className="onboarding-progress">
          <span>{t('onboarding.step', { n: step + 1, total: steps.length })}</span>
          <Progress value={step + 1} max={steps.length} label={t('onboarding.progress')} />
        </div>

        {step === 0 ? (
          <div className="stack">
            <h1>{t('onboarding.age.title')}</h1>
            <p className="muted">{t('onboarding.age.lead')}</p>
            <Field label={t('onboarding.age.year')}>
              <select value={birthYear} onChange={(e) => setBirthYear(e.target.value ? Number(e.target.value) : '')}>
                <option value="">{t('onboarding.age.choose')}</option>
                {Array.from({ length: 90 }, (_, i) => year - 5 - i).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </Field>
            {gate === 'teen' ? <Banner tone="info" title={t('onboarding.age.teenTitle')}>{t('onboarding.age.teenText')}</Banner> : null}
            {gate === 'adult' ? <Banner tone="success">{t('onboarding.age.adultText')}</Banner> : null}
            <div className="onboarding-actions">
              <span />
              <Button onClick={confirmAge} disabled={!birthYear} loading={busy}>{t('common.continue')}</Button>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="stack">
            <h1>{t('onboarding.about.title')}</h1>
            <Field label={t('onboarding.about.name')}>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="given-name" />
            </Field>
            <Field label={t('onboarding.about.l1')}>
              <select value={l1} onChange={(e) => setL1(e.target.value)}>
                {L1.map((code) => <option key={code} value={code}>{t(`onboarding.l1.${code}`)}</option>)}
              </select>
            </Field>
            <div>
              <p className="field-label">{t('onboarding.about.track')}</p>
              <div className="choice-cards">
                {(['IELTS', 'CEFR'] as Track[]).map((tr) => (
                  <button key={tr} type="button" className={cx('choice-card', track === tr && 'is-active')} onClick={() => setTrack(tr)} aria-pressed={track === tr}>
                    <b>{tr}</b>
                    <small>{t(`onboarding.about.trackHint.${tr}`)}</small>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="field-label">{t('onboarding.about.goals')}</p>
              <div className="chips">
                {GOALS.map((g) => (
                  <button key={g} type="button" className={cx('chip-toggle', goals.includes(g) && 'is-active')} aria-pressed={goals.includes(g)} onClick={() => setGoals(toggle(goals, g))}>
                    {t(`goals.${g}`)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="field-label">{t('onboarding.about.interests')}</p>
              <div className="chips">
                {INTERESTS.map((i) => (
                  <button key={i} type="button" className={cx('chip-toggle', interests.includes(i) && 'is-active')} aria-pressed={interests.includes(i)} onClick={() => setInterests(toggle(interests, i))}>
                    {t(`onboarding.interests.${i}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="onboarding-actions">
              <Button variant="ghost" icon="back" onClick={() => setStep(0)}>{t('common.back')}</Button>
              <Button onClick={() => setStep(2)} disabled={!name.trim() || !goals.length}>{t('common.continue')}</Button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="stack">
            <h1>{t('onboarding.plan.title')}</h1>
            <p className="muted">{t('onboarding.plan.lead')}</p>
            <div>
              <p className="field-label">{t('onboarding.plan.minutes')}</p>
              <Segmented label={t('onboarding.plan.minutes')} value={minutes} onChange={setMinutes} options={[10, 20, 30].map((m) => ({ value: m as 10 | 20 | 30, label: t('common.minutesValue', { count: m }) }))} />
            </div>
            {track === 'IELTS' ? (
              <Field label={t('onboarding.plan.targetBand')}>
                <select value={targetBand} onChange={(e) => setTargetBand(Number(e.target.value))}>
                  {[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5].map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
            ) : (
              <Field label={t('onboarding.plan.targetLevel')}>
                <select value={targetLevel} onChange={(e) => setTargetLevel(e.target.value as Cefr)}>
                  {(['A2', 'B1', 'B2', 'C1'] as Cefr[]).map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
            )}
            <Field label={t('onboarding.plan.examDate')} hint={t('onboarding.plan.examDateHint')}>
              <input type="date" value={examDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setExamDate(e.target.value)} />
            </Field>
            <div className="onboarding-actions">
              <Button variant="ghost" icon="back" onClick={() => setStep(1)}>{t('common.back')}</Button>
              <Button onClick={() => setStep(3)}>{t('common.continue')}</Button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="stack">
            <h1>{t('onboarding.consents.title')}</h1>
            <p className="muted">{t('onboarding.consents.lead')}</p>
            <div className="switch-list">
              {CONSENTS.filter((c) => !(teen && c === 'evidence_buffer')).map((c) => (
                <Switch
                  key={c}
                  checked={consents[c]}
                  onChange={(v) => setConsents({ ...consents, [c]: v })}
                  label={t(`consents.${c}.title`)}
                  description={t(`consents.${c}.text`)}
                />
              ))}
            </div>
            <Banner tone="info">{t('onboarding.consents.change')}</Banner>
            <div className="onboarding-actions">
              <Button variant="ghost" icon="back" onClick={() => setStep(2)}>{t('common.back')}</Button>
              <Button onClick={finish} loading={busy}>{t('onboarding.finish')}</Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
