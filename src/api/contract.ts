import type {
  AiReview, Appeal, AuditEntry, Block, CallSession, Consent, ConsentType, ContentItem, Decision, Entitlements,
  EvalRun, Lang, Lesson, LessonCheck, ModerationCase, NotificationSettings, Payment, PaymentProvider,
  Plan, PlanId, PlacementResult, PronunciationScore, Report, ReportCategory, Restriction, Role, Session, Track,
  TutorTurn, User,
} from './types'

/** Payload for AI review of open answers (writing / speaking). Mirrors POST /mocks/ and POST /writing/evaluate/. */
export interface ReviewRequest {
  skill: 'writing' | 'speaking'
  scale: 'ielts' | 'cefr'
  lang: Lang
  tasks: { part: string; prompt: string; text: string; minWords?: number; maxWords?: number; weight?: number; audio?: Blob | null }[]
}

export interface MatchOptions {
  goal: string
  levelRange: 1 | 2
  mode: 'voice'
}

/** Events emitted by the matching socket (/ws/match/). */
export type MatchEvent =
  | { type: 'queued'; position: number; estimateSec: number }
  | { type: 'matched'; session: CallSession }
  | { type: 'partner_line'; text: string }
  | { type: 'partner_left' }
  | { type: 'video_answer'; accepted: boolean; reason?: 'trust_me' | 'trust_partner' | 'demo' }
  | { type: 'video_request'; locked?: boolean }
  | { type: 'media_state'; mic: boolean; camera: boolean }
  | { type: 'extend_answer'; accepted: boolean }
  | { type: 'safety_stop'; reason: string }
  | { type: 'error'; code: string }
  | { type: 'partner_ready' }
  | { type: 'signal'; data: RtcSignal }

/** WebRTC session description or ICE candidate relayed through /ws/match/. */
export type RtcSignal = { type: 'offer' | 'answer'; sdp: string } | { type: 'candidate'; candidate: RTCIceCandidateInit }

export interface MatchConnection {
  close(): void
  send(
    message:
      | { type: 'next' | 'leave' | 'video_request' | 'extend' | 'chat' | 'rtc_ready'; text?: string }
      | { type: 'signal'; data: RtcSignal }
      | { type: 'video_response'; accepted: boolean }
      | { type: 'media_state'; mic: boolean; camera: boolean },
  ): void
}

export interface SpeakUpApi {
  mode: 'mock' | 'live'
  /** Which parts run for real and which are sandboxes (for honest notes in the UI). */
  config(): Promise<ServerConfig>
  speech: {
    /** Server speech recognition (Whisper) of a 16 kHz mono WAV; rejects with `stt_unavailable` when it is off. */
    transcribe(audio: Blob): Promise<Transcript>
  }
  ai: {
    /** “Report an AI error” (AC-36): sent to the quality team. */
    report(input: AiErrorInput): Promise<void>
  }

  auth: {
    requestOtp(destination: string, channel: 'phone' | 'email'): Promise<{ requestId: string; devCode?: string }>
    verifyOtp(requestId: string, code: string): Promise<Session>
    social(provider: 'google' | 'apple'): Promise<Session>
    logout(): Promise<void>
  }
  profile: {
    get(): Promise<User>
    update(patch: Partial<User>): Promise<User>
    remove(): Promise<{ deleteAt: string }>
    setRole(role: Role): Promise<User>
    /** Development only: set your trust level (T2 unlocks video). */
    setTrust(level: 'T1' | 'T2'): Promise<User>
  }
  age: {
    start(method: 'document' | 'oneid'): Promise<{ id: string; redirectUrl?: string }>
    complete(id: string): Promise<User>
  }
  consents: {
    list(): Promise<Consent[]>
    set(type: ConsentType, granted: boolean): Promise<Consent[]>
  }
  placement: {
    submit(answers: { itemId: string; choice: number; correct: boolean; level: string }[]): Promise<PlacementResult>
  }
  lessons: {
    get(track: Track, id: number, lang: Lang): Promise<Lesson>
    check(track: Track, id: number, choice: number, lang: Lang): Promise<LessonCheck>
  }
  tutor: {
    reply(input: { scenarioId: string; history: TutorTurn[]; text: string; lang: Lang; teen: boolean }): Promise<TutorTurn>
  }
  pronunciation: {
    score(input: { target: string; heard?: string; audio?: Blob | null }): Promise<PronunciationScore>
  }
  review: {
    evaluate(request: ReviewRequest): Promise<AiReview>
  }
  match: {
    connect(options: MatchOptions, onEvent: (event: MatchEvent) => void): MatchConnection
    rate(callId: string, rating: number): Promise<void>
  }
  safety: {
    report(input: { callId?: string; reportedId: string; reportedName: string; category: ReportCategory; comment?: string; withEvidence: boolean }): Promise<Report>
    reports(): Promise<Report[]>
    block(userId: string, name: string): Promise<Block[]>
    unblock(userId: string): Promise<Block[]>
    blocks(): Promise<Block[]>
    restrictions(): Promise<Restriction[]>
    appeal(caseNumber: string, text: string): Promise<Appeal>
    appeals(): Promise<Appeal[]>
  }
  moderation: {
    queue(): Promise<ModerationCase[]>
    get(id: string): Promise<ModerationCase>
    viewEvidence(id: string): Promise<ModerationCase>
    decide(id: string, decision: Decision, note: string): Promise<ModerationCase>
    audit(): Promise<AuditEntry[]>
  }
  admin: {
    evalRuns(): Promise<EvalRun[]>
    aiReports(): Promise<AiErrorReport[]>
    content(): Promise<ContentItem[]>
    reviewContent(id: string, status: 'approved' | 'rejected'): Promise<ContentItem[]>
  }
  billing: {
    plans(): Promise<Plan[]>
    entitlements(): Promise<Entitlements>
    checkout(plan: PlanId, provider: PaymentProvider): Promise<Entitlements>
    cancel(): Promise<Entitlements>
    payments(): Promise<Payment[]>
    useAiMinutes(minutes: number): Promise<Entitlements>
    useLiveCall(): Promise<Entitlements>
  }
  progress: {
    /** Server copy of the learner's study state; `data` is null before the first save. */
    get(): Promise<ProgressDoc>
    /** Saves when `version` matches the server; otherwise rejects with ApiError 409 `progress_conflict`. */
    save(version: number, data: object): Promise<ProgressDoc>
  }
  notifications: {
    get(): Promise<NotificationSettings>
    update(patch: Partial<NotificationSettings>): Promise<NotificationSettings>
  }
}

export interface Transcript {
  text: string
  words: { word: string; probability: number; start: number; end: number }[]
  durationSec: number
  speechSec: number
  wpm: number
  longPauses: number
}

export interface ServerConfig {
  version: string
  aiModel: boolean
  /** Server speech recognition is available */
  stt: boolean
  roleSwitch: boolean
  sandbox: { otp: boolean; social: boolean; ageVerification: boolean; payments: boolean; demoPartners: boolean }
}

export interface AiErrorInput {
  kind: 'tutor' | 'review' | 'pronunciation' | 'feedback'
  source?: string
  modelVersion?: string
  content: string
  comment?: string
}

export interface AiErrorReport extends AiErrorInput {
  id: number
  status: 'open' | 'resolved'
  createdAt: string
}

export interface ProgressDoc {
  version: number
  updatedAt?: string | null
  data: Record<string, unknown> | null
}

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message?: string) {
    super(message || code)
    this.status = status
    this.code = code
  }
}
