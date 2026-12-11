import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { ContentItem } from '@/api/types'
import { Badge, Banner, Button, Card, PageHeader } from '@/components/ui'

/** AC-35: content that claims to contain real exam questions can never be published (BR-09). */
const LEAK = /\breal ielts questions?\b|\bactual exam questions?\b|\bleaked\b/i

export default function ContentReview() {
  const { t } = useTranslation()
  const [items, setItems] = useState<ContentItem[]>([])
  useEffect(() => {
    api.admin.content().then(setItems).catch(() => {})
  }, [])
  const review = async (id: string, status: 'approved' | 'rejected') => setItems(await api.admin.reviewContent(id, status))
  return (
    <div>
      <PageHeader eyebrow={t('staff.eyebrow')} title={t('staff.contentTitle')} lead={t('staff.contentLead')} />
      <div className="stack">
        {items.map((c) => {
          const leak = LEAK.test(c.body) || LEAK.test(c.title)
          return (
            <Card key={c.id} className="content-item">
              <div className="row-between">
                <div className="chips">
                  <Badge tone="neutral">{c.track} · {c.cefr}</Badge>
                  <Badge tone={c.origin === 'ai' ? 'info' : 'neutral'} icon={c.origin === 'ai' ? 'sparkle' : undefined}>{t(`staff.origin.${c.origin}`)}</Badge>
                  <Badge tone={c.status === 'approved' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'}>{t(`staff.contentStatus.${c.status}`)}</Badge>
                </div>
                <span className="muted small">v{c.version}{c.approvedBy ? ` · ${c.approvedBy}` : ''}</span>
              </div>
              <h3 lang="en">{c.title}</h3>
              <p lang="en" className="muted">{c.body}</p>
              {leak ? <Banner tone="danger">{t('staff.leakBlocked')}</Banner> : null}
              {c.status === 'draft' ? (
                <div className="actions">
                  <Button size="sm" icon="check" disabled={leak} onClick={() => review(c.id, 'approved')}>{t('staff.approve')}</Button>
                  <Button size="sm" variant="secondary" icon="x" onClick={() => review(c.id, 'rejected')}>{t('staff.reject')}</Button>
                </div>
              ) : null}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
