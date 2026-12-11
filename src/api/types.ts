/**
 * Domain types. They follow the TZ data model (§16) and API (§17) so that a
 * Django REST Framework serializer can return the same shapes.
 * Field names stay camelCase on the client; the HTTP adapter converts snake_case.
 */

export type Lang = 'uz' | 'ru' | 'en'
export type Track = 'IELTS' | 'CEFR'
export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export type AgeBand = 'teen' | 'adult'
/** T0 new · T1 age verified · T2 trusted · T3 community · restricted (TZ §12) */
export type TrustLevel = 'T0' | 'T1' | 'T2' | 'T3' | 'restricted'
export type Role = 'learner' | 'teacher' | 'moderator' | 'methodist' | 'admin'
export type Goal = 'ielts' | 'work' | 'travel' | 'conversation' | 'study'
export type ConsentType = 'ai_feedback' | 'captions' | 'training' | 'evidence_buffer'

export interface User {
  id: string
  name: string
  email?: string
  phone?: string
  birthYear: number
  ageBand: AgeBand
  ageVerifiedAt?: string
  trustLevel: TrustLevel
  role: Role
  cefr?: Cefr
  speakingBand?: EstimateRange
  goals: Goal[]
  track: Track
  /** Native language (L1) */
  l1: string
  timezone: string
  interests: string[]
  uiLang: Lang
  dailyMinutes: 10 | 20 | 30
  targetBand?: number
  targetLevel?: Cefr
  examDate?: string
  country?: string
  premium: boolean
  createdAt: string
  /** Completed live sessions without upheld reports — used for T2 */
  cleanSessions: number
  onboarded: boolean
}

export interface Session {
  user: User
  /** JWT access token in live mode */
  access?: string
  refresh?: string
}

export interface Consent {
  type: ConsentType
  granted: boolean
  grantedAt?: string
  revokedAt?: string
}

/** Every AI score carries a range, confidence and "not official" flag (BR-08, AI-G4). */
export interface EstimateRange {
  low: number | string
  high: number | string
  confidence: 'low' | 'medium' | 'high'
  scale: 'ielts' | 'cefr'
  aiGenerated: true
  notOfficial: true
  modelVersion: string
}

export interface CriterionEstimate {
  criterion: string
  low: number
  high: number
  note: string
}

export interface AiReview {
  estimate: EstimateRange | null
  criteria: CriterionEstimate[]
  feedback: string
  nextStep: string
  /** "demo" when produced by the mock adapter without a model */
  source: 'model' | 'demo'
  refused?: 'policy' | 'not_an_answer'
  /** What the server recogniser heard in each recorded part (speaking) */
  transcripts?: string[]
}

export interface Lesson {
  id: number
  track: Track
  label: string
  title: string
  explanation: string
  sample: string
  question: string
  choices: string[]
}

export interface LessonCheck {
  correct: boolean
  correctChoice?: number
  feedback: string
}

export interface PlacementItem {
  id: string
  level: Cefr
  skill: 'grammar' | 'vocabulary' | 'reading'
  prompt: string
  context?: string
  choices: string[]
}

export interface PlacementResult {
  cefr: Cefr
  skills: { grammar: Cefr; vocabulary: Cefr; reading: Cefr }
  speaking: EstimateRange
  weakAreas: string[]
  completedAt: string
}

export interface VocabItem {
  id: string
  term: string
  example: string
  note?: string
  source: 'lesson' | 'call' | 'ai' | 'mistake' | 'starter'
  /** spaced repetition */
  ease: number
  interval: number
  reps: number
  nextReviewAt: string
  createdAt: string
}

export interface TutorTurn {
  id: string
  role: 'ai' | 'user'
  text: string
  at: string
  corrections?: { original: string; corrected: string; rule: string }[]
  latencyMs?: number
  refusal?: boolean
  /** "model" = language model, "demo" = rule-based answer */
  source?: 'model' | 'demo'
}

export interface TutorScenario {
  id: string
  level: string
  title: string
  role: string
  opener: string
  followUps: string[]
  phrases: string[]
}

export interface PronunciationScore {
  target: string
  heard?: string
  phonemes: { symbol: string; score: number; tip?: string }[]
  overall: number
  intelligibility: 'clear' | 'mostly_clear' | 'unclear'
  source: 'model' | 'speech_api' | 'demo'
}

export interface Partner {
  id: string
  name: string
  country: string
  flag: string
  level: Cefr
  goal: Goal
  interests: string[]
  l1: string
  trustLevel: TrustLevel
}

export type MatchStatus = 'queued' | 'matched' | 'connecting' | 'active' | 'ended' | 'disconnected' | 'stopped' | 'moderation'

export interface MatchReason {
  key: 'level' | 'goal' | 'interests' | 'l1' | 'online'
  value?: string
}

export interface CallSession {
  id: string
  partner: Partner
  reasons: MatchReason[]
  topic: number
  status: MatchStatus
  mode: 'voice' | 'video'
  startedAt?: string
  endedAt?: string
  endReason?: 'normal' | 'partner_left' | 'report' | 'safety' | 'next' | 'network'
  durationSec?: number
  extended: boolean
  /** true when no real learner was available and a demo partner joined (development only) */
  demo?: boolean
  /** WebRTC set-up for a call between two real learners */
  rtc?: { initiator: boolean; iceServers: RTCIceServer[] }
}

export type ReportCategory = 'nudity' | 'minor' | 'threat' | 'self_harm' | 'harassment' | 'hate' | 'contact' | 'scam' | 'spam' | 'other'
export type ModLevel = 'M0' | 'M1' | 'M2' | 'M3'
export type CaseStatus = 'open' | 'in_review' | 'closed'
export type Decision = 'dismiss' | 'warn' | 'restrict_24h' | 'restrict_7d' | 'ban' | 'age_recheck'

export interface Report {
  id: string
  number: string
  callId?: string
  reportedId: string
  reportedName: string
  category: ReportCategory
  comment?: string
  level: ModLevel
  status: CaseStatus
  createdAt: string
  decision?: Decision
  decidedAt?: string
  hasEvidence: boolean
  evidenceExpiresAt?: string
  source: 'user' | 'ai'
}

export interface ModerationCase extends Report {
  reporterId: string
  reporterName: string
  aiSignal?: string
  slaDueAt: string
  auditViewed: boolean
  appeal?: Appeal
}

export interface Appeal {
  id: string
  caseNumber: string
  text: string
  status: 'pending' | 'upheld' | 'rejected'
  createdAt: string
  dueAt: string
  decisionNote?: string
}

export interface Block {
  userId: string
  name: string
  createdAt: string
}

export interface Restriction {
  id: string
  reason: string
  scope: 'live' | 'all'
  createdAt: string
  expiresAt?: string
  caseNumber?: string
}

export type PlanId = 'free' | 'premium_month' | 'premium_year'
export type PaymentProvider = 'payme' | 'click' | 'card' | 'app_store' | 'google_play'

export interface Plan {
  id: PlanId
  priceUzs: number
  priceUsd: number
  period: 'month' | 'year' | null
}

export interface Entitlements {
  plan: PlanId
  renewsAt?: string
  cancelAtPeriodEnd?: boolean
  provider?: PaymentProvider
  limits: {
    aiMinutesPerDay: number | null
    liveCallsPerDay: number | null
    fullMocks: boolean
    detailedPronunciation: boolean
    partnerFilters: boolean
  }
  usage: { aiMinutesToday: number; liveCallsToday: number }
}

export interface Payment {
  id: string
  plan: PlanId
  provider: PaymentProvider
  amount: number
  currency: 'UZS' | 'USD'
  status: 'paid' | 'refunded' | 'failed'
  createdAt: string
}

export interface NotificationSettings {
  push: boolean
  email: boolean
  telegram: boolean
  reminderTime: string
  quietStart: string
  quietEnd: string
}

export interface EvalRun {
  id: string
  model: string
  createdAt: string
  set: string
  metrics: { mae: number; accentGap: number; m3Recall: number; latencyP95: number }
  passed: boolean
}

export interface AuditEntry {
  id: string
  actor: string
  action: string
  target: string
  at: string
}

export interface ContentItem {
  id: string
  title: string
  track: Track
  cefr: Cefr
  version: number
  status: 'draft' | 'approved' | 'rejected'
  origin: 'methodist' | 'ai'
  approvedBy?: string
  body: string
}
