import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, NavLink, type LinkProps } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { AiReview, EstimateRange } from '@/api/types'
import { cx } from '@/lib/core'
import { Icon } from './Icon'
import { reportAiError } from '@/lib/aiReport'

export { Icon }

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
type Size = 'sm' | 'md' | 'lg'

export function Button({
  variant = 'primary', size = 'md', icon, loading, children, className, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; icon?: string; loading?: boolean }) {
  return (
    <button type="button" className={cx('btn', `btn-${variant}`, `btn-${size}`, loading && 'is-loading', className)} disabled={rest.disabled || loading} {...rest}>
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  )
}

export function ButtonLink({ variant = 'primary', size = 'md', icon, children, className, ...rest }: LinkProps & { variant?: Variant; size?: Size; icon?: string }) {
  return (
    <Link className={cx('btn', `btn-${variant}`, `btn-${size}`, className)} {...rest}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </Link>
  )
}

export function Card({ children, className, as: Tag = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'article' | 'div' | 'aside' } & Record<string, unknown>) {
  return (
    <Tag className={cx('card', className)} {...rest}>
      {children}
    </Tag>
  )
}

export function Badge({ tone = 'neutral', children, icon }: { tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'; children: ReactNode; icon?: string }) {
  return (
    <span className={cx('badge', `badge-${tone}`)}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </span>
  )
}

export function PageHeader({ eyebrow, title, lead, actions }: { eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {lead ? <p className="lead">{lead}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}

export function Progress({ value, max = 100, label, tone = 'brand' }: { value: number; max?: number; label?: string; tone?: 'brand' | 'success' | 'warning' }) {
  const pct = max ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div className={cx('progress', `progress-${tone}`)} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Ring({ value, max = 100, size = 96, children, label }: { value: number; max?: number; size?: number; children?: ReactNode; label?: string }) {
  const r = 42
  const c = 2 * Math.PI * r
  const pct = max ? Math.min(1, value / max) : 0
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="ring-track" />
        <circle cx="50" cy="50" r={r} className="ring-value" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  )
}

export function Stat({ label, value, hint, icon }: { label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: string }) {
  return (
    <div className="stat">
      {icon ? <span className="stat-icon"><Icon name={icon} /></span> : null}
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {hint ? <p className="stat-hint">{hint}</p> : null}
      </div>
    </div>
  )
}

export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('field', !!error && 'has-error', className)}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error" role="alert">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange(v: boolean): void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId()
  return (
    <div className={cx('switch-row', disabled && 'is-disabled')}>
      <div>
        <label htmlFor={id} className="switch-label">{label}</label>
        {description ? <p className="switch-desc">{description}</p> : null}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} className="switch" disabled={disabled} onClick={() => onChange(!checked)}>
        <span />
      </button>
    </div>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: NoInfer<T>; label: ReactNode }[]; onChange(v: NoInfer<T>): void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className={cx(o.value === value && 'is-active')} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tabs({ items }: { items: { to: string; label: ReactNode; end?: boolean }[] }) {
  return (
    <nav className="tabs">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cx('tab', isActive && 'is-active')}>
          {i.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function Banner({ tone = 'info', title, children, icon, action }: { tone?: 'info' | 'warning' | 'danger' | 'success' | 'brand'; title?: ReactNode; children?: ReactNode; icon?: string; action?: ReactNode }) {
  const fallback = { info: 'info', warning: 'alert', danger: 'alert', success: 'check', brand: 'sparkle' }[tone]
  return (
    <div className={cx('banner', `banner-${tone}`)} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={icon ?? fallback} />
      <div className="banner-body">
        {title ? <strong>{title}</strong> : null}
        {children ? <div>{children}</div> : null}
      </div>
      {action ? <div className="banner-action">{action}</div> : null}
    </div>
  )
}

export function Empty({ icon = 'sparkle', title, children, action }: { icon?: string; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} /></span>
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose(): void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useTranslation()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog ref={ref} className={cx('modal', `modal-${size}`)} onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header className="modal-header">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
          <Icon name="x" />
        </button>
      </header>
      <div className="modal-body">{children}</div>
      {footer ? <footer className="modal-footer">{footer}</footer> : null}
    </dialog>
  )
}

/** Visible "AI" label on every AI output (AI-G7, AC-36). */
export function AiBadge({ demo }: { demo?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className="ai-badge" title={t('ai.badgeHint')}>
      <Icon name="sparkle" />
      AI{demo ? ` · ${t('ai.demo')}` : ''}
    </span>
  )
}

/** Estimated score: always a range + confidence + "not official" (BR-08, AC-08). */
export function EstimateView({ estimate, compact }: { estimate: EstimateRange; compact?: boolean }) {
  const { t } = useTranslation()
  const scale = estimate.scale === 'ielts' ? 'IELTS' : 'CEFR'
  return (
    <div className={cx('estimate', compact && 'is-compact')}>
      <div className="estimate-main">
        <span className="estimate-scale">{scale}</span>
        <span className="estimate-value">
          {estimate.low === estimate.high ? estimate.low : `${estimate.low}–${estimate.high}`}
        </span>
      </div>
      <div className="estimate-meta">
        <Badge tone="warning">{t('ai.estimateBadge')}</Badge>
        <span>{t('ai.confidence')}: {t(`ai.confidenceLevel.${estimate.confidence}`)}</span>
      </div>
      {!compact ? <p className="estimate-note">{t('ai.notOfficial')}</p> : null}
    </div>
  )
}

export function AiReviewView({ review, onReportError }: { review: AiReview; onReportError?: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="ai-review">
      <div className="ai-review-head">
        <AiBadge demo={review.source === 'demo'} />
        {review.refused ? <Badge tone="warning">{t('ai.refused')}</Badge> : null}
      </div>
      {review.estimate ? <EstimateView estimate={review.estimate} /> : null}
      {review.criteria.length ? (
        <ul className="criteria">
          {review.criteria.map((c) => (
            <li key={c.criterion}>
              <div className="criteria-head">
                <b>{t(`ai.criteria.${c.criterion}` as never)}</b>
                <span>{c.low === c.high ? c.low : `${c.low}–${c.high}`}</span>
              </div>
              <Progress value={(c.low + c.high) / 2} max={9} label={String(c.criterion)} />
              <small>{c.note}</small>
            </li>
          ))}
        </ul>
      ) : null}
      <p>{review.feedback}</p>
      {review.transcripts?.length ? (
        <div className="ai-transcript">
          <small>{t('ai.transcript')}</small>
          {review.transcripts.map((tx, i) => <p key={i} lang="en">“{tx}”</p>)}
        </div>
      ) : null}
      <p className="ai-next"><Icon name="target" /> {review.nextStep}</p>
      {review.source === 'demo' ? <p className="muted small">{t('ai.demoNote')}</p> : null}
      <button type="button" className="link-btn small" onClick={onReportError ?? (() => reportAiError({ kind: 'review', source: review.source, modelVersion: review.estimate?.modelVersion, content: `${review.feedback}\n${review.nextStep}` }, t('ai.reportThanks')))}>
        <Icon name="flag" /> {t('ai.reportError')}
      </button>
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>
}
