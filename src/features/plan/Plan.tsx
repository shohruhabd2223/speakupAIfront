import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Cefr, Track } from '@/api/types'
import { Button, Card, Field, Icon, PageHeader, Progress, Segmented } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import { cx } from '@/lib/core'
import { emptyProgress, useProgressStore } from '@/store/progress'
import { useRequiredUser, useSession } from '@/store/session'
import { todayTasks } from './tasks'

export default function Plan() {
  const { t } = useTranslation()
  const f = useFormat()
  const user = useRequiredUser()
  const setUser = useSession((s) => s.setUser)
  const data = useProgressStore((s) => s.data[user.id]) ?? emptyProgress()
  const tasks = todayTasks(user, data)
  const done = tasks.filter((x) => x.done)
  const total = tasks.reduce((s, x) => s + x.minutes, 0)
  const [editing, setEditing] = useState(false)
  const [track, setTrack] = useState<Track>(user.track)
  const [minutes, setMinutes] = useState(user.dailyMinutes)
  const [band, setBand] = useState(user.targetBand ?? 7)
  const [level, setLevel] = useState<Cefr>(user.targetLevel ?? 'B2')
  const [date, setDate] = useState(user.examDate ?? '')
  const [busy, setBusy] = useState(false)
  const daysLeft = user.examDate ? Math.ceil((new Date(user.examDate).getTime() - Date.now()) / 86_400_000) : null

  async function save() {
    setBusy(true)
    try {
      const updated = await api.profile.update({ track, dailyMinutes: minutes, targetBand: track === 'IELTS' ? band : undefined, targetLevel: track === 'CEFR' ? level : undefined, examDate: date || undefined })
      setUser(updated)
      setEditing(false)
      toast(t('plan.saved'), 'success')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={t('plan.eyebrow', { track: user.track })}
        title={t('plan.title')}
        lead={t('plan.lead', { minutes: user.dailyMinutes })}
        actions={<Button variant="secondary" icon="settings" onClick={() => setEditing((e) => !e)}>{t('plan.edit')}</Button>}
      />

      {editing ? (
        <Card className="plan-edit">
          <div className="form-grid">
            <div>
              <p className="field-label">{t('plan.track')}</p>
              <Segmented label={t('plan.track')} value={track} onChange={setTrack} options={[{ value: 'IELTS', label: 'IELTS' }, { value: 'CEFR', label: 'CEFR' }]} />
            </div>
            <div>
              <p className="field-label">{t('onboarding.plan.minutes')}</p>
              <Segmented label={t('onboarding.plan.minutes')} value={minutes} onChange={setMinutes} options={[10, 20, 30].map((m) => ({ value: m as 10 | 20 | 30, label: t('common.minutesValue', { count: m }) }))} />
            </div>
            {track === 'IELTS' ? (
              <Field label={t('onboarding.plan.targetBand')}>
                <select value={band} onChange={(e) => setBand(Number(e.target.value))}>{[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5].map((b) => <option key={b}>{b}</option>)}</select>
              </Field>
            ) : (
              <Field label={t('onboarding.plan.targetLevel')}>
                <select value={level} onChange={(e) => setLevel(e.target.value as Cefr)}>{(['A2', 'B1', 'B2', 'C1'] as Cefr[]).map((l) => <option key={l}>{l}</option>)}</select>
              </Field>
            )}
            <Field label={t('onboarding.plan.examDate')}>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <div className="actions end">
            <Button variant="ghost" onClick={() => setEditing(false)}>{t('common.cancel')}</Button>
            <Button onClick={save} loading={busy}>{t('common.save')}</Button>
          </div>
        </Card>
      ) : null}

      <div className="grid-3 plan-summary">
        <Card className="stat-card">
          <span className="stat-icon"><Icon name="target" /></span>
          <div>
            <p className="stat-label">{t('plan.goal')}</p>
            <p className="stat-value">{user.track === 'IELTS' ? `${t('plan.band')} ${user.targetBand ?? '—'}` : user.targetLevel ?? '—'}</p>
          </div>
        </Card>
        <Card className="stat-card">
          <span className="stat-icon"><Icon name="clock" /></span>
          <div>
            <p className="stat-label">{t('plan.todayTime')}</p>
            <p className="stat-value">{t('common.minutesValue', { count: total })}</p>
          </div>
        </Card>
        <Card className="stat-card">
          <span className="stat-icon"><Icon name="plan" /></span>
          <div>
            <p className="stat-label">{t('plan.exam')}</p>
            <p className="stat-value">{daysLeft != null && daysLeft >= 0 ? t('plan.daysLeft', { count: daysLeft }) : t('plan.noDate')}</p>
            {user.examDate ? <p className="stat-hint">{f.date(user.examDate)}</p> : null}
          </div>
        </Card>
      </div>

      <Card>
        <div className="card-head">
          <h2>{t('plan.today')}</h2>
          <span className="muted">{t('plan.doneCount', { done: done.length, total: tasks.length })}</span>
        </div>
        <Progress value={done.length} max={tasks.length} label={t('plan.today')} tone="success" />
        <ul className="task-list big">
          {tasks.map((task) => (
            <li key={task.id}>
              <Link to={task.route} className={cx('task', task.done && 'is-done')}>
                <span className="task-check">{task.done ? <Icon name="check" /> : <Icon name={task.icon} />}</span>
                <span className="task-text">
                  <b>{t(`plan.tasks.${task.key}.title`)}</b>
                  <small>{t(`plan.tasks.${task.key}.hint`, { n: task.detail ?? '' })}</small>
                </span>
                <span className="task-min">{t('common.minutesValue', { count: task.minutes })}</span>
                <Icon name="next" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="muted small">{t('plan.adaptive')}</p>
      </Card>
    </div>
  )
}
