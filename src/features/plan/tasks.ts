import type { User } from '@/api/types'
import { LESSONS } from '@/data/lessons'
import { dayKey } from '@/lib/core'
import { isDue } from '@/lib/srs'
import type { ActivityType, ProgressData } from '@/store/progress'

export interface PlanTask {
  id: string
  type: ActivityType
  minutes: number
  route: string
  icon: string
  done: boolean
  /** i18n key under plan.tasks */
  key: 'lesson' | 'vocab' | 'tutor' | 'pronunciation' | 'bank' | 'live' | 'writing' | 'placement' | 'mock'
  detail?: string
}

export function nextLessonIndex(user: User, data: ProgressData): number {
  const list = LESSONS[user.track]
  const i = list.findIndex((_, idx) => !data.lessonsDone[`${user.track}-${idx}`])
  return i === -1 ? 0 : i
}

/** Builds today's plan from the learner's goal, daily minutes and progress (AI-02, simplified). */
export function todayTasks(user: User, data: ProgressData): PlanTask[] {
  const today = dayKey()
  const doneToday = new Set(data.activities.filter((a) => dayKey(new Date(a.at)) === today).map((a) => a.type))
  const tasks: PlanTask[] = []
  const add = (t: Omit<PlanTask, 'done' | 'id'>) => tasks.push({ ...t, id: t.key, done: doneToday.has(t.type) })

  if (!data.placement) add({ key: 'placement', type: 'placement', minutes: 10, route: '/placement', icon: 'target' })
  const lesson = nextLessonIndex(user, data)
  add({ key: 'lesson', type: 'lesson', minutes: 5, route: `/lessons/${user.track}/${lesson}`, icon: 'book', detail: String(lesson + 1) })
  const due = data.vocab.filter((v) => isDue(v)).length
  if (due) add({ key: 'vocab', type: 'vocab', minutes: 3, route: '/vocabulary', icon: 'cards', detail: String(due) })
  add({ key: 'tutor', type: 'tutor', minutes: user.dailyMinutes >= 20 ? 10 : 5, route: '/tutor', icon: 'sparkle' })
  if (user.dailyMinutes >= 20) add({ key: 'pronunciation', type: 'pronunciation', minutes: 3, route: '/pronunciation', icon: 'wave' })
  if (user.dailyMinutes >= 20) add({ key: 'bank', type: 'bank', minutes: 5, route: `/bank/${user.track}`, icon: 'layers' })
  if (user.dailyMinutes >= 30 && user.ageBand === 'adult' && ['T1', 'T2', 'T3'].includes(user.trustLevel)) {
    add({ key: 'live', type: 'live', minutes: 10, route: '/live', icon: 'people' })
  } else if (user.dailyMinutes >= 30) {
    add({ key: 'writing', type: 'writing', minutes: 10, route: '/writing', icon: 'pencil' })
  }
  if (user.examDate) {
    const days = (new Date(user.examDate).getTime() - Date.now()) / 86_400_000
    if (days >= 0 && days <= 30 && new Date().getDay() === 6) add({ key: 'mock', type: 'mock', minutes: 30, route: `/exams/${user.track}`, icon: 'exam' })
  }
  return tasks
}
