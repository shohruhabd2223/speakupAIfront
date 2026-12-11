/** Small, dependency-free helpers shared across features. */

export const uid = (): string =>
  globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)

export const now = () => new Date().toISOString()

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const pad = (n: number) => String(n).padStart(2, '0')

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function dayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function mondayOf(date: Date = new Date()): Date {
  const monday = new Date(date)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return monday
}

/** Safe localStorage wrapper: storage may be full, disabled or blocked. */
export const storage = {
  read<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : null
    } catch {
      return null
    }
  },
  write(key: string, value: unknown): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      return true
    } catch {
      return false
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(key)
    } catch {
      /* ignore */
    }
  },
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ')
}
