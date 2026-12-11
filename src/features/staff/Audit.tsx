import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { AuditEntry } from '@/api/types'
import { Empty, PageHeader } from '@/components/ui'
import { useFormat } from '@/i18n/format'

export default function Audit() {
  const { t } = useTranslation()
  const f = useFormat()
  const [rows, setRows] = useState<AuditEntry[]>([])
  useEffect(() => {
    api.moderation.audit().then(setRows).catch(() => {})
  }, [])
  return (
    <div>
      <PageHeader eyebrow={t('staff.eyebrow')} title={t('staff.auditTitle')} lead={t('staff.auditLead')} />
      {rows.length ? (
        <div className="table-wrap">
          <table className="data-table stack">
            <thead><tr><th>{t('staff.time')}</th><th>{t('staff.actor')}</th><th>{t('staff.action')}</th><th>{t('staff.target')}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}><td data-label={t('staff.time')}>{f.dateTime(r.at)}</td><td data-label={t('staff.actor')}>{r.actor}</td><td data-label={t('staff.action')}><code>{r.action}</code></td><td data-label={t('staff.target')}>{r.target}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty icon="eye" title={t('staff.auditEmpty')} />
      )}
    </div>
  )
}
