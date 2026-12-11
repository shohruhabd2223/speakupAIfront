import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Decision, ModerationCase } from '@/api/types'
import { Badge, Banner, Button, Card, Field, Icon, Spinner } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import { cx } from '@/lib/core'
import { levelTone, SlaTimer } from './Moderation'

const DECISIONS: Decision[] = ['dismiss', 'warn', 'restrict_24h', 'restrict_7d', 'ban', 'age_recheck']

export default function CaseView() {
  const { t } = useTranslation()
  const f = useFormat()
  const { id } = useParams()
  const [c, setCase] = useState<ModerationCase | null>(null)
  const [decision, setDecision] = useState<Decision>('warn')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (id) api.moderation.get(id).then(setCase).catch(() => {})
  }, [id])

  if (!c) return <Spinner />

  async function viewEvidence() {
    setCase(await api.moderation.viewEvidence(c!.id))
  }

  async function decide() {
    setBusy(true)
    try {
      setCase(await api.moderation.decide(c!.id, decision, note.trim()))
      toast(t('staff.decided'), 'success')
    } finally {
      setBusy(false)
    }
  }

  const needsNote = decision === 'ban' || decision === 'restrict_7d'

  return (
    <div className="narrow wide">
      <Link to="/staff/moderation" className="back-link"><Icon name="back" /> {t('staff.moderationTitle')}</Link>
      <div className="row-between">
        <h1>{c.number}</h1>
        <div className="chips">
          <Badge tone={levelTone(c.level)}>{c.level}</Badge>
          {c.status !== 'closed' ? <SlaTimer due={c.slaDueAt} /> : <Badge tone="success">{t(`staff.decisions.${c.decision ?? 'dismiss'}`)}</Badge>}
        </div>
      </div>
      <div className="grid-2">
        <Card>
          <h2>{t('staff.details')}</h2>
          <ul className="kv">
            <li><span>{t('staff.category')}</span><b>{t(`safety.categories.${c.category}`)}</b></li>
            <li><span>{t('staff.reported')}</span><b>{c.reportedName}</b></li>
            <li><span>{t('staff.reporter')}</span><b>{c.source === 'ai' ? 'AI' : c.reporterName}</b></li>
            <li><span>{t('staff.created')}</span><b>{f.dateTime(c.createdAt)}</b></li>
            {c.decidedAt ? <li><span>{t('staff.decidedAt')}</span><b>{f.dateTime(c.decidedAt)}</b></li> : null}
          </ul>
          {c.comment ? <blockquote>{c.comment}</blockquote> : null}
          {c.aiSignal ? <Banner tone="info" title={t('staff.aiSignal')}><code>{c.aiSignal}</code></Banner> : null}
        </Card>
        <Card>
          <h2>{t('staff.evidence')}</h2>
          {c.hasEvidence ? (
            c.auditViewed ? (
              <div className="evidence-box">
                <Icon name="lock" />
                <p>{t('staff.evidenceOpened')}</p>
                <p className="muted small">{t('staff.evidenceExpires', { date: c.evidenceExpiresAt ? f.date(c.evidenceExpiresAt) : '—' })}</p>
              </div>
            ) : (
              <>
                <p className="muted">{t('staff.evidenceHint')}</p>
                <Button variant="secondary" icon="eye" onClick={viewEvidence}>{t('staff.viewEvidence')}</Button>
              </>
            )
          ) : (
            <p className="muted">{t('staff.noEvidence')}</p>
          )}
        </Card>
      </div>
      {c.status !== 'closed' ? (
        <Card>
          <h2>{t('staff.decision')}</h2>
          <div className="radio-list two-col">
            {DECISIONS.map((d) => (
              <label key={d} className={cx('radio-card', decision === d && 'is-active')}>
                <input type="radio" name="decision" checked={decision === d} onChange={() => setDecision(d)} />
                <span><b>{t(`staff.decisions.${d}`)}</b><small className="muted">{t(`staff.decisionHints.${d}`)}</small></span>
              </label>
            ))}
          </div>
          <Field label={t('staff.note')} hint={needsNote ? t('staff.noteRequired') : undefined}>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {c.level === 'M3' && (c.category === 'minor' || c.category === 'threat') ? <Banner tone="danger">{t('staff.lawNote')}</Banner> : null}
          <Button onClick={decide} loading={busy} disabled={needsNote && !note.trim()}>{t('staff.confirmDecision')}</Button>
        </Card>
      ) : null}
    </div>
  )
}
