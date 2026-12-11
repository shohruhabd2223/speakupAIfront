import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Entitlements, Track } from '@/api/types'
import { Badge, Banner, Button, Card, Icon, PageHeader, Segmented, Spinner } from '@/components/ui'
import { useFormat } from '@/i18n/format'
import { editionsFor, mockSlots, type Edition } from '@/lib/bank'
import { cx, pad } from '@/lib/core'
import { useProgress } from '@/store/progress'
import { useRequiredUser } from '@/store/session'
import { useBank } from '../bank/useBank'

export const EDITION_NAMES: Record<Edition, string> = { academic: 'IELTS Academic', general: 'IELTS General Training', multi: 'UZBMB Multilevel' }

export default function Exams() {
  const { t } = useTranslation()
  const f = useFormat()
  const navigate = useNavigate()
  const user = useRequiredUser()
  const params = useParams()
  const track: Track = params.track === 'CEFR' ? 'CEFR' : params.track === 'IELTS' ? 'IELTS' : user.track
  const { data, error, retry } = useBank(track)
  const mocks = useProgress((d) => d.bankMocks)
  const slots = useProgress((d) => d.bankSlots)
  const official = useProgress((d) => d.official)
  const [ent, setEnt] = useState<Entitlements | null>(null)
  useEffect(() => {
    api.billing.entitlements().then(setEnt).catch(() => {})
  }, [])
  const full = ent?.limits.fullMocks ?? false
  const history = Object.values(mocks).filter((m) => m.track === track && m.end).sort((a, b) => (b.end ?? '').localeCompare(a.end ?? ''))
  const officialHistory = Object.values(official).filter((o) => o.end && (track === 'CEFR' ? o.edition === 'multi' : o.edition !== 'multi'))

  return (
    <div>
      <PageHeader
        eyebrow={t('exams.eyebrow')}
        title={t('exams.title')}
        lead={t('exams.lead')}
        actions={<Segmented label={t('plan.track')} value={track} onChange={(v) => navigate(`/exams/${v}`)} options={[{ value: 'IELTS', label: 'IELTS' }, { value: 'CEFR', label: 'CEFR' }]} />}
      />
      <Banner tone="info">{t('exams.scoreNote')}</Banner>

      <h2 className="section-title">{t('exams.variants')}</h2>
      {error ? <Banner tone="danger" action={<Button size="sm" onClick={retry}>{t('common.retry')}</Button>}>{t('bank.loadError')}</Banner> : null}
      {!data && !error ? <Spinner label={t('bank.loading')} /> : null}
      {data
        ? editionsFor(track).map((ed) => (
            <section key={ed} className="edition-block">
              <h3>{EDITION_NAMES[ed]}</h3>
              <div className="variant-grid">
                {Array.from({ length: mockSlots(data, ed) }, (_, i) => i + 1).map((slot) => {
                  const id = slots[`${ed}:${slot}`]
                  const attempt = id ? mocks[id] : undefined
                  const locked = !full && slot > 1
                  const to = locked ? '/premium' : attempt?.end ? `/exams/${track}/result/${attempt.id}` : `/exams/${track}/mock/${ed}/${slot}`
                  return (
                    <Link key={slot} to={to} className={cx('variant-card', attempt?.end && 'is-done', locked && 'is-locked')}>
                      <span className="variant-num">{pad(slot)}</span>
                      <span>
                        <b>{t('exams.variant', { n: pad(slot) })}</b>
                        <small>{locked ? t('exams.premiumOnly') : attempt?.end ? t('exams.finishedOn', { date: f.shortDate(attempt.end) }) : attempt ? t('exams.inProgress') : t('exams.notStarted')}</small>
                      </span>
                      <Icon name={locked ? 'lock' : attempt?.end ? 'check' : 'next'} />
                    </Link>
                  )
                })}
              </div>
            </section>
          ))
        : null}

      <h2 className="section-title">{t('exams.official')}</h2>
      <p className="muted">{t('exams.officialLead')}</p>
      <div className="feature-grid">
        {editionsFor(track).map((ed) => (
          <Link key={ed} to={`/exams/official/${ed}`} className="feature-card">
            <span className="iconbox"><Icon name="external" /></span>
            <Badge tone="info">{ed === 'multi' ? 'UZBMB' : 'British Council'}</Badge>
            <h3>{EDITION_NAMES[ed]}</h3>
            <p>{t('exams.officialCard')}</p>
          </Link>
        ))}
      </div>

      {history.length || officialHistory.length ? (
        <Card>
          <h2>{t('exams.history')}</h2>
          <ul className="history-list">
            {history.map((m) => (
              <li key={m.id}>
                <Link to={`/exams/${track}/result/${m.id}`}>
                  <b>{EDITION_NAMES[m.ed]} · {t('exams.variant', { n: pad(m.slot) })}</b>
                  <span className="muted">{f.dateTime(m.end!)}</span>
                </Link>
              </li>
            ))}
            {officialHistory.map((o) => (
              <li key={o.id}>
                <Link to={`/exams/official/${o.edition}/${o.id}`}>
                  <b>{EDITION_NAMES[o.edition]} · {t('exams.officialShort')}</b>
                  <span className="muted">{f.dateTime(o.end!)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}
