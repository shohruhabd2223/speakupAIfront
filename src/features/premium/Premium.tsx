import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Entitlements, Payment, PaymentProvider, Plan, PlanId } from '@/api/types'
import { Badge, Banner, Button, Card, Icon, Modal, PageHeader } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import { cx } from '@/lib/core'
import { useRequiredUser, useSession } from '@/store/session'
import { useSandbox } from '@/store/config'

const FEATURES = ['lessons', 'aiMinutes', 'liveCalls', 'mocks', 'pronunciation', 'filters', 'ads'] as const
const WEB_PROVIDERS: PaymentProvider[] = ['payme', 'click', 'card']

export default function Premium() {
  const paySandbox = useSandbox('payments')
  const { t } = useTranslation()
  const f = useFormat()
  const user = useRequiredUser()
  const setUser = useSession((s) => s.setUser)
  const [plans, setPlans] = useState<Plan[]>([])
  const [ent, setEnt] = useState<Entitlements | null>(null)
  const [payments, setPayments] = useState<Payment[]>([])
  const [checkout, setCheckout] = useState<PlanId | null>(null)
  const [provider, setProvider] = useState<PaymentProvider>('payme')
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)

  useEffect(() => {
    void Promise.all([api.billing.plans(), api.billing.entitlements(), api.billing.payments()]).then(([p, e, pay]) => {
      setPlans(p)
      setEnt(e)
      setPayments(pay)
    })
  }, [])

  const selected = plans.find((p) => p.id === checkout)
  const price = (p: Plan) => t('premium.priceUzs', { amount: f.number(p.priceUzs) })

  async function pay() {
    if (!checkout) return
    setBusy(true)
    try {
      const next = await api.billing.checkout(checkout, provider)
      setEnt(next)
      setPayments(await api.billing.payments())
      setUser({ ...user, premium: true })
      setCheckout(null)
      toast(t('premium.activated'), 'success')
    } catch {
      toast(t('premium.payError'), 'danger')
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    setBusy(true)
    try {
      setEnt(await api.billing.cancel())
      setConfirmCancel(false)
      toast(t('premium.cancelled'), 'success')
    } finally {
      setBusy(false)
    }
  }

  const active = ent && ent.plan !== 'free'

  return (
    <div>
      <PageHeader eyebrow={t('premium.eyebrow')} title={t('premium.title')} lead={t('premium.lead')} />
      {api.mode === 'mock' ? <Banner tone="brand" title={t('common.demoMode')}>{t('premium.demo')}</Banner> : paySandbox ? <Banner tone="brand" title={t('common.testMode')}>{t('premium.sandbox')}</Banner> : null}
      {active ? (
        <Card className="active-plan">
          <div className="row-between">
            <div>
              <Badge tone="success" icon="crown">{t(`premium.plans.${ent.plan}.name`)}</Badge>
              <p className="lead">{ent.cancelAtPeriodEnd ? t('premium.endsOn', { date: f.date(ent.renewsAt!) }) : t('premium.renewsOn', { date: f.date(ent.renewsAt!) })}</p>
            </div>
            {!ent.cancelAtPeriodEnd ? <Button variant="ghost" onClick={() => setConfirmCancel(true)}>{t('premium.cancel')}</Button> : null}
          </div>
        </Card>
      ) : null}
      <div className="plans">
        {plans.map((p) => (
          <Card key={p.id} className={cx('plan', p.id === 'premium_year' && 'is-featured', ent?.plan === p.id && 'is-current')}>
            {p.id === 'premium_year' ? <span className="plan-flag">{t('premium.bestValue')}</span> : null}
            <h2>{t(`premium.plans.${p.id}.name`)}</h2>
            <p className="plan-price">{price(p)}<small>{p.period ? ` / ${t(`premium.per.${p.period}`)}` : ''}</small></p>
            {p.priceUsd ? <p className="muted small">{t('premium.priceUsd', { amount: p.priceUsd.toFixed(2) })}</p> : <p className="muted small">&nbsp;</p>}
            <ul className="check-list">
              {FEATURES.map((k) => (
                <li key={k}><Icon name="check" /> {t(`premium.features.${k}.${p.id === 'free' ? 'free' : 'premium'}`)}</li>
              ))}
            </ul>
            {p.id === 'free' ? (
              <Button variant="secondary" disabled>{ent?.plan === 'free' ? t('premium.current') : t('premium.included')}</Button>
            ) : ent?.plan === p.id ? (
              <Button variant="secondary" disabled>{t('premium.current')}</Button>
            ) : (
              <Button icon="crown" onClick={() => setCheckout(p.id)}>{t('premium.choose')}</Button>
            )}
          </Card>
        ))}
      </div>
      <p className="muted small">{t('premium.fairNote')}</p>

      {payments.length ? (
        <Card>
          <h2>{t('premium.receipts')}</h2>
          <ul className="history-list">
            {payments.map((p) => (
              <li key={p.id}>
                <span><b>{t(`premium.plans.${p.plan}.name`)}</b> · {t(`premium.providers.${p.provider}`)}</span>
                <span>{t('premium.priceUzs', { amount: f.number(p.amount) })} · {f.date(p.createdAt)} <Badge tone="success">{t(`premium.paymentStatus.${p.status}`)}</Badge></span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Modal
        open={!!checkout}
        onClose={() => setCheckout(null)}
        title={t('premium.checkoutTitle')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCheckout(null)}>{t('common.cancel')}</Button>
            <Button onClick={pay} loading={busy}>{selected ? t('premium.payNow', { amount: f.number(selected.priceUzs) }) : ''}</Button>
          </>
        }
      >
        {selected ? (
          <>
            <div className="summary-box">
              <div className="row-between"><span>{t(`premium.plans.${selected.id}.name`)}</span><b>{price(selected)}</b></div>
              <p className="muted small">{t(`premium.plans.${selected.id}.terms`)}</p>
            </div>
            <p className="field-label">{t('premium.method')}</p>
            <div className="radio-list">
              {WEB_PROVIDERS.map((pr) => (
                <label key={pr} className={cx('radio-card', provider === pr && 'is-active')}>
                  <input type="radio" name="provider" checked={provider === pr} onChange={() => setProvider(pr)} />
                  <span><b>{t(`premium.providers.${pr}`)}</b><small className="muted">{t(`premium.providerHint.${pr}`)}</small></span>
                </label>
              ))}
            </div>
            <p className="muted small">{t('premium.storeNote')}</p>
          </>
        ) : null}
      </Modal>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title={t('premium.cancelTitle')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmCancel(false)}>{t('premium.keep')}</Button>
            <Button variant="danger" onClick={cancel} loading={busy}>{t('premium.confirmCancel')}</Button>
          </>
        }
      >
        <p>{t('premium.cancelText', { date: ent?.renewsAt ? f.date(ent.renewsAt) : '' })}</p>
      </Modal>
    </div>
  )
}
