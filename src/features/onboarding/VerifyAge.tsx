import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/api'
import { Banner, Button, ButtonLink, Card, Icon, PageHeader } from '@/components/ui'
import { cx } from '@/lib/core'
import { useFormat } from '@/i18n/format'
import { useRequiredUser, useSession } from '@/store/session'
import { useSandbox } from '@/store/config'

type Method = 'oneid' | 'document'

export default function VerifyAge() {
  const ageSandbox = useSandbox('ageVerification')
  const { t } = useTranslation()
  const f = useFormat()
  const navigate = useNavigate()
  const user = useRequiredUser()
  const setUser = useSession((s) => s.setUser)
  const [method, setMethod] = useState<Method>('oneid')
  const [phase, setPhase] = useState<'choose' | 'checking' | 'done'>('choose')
  const [error, setError] = useState('')

  if (user.ageBand === 'teen') {
    return (
      <div className="narrow">
        <PageHeader eyebrow={t('verify.eyebrow')} title={t('verify.teenTitle')} lead={t('verify.teenText')} />
        <ButtonLink to="/" variant="secondary" icon="home">{t('nav.items.home')}</ButtonLink>
      </div>
    )
  }

  if (user.ageVerifiedAt && phase !== 'done') {
    return (
      <div className="narrow">
        <PageHeader eyebrow={t('verify.eyebrow')} title={t('verify.alreadyTitle')} lead={t('verify.alreadyText', { date: f.date(user.ageVerifiedAt), level: user.trustLevel })} />
        <ButtonLink to="/live" icon="people">{t('verify.goLive')}</ButtonLink>
      </div>
    )
  }

  async function start() {
    setPhase('checking')
    setError('')
    try {
      const { id } = await api.age.start(method)
      const updated = await api.age.complete(id)
      setUser(updated)
      setPhase('done')
    } catch (e) {
      setError(e instanceof ApiError ? t(`errors.${e.code}` as never, { defaultValue: t('errors.generic') }) : t('errors.generic'))
      setPhase('choose')
    }
  }

  if (phase === 'done') {
    return (
      <div className="narrow">
        <Card className="center success-card">
          <span className="iconbox big success"><Icon name="check" /></span>
          <h1>{t('verify.doneTitle')}</h1>
          <p className="lead">{t('verify.doneText')}</p>
          <div className="actions center">
            <Button icon="people" onClick={() => navigate('/live')}>{t('verify.goLive')}</Button>
            <ButtonLink to="/" variant="secondary">{t('nav.items.home')}</ButtonLink>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="narrow">
      <PageHeader eyebrow={t('verify.eyebrow')} title={t('verify.title')} lead={t('verify.lead')} />
      <div className="choice-cards tall">
        {(['oneid', 'document'] as Method[]).map((m) => (
          <button key={m} type="button" className={cx('choice-card', method === m && 'is-active')} aria-pressed={method === m} onClick={() => setMethod(m)}>
            <Icon name={m === 'oneid' ? 'shield' : 'user'} />
            <b>{t(`verify.methods.${m}.title`)}</b>
            <small>{t(`verify.methods.${m}.text`)}</small>
          </button>
        ))}
      </div>
      <Card>
        <h3>{t('verify.whyTitle')}</h3>
        <ul className="check-list">
          <li><Icon name="check" /> {t('verify.why1')}</li>
          <li><Icon name="check" /> {t('verify.why2')}</li>
          <li><Icon name="lock" /> {t('verify.why3')}</li>
        </ul>
        {error ? <Banner tone="danger">{error}</Banner> : null}
        {api.mode === 'mock' ? <Banner tone="brand" title={t('common.demoMode')}>{t('verify.demo')}</Banner> : ageSandbox ? <Banner tone="brand" title={t('common.testMode')}>{t('verify.sandbox')}</Banner> : null}
        <div className="actions">
          <Button size="lg" onClick={start} loading={phase === 'checking'}>{phase === 'checking' ? t('verify.checking') : t('verify.start')}</Button>
        </div>
      </Card>
    </div>
  )
}
