import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Lang, Track } from '@/api/types'
import { Badge, Card, Icon, PageHeader, Progress, Segmented } from '@/components/ui'
import { LESSONS } from '@/data/lessons'
import { cx } from '@/lib/core'
import { useProgress } from '@/store/progress'
import { useState } from 'react'
import { useRequiredUser } from '@/store/session'

export default function Lessons() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const user = useRequiredUser()
  const [track, setTrack] = useState<Track>(user.track)
  const done = useProgress((d) => d.lessonsDone)
  const list = LESSONS[track]
  const count = list.filter((_, i) => done[`${track}-${i}`]).length
  const next = list.findIndex((_, i) => !done[`${track}-${i}`])

  return (
    <div>
      <PageHeader
        eyebrow={t('lessons.eyebrow')}
        title={t('lessons.title')}
        lead={t(`lessons.lead.${track}`)}
        actions={<Segmented label={t('plan.track')} value={track} onChange={setTrack} options={[{ value: 'IELTS', label: 'IELTS' }, { value: 'CEFR', label: 'CEFR' }]} />}
      />
      <Card className="course-progress">
        <div className="row-between">
          <b>{t('lessons.progress', { done: count, total: list.length })}</b>
          <span className="muted">{Math.round((count / list.length) * 100)}%</span>
        </div>
        <Progress value={count} max={list.length} label={t('lessons.title')} tone="success" />
      </Card>
      <ol className="lesson-path">
        {list.map((lesson, i) => {
          const isDone = !!done[`${track}-${i}`]
          return (
            <li key={i}>
              <Link to={`/lessons/${track}/${i}`} className={cx('lesson-card', isDone && 'is-done', i === next && 'is-next')}>
                <span className="lesson-num">{isDone ? <Icon name="check" /> : i + 1}</span>
                <span className="lesson-body">
                  <Badge tone={isDone ? 'success' : 'neutral'}>{lesson.label[lang]}</Badge>
                  <b>{lesson.title[lang]}</b>
                  <small>{lesson.explanation[lang]}</small>
                </span>
                {i === next ? <span className="lesson-next">{t('lessons.next')}</span> : <Icon name="next" />}
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
