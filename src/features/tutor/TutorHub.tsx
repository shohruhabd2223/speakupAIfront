import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Entitlements, Lang } from '@/api/types'
import { AiBadge, Badge, Banner, Card, Icon, PageHeader, Progress } from '@/components/ui'
import { SCENARIOS } from '@/data/practice'
import { canRecognise } from '@/lib/media'
import { useRequiredUser } from '@/store/session'
import { useServerConfig } from '@/store/config'

export default function TutorHub() {
  const config = useServerConfig((st) => st.config)
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const user = useRequiredUser()
  const [ent, setEnt] = useState<Entitlements | null>(null)
  useEffect(() => {
    api.billing.entitlements().then(setEnt).catch(() => {})
  }, [])
  const limit = ent?.limits.aiMinutesPerDay
  return (
    <div>
      <PageHeader eyebrow={<><AiBadge /> {t('tutor.eyebrow')}</>} title={t('tutor.title')} lead={t('tutor.lead')} />
      <div className="grid-2 tutor-info">
        <Card>
          <h3>{t('tutor.howTitle')}</h3>
          <ul className="check-list">
            <li><Icon name="mic" /> {canRecognise() ? t('tutor.voiceOk') : t('tutor.voiceNo')}</li>
            <li><Icon name="check" /> {t('tutor.how2')}</li>
            <li><Icon name="shield" /> {user.ageBand === 'teen' ? t('tutor.teenFilter') : t('tutor.how3')}</li>
          </ul>
        </Card>
        <Card>
          <h3>{t('tutor.todayLimit')}</h3>
          {ent ? (
            limit ? (
              <>
                <p className="stat-value">{t('tutor.minutesUsed', { used: Math.round(ent.usage.aiMinutesToday), limit })}</p>
                <Progress value={ent.usage.aiMinutesToday} max={limit} label={t('tutor.todayLimit')} tone={ent.usage.aiMinutesToday >= limit ? 'warning' : 'brand'} />
                <p className="muted small">{t('tutor.freeNote')} <Link to="/premium" className="link">{t('tutor.premiumLink')}</Link></p>
              </>
            ) : (
              <p className="stat-value">{t('tutor.unlimited')}</p>
            )
          ) : null}
        </Card>
      </div>
      {api.mode === 'mock' ? <Banner tone="brand" title={t('common.demoMode')}>{t('tutor.demo')}</Banner> : config && !config.aiModel ? <Banner tone="info">{t('tutor.rulesMode')}</Banner> : null}
      <h2 className="section-title">{t('tutor.scenarios')}</h2>
      <div className="feature-grid">
        {SCENARIOS.map((s) => (
          <Link key={s.id} to={`/tutor/${s.id}`} className="feature-card">
            <span className="iconbox"><Icon name={s.icon} /></span>
            <Badge tone="neutral">{s.level}</Badge>
            <h3>{s.title[lang]}</h3>
            <p>{s.role[lang]}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
