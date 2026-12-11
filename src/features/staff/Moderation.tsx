import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { ModerationCase, ModLevel } from '@/api/types'
import { Badge, Card, Empty, Icon, PageHeader, Segmented, Stat } from '@/components/ui'
import { useFormat } from '@/i18n/format'
import { cx, formatClock } from '@/lib/core'

export function SlaTimer({ due }: { due: string }) {
  const { t } = useTranslation()
  const [nowTs, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const left = Math.round((new Date(due).getTime() - nowTs) / 1000)
  if (left <= 0) return <Badge tone="danger" icon="alert">{t('staff.slaBreached')}</Badge>
  return <Badge tone={left < 300 ? 'danger' : left < 1800 ? 'warning' : 'neutral'} icon="clock">{left > 3600 ? t('staff.hoursLeft', { h: Math.floor(left / 3600) }) : formatClock(left)}</Badge>
}

export const levelTone = (l: ModLevel) => (l === 'M3' ? 'danger' : l === 'M2' ? 'warning' : 'neutral') as 'danger' | 'warning' | 'neutral'

export default function Moderation() {
  const { t } = useTranslation()
  const f = useFormat()
  const [cases, setCases] = useState<ModerationCase[]>([])
  const [filter, setFilter] = useState<'open' | 'closed'>('open')
  useEffect(() => {
    api.moderation.queue().then(setCases).catch(() => {})
  }, [])
  const open = cases.filter((c) => c.status !== 'closed')
  const list = filter === 'open' ? open : cases.filter((c) => c.status === 'closed')
  return (
    <div>
      <PageHeader eyebrow={t('staff.eyebrow')} title={t('staff.moderationTitle')} lead={t('staff.moderationLead')} />
      <div className="grid-4">
        {(['M3', 'M2', 'M1'] as const).map((l) => (
          <Card key={l}><Stat icon="flag" label={t(`staff.levels.${l}`)} value={open.filter((c) => c.level === l).length} /></Card>
        ))}
        <Card><Stat icon="check" label={t('staff.closed')} value={cases.filter((c) => c.status === 'closed').length} /></Card>
      </div>
      <Segmented label={t('staff.moderationTitle')} value={filter} onChange={setFilter} options={[{ value: 'open', label: t('staff.queue') }, { value: 'closed', label: t('staff.closed') }]} />
      {list.length ? (
        <div className="table-wrap">
          <table className="data-table stack">
            <thead>
              <tr><th>{t('staff.level')}</th><th>{t('staff.case')}</th><th>{t('staff.category')}</th><th>{t('staff.source')}</th><th>{t('staff.created')}</th><th>{t('staff.sla')}</th><th /></tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className={cx(c.level === 'M3' && 'row-urgent')}>
                  <td data-label={t('staff.level')}><Badge tone={levelTone(c.level)}>{c.level}</Badge></td>
                  <td data-label={t('staff.case')}><b>{c.number}</b><br /><small className="muted">{c.reportedName}</small></td>
                  <td data-label={t('staff.category')}>{t(`safety.categories.${c.category}`)}</td>
                  <td data-label={t('staff.source')}>{c.source === 'ai' ? <Badge tone="info" icon="sparkle">AI</Badge> : t('staff.user')}</td>
                  <td data-label={t('staff.created')}>{f.dateTime(c.createdAt)}</td>
                  <td data-label={t('staff.sla')}>{c.status === 'closed' ? <Badge tone="success">{t(`staff.decisions.${c.decision ?? 'dismiss'}`)}</Badge> : <SlaTimer due={c.slaDueAt} />}</td>
                  <td className="cell-action"><Link className="link" to={`/staff/moderation/${c.id}`}>{t('common.open')} <Icon name="next" /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty icon="check" title={t('staff.queueEmpty')} />
      )}
    </div>
  )
}
