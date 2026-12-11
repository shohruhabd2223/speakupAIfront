import type {
  Appeal, AuditEntry, Block, Consent, ContentItem, Entitlements, EvalRun, ModerationCase, NotificationSettings,
  Payment, Restriction, User,
} from '../types'
import { dayKey, storage } from '@/lib/core'

/**
 * Local "backend" for mock mode. Everything lives in localStorage under one key so the
 * whole demo can be reset at once. The HTTP adapter replaces this with Django REST Framework.
 */
export interface MockDb {
  version: 2
  users: Record<string, User>
  byContact: Record<string, string>
  otp: Record<string, { destination: string; code: string; expires: number; tries: number }>
  consents: Record<string, Consent[]>
  reports: Record<string, string[]>
  cases: Record<string, ModerationCase>
  blocks: Record<string, Block[]>
  restrictions: Record<string, Restriction[]>
  appeals: Record<string, Appeal[]>
  entitlements: Record<string, Entitlements>
  usageDay: Record<string, string>
  payments: Record<string, Payment[]>
  notifications: Record<string, NotificationSettings>
  audit: AuditEntry[]
  content: ContentItem[]
  evalRuns: EvalRun[]
  counter: number
}

const KEY = 'speakup:mockdb:v2'

function minutesFromNow(m: number) {
  return new Date(Date.now() + m * 60_000).toISOString()
}

function seed(): MockDb {
  const caseBase = { reporterId: 'u-demo-1', reporterName: 'Aziza', hasEvidence: true, auditViewed: false, status: 'open' as const }
  return {
    version: 2,
    users: {},
    byContact: {},
    otp: {},
    consents: {},
    reports: {},
    cases: {
      'c-1': { ...caseBase, id: 'c-1', number: 'R-10021', reportedId: 'u-x1', reportedName: 'Guest 4821', category: 'nudity', level: 'M3', createdAt: minutesFromNow(-6), slaDueAt: minutesFromNow(9), source: 'ai', aiSignal: 'video.nudity p=0.97 · frame blurred in 0.8 s · session stopped', evidenceExpiresAt: minutesFromNow(60 * 24 * 30) },
      'c-2': { ...caseBase, id: 'c-2', number: 'R-10019', reportedId: 'u-x2', reportedName: 'Ravi', category: 'contact', level: 'M2', createdAt: minutesFromNow(-40), slaDueAt: minutesFromNow(80), source: 'ai', aiSignal: 'speech.contact_info "my instagram is…" · message blocked', evidenceExpiresAt: minutesFromNow(60 * 24 * 30) },
      'c-3': { ...caseBase, id: 'c-3', number: 'R-10017', reportedId: 'u-x3', reportedName: 'Leo', category: 'harassment', level: 'M2', createdAt: minutesFromNow(-95), slaDueAt: minutesFromNow(25), source: 'user', comment: 'Kept insulting my accent after I asked him to stop.', evidenceExpiresAt: minutesFromNow(60 * 24 * 30) },
      'c-4': { ...caseBase, id: 'c-4', number: 'R-10012', reportedId: 'u-x4', reportedName: 'Nina', category: 'spam', level: 'M1', createdAt: minutesFromNow(-300), slaDueAt: minutesFromNow(60 * 20), source: 'user', hasEvidence: false },
    },
    blocks: {},
    restrictions: {},
    appeals: {},
    entitlements: {},
    usageDay: {},
    payments: {},
    notifications: {},
    audit: [],
    content: [
      { id: 'ct-1', title: 'Present Perfect vs Past Simple', track: 'CEFR', cefr: 'B1', version: 3, status: 'approved', origin: 'methodist', approvedBy: 'Metodist Dilnoza', body: 'Lesson with 6 exercises and audio.' },
      { id: 'ct-2', title: 'Linking words for Task 2', track: 'IELTS', cefr: 'B2', version: 1, status: 'draft', origin: 'ai', body: 'AI draft: 10 gap-fill items on however / whereas / although. CEFR check: B2 (pass).' },
      { id: 'ct-3', title: 'Speaking Part 2: describe a person', track: 'IELTS', cefr: 'B1', version: 1, status: 'draft', origin: 'ai', body: 'AI draft cue card. Flag: source text claims to be “real IELTS questions 2025” — must not be published (BR-09).' },
      { id: 'ct-4', title: 'Daily routines', track: 'CEFR', cefr: 'A2', version: 2, status: 'approved', origin: 'methodist', approvedBy: 'Metodist Jasur', body: 'Lesson with picture prompts.' },
    ],
    evalRuns: [
      { id: 'ev-12', model: 'ielts-speaking-v0.4', createdAt: minutesFromNow(-60 * 30), set: 'calibration-v1 (300)', metrics: { mae: 0.42, accentGap: 0.18, m3Recall: 0.993, latencyP95: 1.3 }, passed: true },
      { id: 'ev-13', model: 'ielts-speaking-v0.5', createdAt: minutesFromNow(-60 * 3), set: 'calibration-v1 (300)', metrics: { mae: 0.47, accentGap: 0.31, m3Recall: 0.995, latencyP95: 1.2 }, passed: false },
      { id: 'ev-14', model: 'moderation-video-v2.1', createdAt: minutesFromNow(-60 * 50), set: 'safety-test-v3', metrics: { mae: 0, accentGap: 0, m3Recall: 0.981, latencyP95: 2.6 }, passed: false },
    ],
    counter: 10022,
  }
}

let cached: MockDb | null = null

export function db(): MockDb {
  if (!cached) {
    const stored = storage.read<MockDb>(KEY)
    cached = stored?.version === 2 ? stored : seed()
  }
  return cached
}

export function save() {
  if (cached) storage.write(KEY, cached)
}

export function resetDb() {
  cached = seed()
  save()
}

export function audit(actor: string, action: string, target: string) {
  const d = db()
  d.audit.unshift({ id: `a-${Date.now()}-${d.audit.length}`, actor, action, target, at: new Date().toISOString() })
  d.audit = d.audit.slice(0, 200)
}

export function freeEntitlements(): Entitlements {
  return {
    plan: 'free',
    limits: { aiMinutesPerDay: 15, liveCallsPerDay: 3, fullMocks: false, detailedPronunciation: false, partnerFilters: false },
    usage: { aiMinutesToday: 0, liveCallsToday: 0 },
  }
}

export function premiumLimits(): Entitlements['limits'] {
  return { aiMinutesPerDay: null, liveCallsPerDay: null, fullMocks: true, detailedPronunciation: true, partnerFilters: true }
}

/** Returns entitlements with usage reset at local midnight. */
export function entitlementsOf(userId: string): Entitlements {
  const d = db()
  const ent = d.entitlements[userId] ?? (d.entitlements[userId] = freeEntitlements())
  if (d.usageDay[userId] !== dayKey()) {
    ent.usage = { aiMinutesToday: 0, liveCallsToday: 0 }
    d.usageDay[userId] = dayKey()
  }
  return ent
}
