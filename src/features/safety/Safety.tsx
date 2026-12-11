import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Appeal, Block, Report, Restriction, TrustLevel } from '@/api/types'
import { Badge, Banner, Button, ButtonLink, Card, Empty, Field, Icon, Modal, PageHeader } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import { cx } from '@/lib/core'
import { useRequiredUser } from '@/store/session'

const LEVELS: TrustLevel[] = ['T0', 'T1', 'T2', 'T3']

export default function Safety() {
  const { t } = useTranslation()
  const f = useFormat()
  const user = useRequiredUser()
  const [reports, setReports] = useState<Report[]>([])
  const [blocks, setBlocks] = useState<Block[]>([])
  const [restrictions, setRestrictions] = useState<Restriction[]>([])
  const [appeals, setAppeals] = useState<Appeal[]>([])
  const [appealFor, setAppealFor] = useState<string | null>(null)
  const [appealText, setAppealText] = useState('')

  useEffect(() => {
    void Promise.all([api.safety.reports(), api.safety.blocks(), api.safety.restrictions(), api.safety.appeals()]).then(([r, b, x, a]) => {
      setReports(r)
      setBlocks(b)
      setRestrictions(x)
      setAppeals(a)
    })
  }, [])

  async function sendAppeal() {
    if (!appealFor || !appealText.trim()) return
    const a = await api.safety.appeal(appealFor, appealText.trim())
    setAppeals([a, ...appeals])
    setAppealFor(null)
    setAppealText('')
    toast(t('safety.appealSent', { date: f.date(a.dueAt) }), 'success')
  }

  const current = LEVELS.indexOf(user.trustLevel as TrustLevel)

  return (
    <div>
      <PageHeader eyebrow={t('safety.eyebrow')} title={t('safety.title')} lead={t('safety.lead')} />
      {user.ageBand === 'teen' ? <Banner tone="info" title={t('safety.teenTitle')}>{t('safety.teenText')}</Banner> : null}

      <Card>
        <h2>{t('safety.trustTitle')}</h2>
        <p className="muted">{t('safety.trustLead')}</p>
        <ol className="trust-steps">
          {LEVELS.map((lvl, i) => (
            <li key={lvl} className={cx(i <= current && 'is-done', i === current && 'is-current')}>
              <span className="trust-dot">{i < current ? <Icon name="check" /> : lvl}</span>
              <b>{t(`safety.levels.${lvl}.title`)}</b>
              <small>{t(`safety.levels.${lvl}.text`)}</small>
            </li>
          ))}
        </ol>
        {user.trustLevel === 'restricted' ? <Banner tone="danger">{t('safety.levels.restricted.text')}</Banner> : null}
        {user.trustLevel === 'T0' && user.ageBand === 'adult' ? <ButtonLink to="/verify-age" icon="shield">{t('placement.verifyAge')}</ButtonLink> : null}
        {user.trustLevel === 'T1' ? <p className="small">{t('safety.toT2', { count: Math.max(0, 10 - user.cleanSessions) })}</p> : null}
      </Card>

      {restrictions.length ? (
        <Card>
          <h2>{t('safety.restrictions')}</h2>
          <ul className="history-list">
            {restrictions.map((r) => (
              <li key={r.id}>
                <span><b>{r.reason}</b><small className="muted"> · {r.expiresAt ? t('safety.until', { date: f.dateTime(r.expiresAt) }) : t('safety.permanent')}</small></span>
                {r.caseNumber ? <Button size="sm" variant="secondary" onClick={() => setAppealFor(r.caseNumber!)}>{t('safety.appeal')}</Button> : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid-2">
        <Card>
          <h2>{t('safety.myReports')}</h2>
          {reports.length ? (
            <ul className="history-list">
              {reports.map((r) => (
                <li key={r.id}>
                  <span><b>{r.number}</b> · {t(`safety.categories.${r.category}`)}<small className="muted"> · {f.shortDate(r.createdAt)}</small></span>
                  <Badge tone={r.status === 'closed' ? 'success' : r.status === 'in_review' ? 'info' : 'warning'}>{t(`safety.status.${r.status}`)}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="flag" title={t('safety.noReports')}>{t('safety.howToReport')}</Empty>
          )}
        </Card>
        <Card>
          <h2>{t('safety.blocked')}</h2>
          {blocks.length ? (
            <ul className="history-list">
              {blocks.map((b) => (
                <li key={b.userId}>
                  <span><b>{b.name}</b><small className="muted"> · {f.shortDate(b.createdAt)}</small></span>
                  <Button size="sm" variant="ghost" onClick={async () => setBlocks(await api.safety.unblock(b.userId))}>{t('safety.unblock')}</Button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="block" title={t('safety.noBlocks')}>{t('safety.blockHint')}</Empty>
          )}
        </Card>
      </div>

      {appeals.length ? (
        <Card>
          <h2>{t('safety.appeals')}</h2>
          <ul className="history-list">
            {appeals.map((a) => (
              <li key={a.id}>
                <span><b>{a.caseNumber}</b><small className="muted"> · {t('safety.appealDue', { date: f.date(a.dueAt) })}</small></span>
                <Badge tone={a.status === 'pending' ? 'warning' : a.status === 'upheld' ? 'success' : 'neutral'}>{t(`safety.appealStatus.${a.status}`)}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card>
        <h2>{t('safety.rulesTitle')}</h2>
        <div className="grid-3 rules">
          {(['ai', 'human', 'privacy'] as const).map((k) => (
            <div key={k}>
              <span className="iconbox"><Icon name={{ ai: 'sparkle', human: 'people', privacy: 'lock' }[k]} /></span>
              <h3>{t(`safety.rules.${k}.title`)}</h3>
              <p className="muted">{t(`safety.rules.${k}.text`)}</p>
            </div>
          ))}
        </div>
        <Banner tone="warning" title={t('safety.emergencyTitle')}>{t('safety.emergencyText')}</Banner>
      </Card>

      <Modal open={!!appealFor} onClose={() => setAppealFor(null)} title={t('safety.appealTitle', { number: appealFor ?? '' })} footer={<><Button variant="ghost" onClick={() => setAppealFor(null)}>{t('common.cancel')}</Button><Button onClick={sendAppeal} disabled={!appealText.trim()}>{t('safety.sendAppeal')}</Button></>}>
        <p className="muted">{t('safety.appealLead')}</p>
        <Field label={t('safety.appealText')}><textarea rows={4} value={appealText} onChange={(e) => setAppealText(e.target.value)} maxLength={1000} /></Field>
      </Modal>
    </div>
  )
}
