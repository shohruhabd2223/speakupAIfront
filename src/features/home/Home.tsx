import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import { Badge, Banner, ButtonLink, Card, EstimateView, Icon, Ring } from '@/components/ui'
import { LESSONS } from '@/data/lessons'
import { useFormat } from '@/i18n/format'
import { addDays, cx, dayKey, mondayOf } from '@/lib/core'
import { streak, useProgressStore } from '@/store/progress'
import { useRequiredUser } from '@/store/session'
import { emptyProgress } from '@/store/progress'
import { nextLessonIndex, todayTasks } from '../plan/tasks'
import type { Lang } from '@/api/types'
import { asset } from '@/lib/asset'

const WEEKLY_TARGET_MIN = 60

export default function Home() {
  const { t, i18n } = useTranslation()
  const f = useFormat()
  const user = useRequiredUser()
  const data = useProgressStore((s) => s.data[user.id]) ?? emptyProgress()
  const tasks = todayTasks(user, data)
  const done = tasks.filter((x) => x.done).length
  const nextTask = tasks.find((x) => !x.done)
  const monday = mondayOf()
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const weekSeconds = week.reduce((s, d) => s + (data.speaking[dayKey(d)] ?? 0), 0)
  const weekMinutes = Math.round(weekSeconds / 60)
  const lessonIndex = nextLessonIndex(user, data)
  const lesson = LESSONS[user.track][lessonIndex]
  const lang = i18n.language as Lang
  const canLive = user.ageBand === 'adult'
  const verified = ['T1', 'T2', 'T3'].includes(user.trustLevel)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'

  return (
    <div className="home">
      {api.mode === 'mock' ? <Banner tone="brand" title={t('common.demoMode')}>{t('common.demoModeHint')}</Banner> : null}

      <section className="hero">
        <img className="hero-art" src={asset('images/studio.webp')} alt="" width={768} height={512} />
        <div className="hero-copy">
          <p className="eyebrow">{f.weekday(new Date())}, {f.date(new Date())}</p>
          <h1>{t(`home.greeting.${greeting}`, { name: user.name })}</h1>
          <p className="lead">{nextTask ? t('home.nextUp', { task: t(`plan.tasks.${nextTask.key}.title`) }) : t('home.allDone')}</p>
          <div className="actions">
            {nextTask ? <ButtonLink to={nextTask.route} size="lg" icon="play">{t('home.continue')}</ButtonLink> : <ButtonLink to="/tutor" size="lg" icon="sparkle">{t('home.extraPractice')}</ButtonLink>}
            <ButtonLink to="/plan" size="lg" variant="secondary">{t('home.openPlan')}</ButtonLink>
          </div>
        </div>
        <div className="hero-ring">
          <Ring value={done} max={tasks.length} size={112} label={t('home.planProgress', { done, total: tasks.length })}>
            <b>{done}/{tasks.length}</b>
            <small>{t('home.today')}</small>
          </Ring>
        </div>
      </section>

      <section className="stats-row">
        <Card className="stat-card">
          <span className="stat-icon fire"><Icon name="fire" /></span>
          <div><p className="stat-label">{t('home.streak')}</p><p className="stat-value">{streak(data.days)}</p></div>
        </Card>
        <Card className="stat-card">
          <span className="stat-icon"><Icon name="mic" /></span>
          <div>
            <p className="stat-label">{t('home.speakingWeek')}</p>
            <p className="stat-value">{t('common.minutesValue', { count: weekMinutes })} <small>/ {WEEKLY_TARGET_MIN}</small></p>
            <div className="mini-bar"><span style={{ width: `${Math.min(100, (weekMinutes / WEEKLY_TARGET_MIN) * 100)}%` }} /></div>
          </div>
        </Card>
        <Card className="stat-card">
          <span className="stat-icon star"><Icon name="star" /></span>
          <div><p className="stat-label">{t('home.xp')}</p><p className="stat-value">{f.number(data.xp)}</p></div>
        </Card>
        <Card className="stat-card">
          <span className="stat-icon"><Icon name="target" /></span>
          <div><p className="stat-label">{t('home.level')}</p><p className="stat-value">{user.cefr ?? '—'}</p></div>
        </Card>
      </section>

      <div className="home-grid">
        <Card className="today-card">
          <div className="card-head">
            <h2>{t('home.todayPlan')}</h2>
            <Link to="/plan" className="link">{t('common.seeAll')} <Icon name="next" /></Link>
          </div>
          <ul className="task-list">
            {tasks.slice(0, 5).map((task) => (
              <li key={task.id}>
                <Link to={task.route} className={cx('task', task.done && 'is-done')}>
                  <span className="task-check">{task.done ? <Icon name="check" /> : <Icon name={task.icon} />}</span>
                  <span className="task-text">
                    <b>{t(`plan.tasks.${task.key}.title`)}</b>
                    <small>{t(`plan.tasks.${task.key}.hint`, { n: task.detail ?? '' })}</small>
                  </span>
                  <span className="task-min">{t('common.minutesValue', { count: task.minutes })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="stack">
          <Card className="week-card">
            <h3>{t('home.thisWeek')}</h3>
            <div className="week">
              {week.map((d) => {
                const key = dayKey(d)
                const hit = data.days.includes(key)
                return (
                  <span key={key} className={cx('day', hit && 'hit', key === dayKey() && 'today')} title={f.date(d)}>
                    <small>{f.weekday(d, true)}</small>
                    <i>{hit ? <Icon name="check" /> : d.getDate()}</i>
                  </span>
                )
              })}
            </div>
          </Card>
          <Card className="estimate-card">
            <div className="card-head"><h3>{t('home.speakingEstimate')}</h3></div>
            {user.speakingBand ? <EstimateView estimate={user.speakingBand} compact /> : <p className="muted">{t('home.noEstimate')}</p>}
            <ButtonLink to={user.speakingBand ? '/exams' : '/placement'} variant="soft" size="sm">{user.speakingBand ? t('home.takeMock') : t('home.findLevel')}</ButtonLink>
          </Card>
        </div>
      </div>

      <h2 className="section-title">{t('home.practiceNow')}</h2>
      <div className="feature-grid">
        <Link to={`/lessons/${user.track}/${lessonIndex}`} className="feature-card">
          <span className="iconbox"><Icon name="book" /></span>
          <Badge tone="brand">{lesson.label[lang]}</Badge>
          <h3>{lesson.title[lang]}</h3>
          <p>{t('home.lessonHint')}</p>
        </Link>
        <Link to="/tutor" className="feature-card accent">
          <span className="iconbox"><Icon name="sparkle" /></span>
          <h3>{t('home.tutorTitle')}</h3>
          <p>{t('home.tutorHint')}</p>
        </Link>
        {canLive ? (
          <Link to={verified ? '/live' : '/verify-age'} className="feature-card">
            <span className="iconbox"><Icon name="people" /></span>
            <h3>{t('home.liveTitle')}</h3>
            <p>{verified ? t('home.liveHint') : t('home.liveVerify')}</p>
          </Link>
        ) : (
          <Link to="/pronunciation" className="feature-card">
            <span className="iconbox"><Icon name="wave" /></span>
            <h3>{t('nav.items.pronunciation')}</h3>
            <p>{t('home.pronHint')}</p>
          </Link>
        )}
        <Link to={`/exams/${user.track}`} className="feature-card">
          <span className="iconbox"><Icon name="exam" /></span>
          <h3>{t('home.mockTitle')}</h3>
          <p>{t('home.mockHint')}</p>
        </Link>
      </div>
    </div>
  )
}
