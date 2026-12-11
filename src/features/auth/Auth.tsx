import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/api'
import { Banner, Button, Field, Icon, Segmented } from '@/components/ui'
import { usePrefs } from '@/store/prefs'
import { useSession } from '@/store/session'
import type { Session } from '@/api/types'

type Channel = 'phone' | 'email'

export default function Auth() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setSession = useSession((s) => s.setSession)
  const setLang = usePrefs((s) => s.setLang)
  const [channel, setChannel] = useState<Channel>('phone')
  const [destination, setDestination] = useState('')
  const [requestId, setRequestId] = useState<string | null>(null)
  const [devCode, setDevCode] = useState<string | undefined>()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [resendIn, setResendIn] = useState(0)

  useEffect(() => {
    if (resendIn <= 0) return
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendIn])

  const valid = channel === 'phone' ? /^\+?\d[\d\s-]{7,16}$/.test(destination.trim()) : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(destination.trim())

  const finish = (session: Session) => {
    setSession(session)
    if (session.user.onboarded && session.user.uiLang) setLang(session.user.uiLang)
    navigate(session.user.onboarded ? '/' : '/onboarding', { replace: true })
  }

  const fail = (e: unknown) => setError(e instanceof ApiError ? t(`errors.${e.code}` as never, { defaultValue: t('errors.generic') }) : t('errors.generic'))

  async function request(e?: FormEvent) {
    e?.preventDefault()
    if (!valid) {
      setError(t(channel === 'phone' ? 'auth.invalidPhone' : 'auth.invalidEmail'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.auth.requestOtp(destination.trim(), channel)
      setRequestId(res.requestId)
      setDevCode(res.devCode)
      setResendIn(60)
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!requestId) return
    setBusy(true)
    setError('')
    try {
      finish(await api.auth.verifyOtp(requestId, code))
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  async function social(provider: 'google' | 'apple') {
    setBusy(true)
    setError('')
    try {
      finish(await api.auth.social(provider))
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth-card card">
        <p className="eyebrow">{t('auth.eyebrow')}</p>
        <h1>{requestId ? t('auth.codeTitle') : t('auth.title')}</h1>
        <p className="muted">{requestId ? t('auth.codeLead', { destination }) : t('auth.lead')}</p>

        {!requestId ? (
          <form onSubmit={request} className="stack">
            <Segmented
              label={t('auth.channel')}
              value={channel}
              onChange={(v) => { setChannel(v); setDestination(''); setError('') }}
              options={[{ value: 'phone', label: t('auth.phone') }, { value: 'email', label: t('auth.email') }]}
            />
            <Field label={channel === 'phone' ? t('auth.phone') : t('auth.email')} error={error || undefined}>
              <input
                type={channel === 'phone' ? 'tel' : 'email'}
                inputMode={channel === 'phone' ? 'tel' : 'email'}
                autoComplete={channel === 'phone' ? 'tel' : 'email'}
                placeholder={channel === 'phone' ? '+998 90 123 45 67' : 'name@example.com'}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" size="lg" loading={busy} disabled={!destination.trim()}>{t('auth.getCode')}</Button>
            <div className="divider"><span>{t('common.or')}</span></div>
            <div className="social-row">
              <Button variant="secondary" onClick={() => social('google')} disabled={busy}>
                <span className="social-logo" aria-hidden="true">G</span> {t('auth.google')}
              </Button>
              <Button variant="secondary" onClick={() => social('apple')} disabled={busy}>
                <span className="social-logo" aria-hidden="true">A</span> {t('auth.apple')}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={verify} className="stack">
            {devCode ? (
              <Banner tone="brand" title={t(api.mode === 'mock' ? 'common.demoMode' : 'common.testMode')}>{t('auth.devCode', { code: devCode })}</Banner>
            ) : null}
            <Field label={t('auth.code')} error={error || undefined}>
              <input
                className="otp-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="\d{6}"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
                required
              />
            </Field>
            <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>{t('auth.verify')}</Button>
            <div className="row-between">
              <button type="button" className="link-btn" onClick={() => { setRequestId(null); setCode(''); setError('') }}>
                <Icon name="back" /> {t('auth.change')}
              </button>
              <button type="button" className="link-btn" disabled={resendIn > 0 || busy} onClick={() => request()}>
                {resendIn > 0 ? t('auth.resendIn', { s: resendIn }) : t('auth.resend')}
              </button>
            </div>
          </form>
        )}
        <p className="auth-terms">{t('auth.terms')}</p>
      </div>
    </div>
  )
}
