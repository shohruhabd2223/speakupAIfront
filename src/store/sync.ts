import { api, ApiError } from '@/api'
import type { ProgressDoc } from '@/api/contract'
import { emptyProgress, useProgressStore, type ProgressData } from './progress'
import { useSession } from './session'

/* ------------------------------------------------------------------ merge */

type WithId = { id: string }

function byId<T extends WithId>(a: T[], b: T[], prefer: (x: T, y: T) => T = (x) => x, cap?: number, sortKey?: (x: T) => string): T[] {
  const map = new Map<string, T>()
  for (const item of b ?? []) map.set(item.id, item)
  for (const item of a ?? []) map.set(item.id, map.has(item.id) ? prefer(item, map.get(item.id)!) : item)
  let list = [...map.values()]
  if (sortKey) list.sort((x, y) => sortKey(y).localeCompare(sortKey(x)))
  if (cap) list = list.slice(0, cap)
  return list
}

const newer = <T extends { updatedAt?: string; createdAt?: string }>(x: T, y: T) =>
  (x.updatedAt ?? x.createdAt ?? '') >= (y.updatedAt ?? y.createdAt ?? '') ? x : y

/**
 * Combines two copies of the learner's progress (this device and the server) without losing work:
 * unions of days, activities and lists, the larger counters, and the newest version of edited items.
 */
export function mergeProgress(local: ProgressData, remote: Partial<ProgressData>): ProgressData {
  const base = { ...emptyProgress(), ...remote } as ProgressData
  const out: ProgressData = { ...base, ...local }
  out.days = [...new Set([...(base.days ?? []), ...(local.days ?? [])])].sort()
  out.xp = Math.max(base.xp ?? 0, local.xp ?? 0)
  out.lessonsDone = { ...base.lessonsDone, ...local.lessonsDone }
  out.speaking = { ...base.speaking }
  for (const [day, sec] of Object.entries(local.speaking ?? {})) out.speaking[day] = Math.max(out.speaking[day] ?? 0, sec)
  out.activities = byId(local.activities, base.activities, undefined, 400, (x) => x.at)
  out.mistakes = byId(local.mistakes, base.mistakes, (x, y) => (x.retries >= y.retries ? x : y))
  out.writing = byId(local.writing, base.writing, newer)
  out.vocab = byId(local.vocab, base.vocab, (x, y) => (x.reps >= y.reps ? x : y))
  out.bankDone = { ...base.bankDone }
  for (const [track, done] of Object.entries(local.bankDone ?? {})) out.bankDone[track as 'IELTS'] = { ...base.bankDone?.[track as 'IELTS'], ...done }
  out.bankPractice = { ...base.bankPractice, ...local.bankPractice }
  out.bankMocks = { ...base.bankMocks, ...local.bankMocks }
  out.bankSlots = { ...base.bankSlots, ...local.bankSlots }
  out.official = { ...base.official, ...local.official }
  out.officialDraft = { ...base.officialDraft, ...local.officialDraft }
  out.placement = [base.placement, local.placement].filter(Boolean).sort((x, y) => y!.completedAt.localeCompare(x!.completedAt))[0]
  out.calls = byId(local.calls, base.calls, undefined, 200, (x) => x.at)
  out.pronunciation = { ...base.pronunciation }
  for (const [word, v] of Object.entries(local.pronunciation ?? {})) {
    const r = out.pronunciation[word]
    out.pronunciation[word] = r ? { best: Math.max(r.best, v.best), attempts: Math.max(r.attempts, v.attempts) } : v
  }
  out.skipHistory = [...new Set([...(base.skipHistory ?? []), ...(local.skipHistory ?? [])])].sort((a, b) => a - b).slice(-50)
  out.cooldownUntil = Math.max(base.cooldownUntil ?? 0, local.cooldownUntil ?? 0) || undefined
  return out
}

/* ------------------------------------------------------------------ sync */

const SAVE_DELAY = 1500
let running: { userId: string; stop(): void } | null = null

/**
 * Keeps the signed-in learner's progress in sync with the server (live mode only).
 * Local changes are saved after a short pause; a conflict from another device is merged and saved again.
 */
export function startProgressSync(): () => void {
  const userId = useSession.getState().session?.user.id
  if (api.mode !== 'live' || !userId) return () => {}
  if (running?.userId === userId) return () => {}
  running?.stop()

  let version = 0
  let ready = false
  let applying = false
  let stopped = false
  let timer: number | undefined
  let saving = false
  let pending = false

  const local = (): ProgressData | undefined => useProgressStore.getState().data[userId]
  const apply = (data: ProgressData) => {
    applying = true
    useProgressStore.getState().update(userId, (d) => Object.assign(d, data))
    applying = false
  }

  async function save(retry = true): Promise<void> {
    const data = local()
    if (!data || stopped) return
    if (saving) {
      pending = true
      return
    }
    saving = true
    let conflict: ProgressDoc | undefined
    try {
      const doc = await api.progress.save(version, data)
      version = doc.version
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        conflict = (e as ApiError & { body?: ProgressDoc }).body
      } else {
        // Offline or server error: keep the local copy and try again later.
        pending = false
        window.clearTimeout(timer)
        timer = window.setTimeout(() => void save(), 15_000)
      }
    } finally {
      saving = false
    }
    if (conflict) {
      version = conflict.version
      if (conflict.data) apply(mergeProgress(local() ?? emptyProgress(), conflict.data as Partial<ProgressData>))
      if (retry) return save(false)
    }
    if (pending) {
      pending = false
      schedule()
    }
  }

  function schedule() {
    if (!ready || stopped) return
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void save(), SAVE_DELAY)
  }

  const unsubscribe = useProgressStore.subscribe((state, prev) => {
    if (!applying && state.data[userId] !== prev.data[userId]) schedule()
  })
  const flush = () => {
    if (document.visibilityState === 'hidden' && timer) {
      window.clearTimeout(timer)
      void save()
    }
  }
  document.addEventListener('visibilitychange', flush)

  void api.progress
    .get()
    .then((doc) => {
      if (stopped) return
      version = doc.version
      const mine = local()
      if (doc.data) {
        const merged = mine ? mergeProgress(mine, doc.data as Partial<ProgressData>) : ({ ...emptyProgress(), ...doc.data } as ProgressData)
        apply(merged)
        ready = true
        if (JSON.stringify(merged) !== JSON.stringify({ ...emptyProgress(), ...doc.data })) schedule()
      } else {
        ready = true
        if (mine) schedule()
      }
    })
    .catch(() => {
      ready = true
    })

  const stop = () => {
    stopped = true
    window.clearTimeout(timer)
    unsubscribe()
    document.removeEventListener('visibilitychange', flush)
    if (running?.userId === userId) running = null
  }
  running = { userId, stop }
  return stop
}
