import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { AiErrorReport } from '@/api/contract'
import type { EvalRun } from '@/api/types'
import { Badge, Banner, Card, Empty, PageHeader } from '@/components/ui'
import { useFormat } from '@/i18n/format'

/** Release gate thresholds from NFR-06, NFR-07, AC-09, AC-34. */
export const GATES = { mae: 0.5, accentGap: 0.25, m3Recall: 0.99, latencyP95: 1.5 }

export default function Quality() {
  const { t } = useTranslation()
  const f = useFormat()
  const [runs, setRuns] = useState<EvalRun[]>([])
  const [reports, setReports] = useState<AiErrorReport[]>([])
  useEffect(() => {
    api.admin.evalRuns().then(setRuns).catch(() => {})
    api.admin.aiReports().then(setReports).catch(() => {})
  }, [])
  const ok = (key: keyof typeof GATES, v: number) => (key === 'm3Recall' ? v >= GATES[key] : v <= GATES[key])
  return (
    <div>
      <PageHeader eyebrow={t('staff.eyebrow')} title={t('staff.qualityTitle')} lead={t('staff.qualityLead')} />
      <Banner tone="info">{t('staff.gates', { mae: GATES.mae, gap: GATES.accentGap, recall: GATES.m3Recall * 100, latency: GATES.latencyP95 })}</Banner>
      <div className="table-wrap">
        <table className="data-table stack">
          <thead>
            <tr><th>{t('staff.model')}</th><th>{t('staff.set')}</th><th>MAE</th><th>{t('staff.accentGap')}</th><th>M3 recall</th><th>p95</th><th>{t('staff.gate')}</th></tr>
          </thead>
          <tbody>
            {runs.map((r) => {
              const isModeration = r.model.startsWith('moderation')
              const checks: [keyof typeof GATES, number][] = isModeration ? [['m3Recall', r.metrics.m3Recall]] : [['mae', r.metrics.mae], ['accentGap', r.metrics.accentGap], ['latencyP95', r.metrics.latencyP95]]
              const passed = checks.every(([k, v]) => ok(k, v))
              return (
                <tr key={r.id}>
                  <td data-label={t('staff.model')}><b>{r.model}</b><br /><small className="muted">{f.dateTime(r.createdAt)}</small></td>
                  <td data-label={t('staff.set')}>{r.set}</td>
                  <td data-label="MAE" className={!isModeration && !ok('mae', r.metrics.mae) ? 'bad' : ''}>{isModeration ? '—' : r.metrics.mae.toFixed(2)}</td>
                  <td data-label={t('staff.accentGap')} className={!isModeration && !ok('accentGap', r.metrics.accentGap) ? 'bad' : ''}>{isModeration ? '—' : r.metrics.accentGap.toFixed(2)}</td>
                  <td data-label="M3 recall" className={!ok('m3Recall', r.metrics.m3Recall) ? 'bad' : ''}>{(r.metrics.m3Recall * 100).toFixed(1)}%</td>
                  <td data-label="p95">{r.metrics.latencyP95.toFixed(1)} s</td>
                  <td data-label={t('staff.gate')}>{passed ? <Badge tone="success" icon="check">{t('staff.passed')}</Badge> : <Badge tone="danger" icon="lock">{t('staff.blocked')}</Badge>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">{t('staff.releaseNote')}</p>
      <Card className="section-gap">
        <h2>{t('staff.aiReportsTitle')}</h2>
        {reports.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td><Badge tone={r.source === 'model' ? 'info' : 'neutral'}>{t(`staff.aiKinds.${r.kind}`)}</Badge><br /><small className="muted">{f.dateTime(r.createdAt)}</small></td>
                    <td className="small">{r.content.slice(0, 220)}{r.content.length > 220 ? '…' : ''}</td>
                    <td className="muted small">{r.modelVersion || r.source || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon="check" title={t('staff.aiReportsEmpty')} />
        )}
      </Card>
    </div>
  )
}
