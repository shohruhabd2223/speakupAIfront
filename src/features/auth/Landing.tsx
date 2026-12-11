import { useTranslation } from 'react-i18next'
import { ButtonLink, Icon } from '@/components/ui'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { usePrefs } from '@/store/prefs'
import { asset } from '@/lib/asset'

export default function Landing() {
  const { t } = useTranslation()
  const chosen = usePrefs((s) => s.chosen)
  const steps = ['level', 'lesson', 'ai', 'live', 'result'] as const
  const pillars = [
    { key: 'learn', icon: 'book' },
    { key: 'ai', icon: 'sparkle' },
    { key: 'live', icon: 'people' },
    { key: 'ielts', icon: 'exam' },
  ] as const
  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="landing-copy">
          <p className="eyebrow">{t('landing.eyebrow')}</p>
          <h1>{t('landing.title')}</h1>
          <p className="lead">{t('landing.lead')}</p>
          <div className={chosen ? 'landing-lang is-chosen' : 'landing-lang'}>
            <p>{t('landing.chooseLanguage')}</p>
            <LanguageSwitcher inline />
          </div>
          <div className="actions">
            <ButtonLink to="/auth" size="lg" icon="play">{t('landing.start')}</ButtonLink>
            <ButtonLink to="/auth?mode=login" size="lg" variant="secondary">{t('landing.login')}</ButtonLink>
          </div>
          <p className="muted small">{t('landing.safetyNote')}</p>
        </div>
        <div className="landing-art">
          <img src={asset('images/studio.webp')} alt={t('landing.imageAlt')} width={768} height={512} />
          <div className="landing-bubble bubble-ai">
            <span className="ai-badge"><Icon name="sparkle" />AI</span>
            <p lang="en">Nice! “I have been there twice” is correct. Let’s practise the /θ/ in “think”.</p>
          </div>
          <div className="landing-bubble bubble-band">
            <b>6.0–6.5</b>
            <small>{t('landing.bandBubble')}</small>
          </div>
        </div>
      </section>

      <section className="landing-cycle" aria-label={t('landing.cycleTitle')}>
        <h2>{t('landing.cycleTitle')}</h2>
        <ol className="cycle">
          {steps.map((s, i) => (
            <li key={s}>
              <span className="cycle-num">{i + 1}</span>
              <b>{t(`landing.steps.${s}.title`)}</b>
              <small>{t(`landing.steps.${s}.text`)}</small>
            </li>
          ))}
        </ol>
        <p className="cycle-safety"><Icon name="shield" /> {t('landing.safetyLayer')}</p>
      </section>

      <section className="landing-pillars">
        {pillars.map((p) => (
          <article key={p.key} className="card pillar">
            <span className="iconbox"><Icon name={p.icon} /></span>
            <h3>{t(`landing.pillars.${p.key}.title`)}</h3>
            <p>{t(`landing.pillars.${p.key}.text`)}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
