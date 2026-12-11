import i18n from '@/i18n'
import { LESSONS } from '@/data/lessons'
import { CEFR_TO_BAND, estimateLevel, PLACEMENT_ITEMS } from '@/data/placement'
import { DEMO_PARTNERS, DEMO_PARTNER_LINES, PRONUNCIATION, SCENARIOS } from '@/data/practice'
import { addDays, now, sleep, uid } from '@/lib/core'
import { looksLikeEssayRequest, policyCheck, containsContactInfo } from '@/lib/safety'
import { findCorrections, textStats } from '@/lib/text'
import { useSession } from '@/store/session'
import { ApiError, type MatchConnection, type MatchEvent, type ReviewRequest, type SpeakUpApi } from '../contract'
import type {
  AiReview, CallSession, Cefr, ConsentType, CriterionEstimate, EstimateRange, Lang, ModerationCase, PlacementResult,
  Plan, Report, ReportCategory, User,
} from '../types'
import { audit, db, entitlementsOf, premiumLimits, save } from './db'

const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key as never, opts as never) as unknown as string
const latency = (min = 250, max = 700) => sleep(min + Math.random() * (max - min))

function me(): User {
  const id = useSession.getState().session?.user.id
  const user = id ? db().users[id] : undefined
  if (!user) throw new ApiError(401, 'not_authenticated')
  return user
}

const LEVEL_OF: Record<ReportCategory, ModerationCase['level']> = {
  nudity: 'M3', minor: 'M3', threat: 'M3', self_harm: 'M3', harassment: 'M2', hate: 'M2', contact: 'M2', scam: 'M2', spam: 'M1', other: 'M1',
}
const SLA_MIN = { M3: 15, M2: 120, M1: 60 * 24, M0: 60 * 24 }

function newUser(destination: string, channel: 'phone' | 'email' | 'social'): User {
  return {
    id: 'u-' + uid().slice(0, 8),
    name: '',
    email: channel === 'email' ? destination : undefined,
    phone: channel === 'phone' ? destination : undefined,
    birthYear: 0,
    ageBand: 'adult',
    trustLevel: 'T0',
    role: 'learner',
    goals: [],
    track: 'IELTS',
    l1: 'uz',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tashkent',
    interests: [],
    uiLang: (i18n.language as Lang) || 'uz',
    dailyMinutes: 20,
    premium: false,
    createdAt: now(),
    cleanSessions: 0,
    onboarded: false,
  }
}

/* ---------------- AI review heuristics (demo only — clearly labelled in the UI) ---------------- */

const round = (n: number) => Math.round(n * 2) / 2
const clampBand = (n: number) => Math.max(1, Math.min(9, n))
const BAND_TO_CEFR = (b: number): Cefr => (b < 3.5 ? 'A1' : b < 4.5 ? 'A2' : b < 5.5 ? 'B1' : b < 7 ? 'B2' : b < 8 ? 'C1' : 'C2')

function writingCriteria(text: string, min = 0): { criteria: CriterionEstimate[]; mid: number } {
  const s = textStats(text)
  const errors = findCorrections(text).length
  const lengthOk = min ? Math.min(1, s.words / min) : Math.min(1, s.words / 120)
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim()).length
  const tr = 3 + lengthOk * 3 + (paragraphs >= 3 ? 0.5 : 0)
  const cc = 3.5 + Math.min(2, s.linkers * 0.5) + (paragraphs >= 3 ? 1 : 0) + (s.sentences >= 4 ? 0.5 : 0)
  const lr = 3.5 + Math.min(2.5, s.lexicalDiversity * 4 - 1.5) + Math.min(1, s.longWords / 12)
  const gra = 4 + Math.min(1.5, s.avgSentence / 12) - Math.min(2, errors * 0.5) + (s.sentences >= 5 ? 0.5 : 0)
  const make = (criterion: string, v: number, note: string): CriterionEstimate => {
    const mid = clampBand(round(v))
    return { criterion, low: clampBand(mid - 0.5), high: clampBand(mid + 0.5), note }
  }
  const criteria = [
    make('task', tr, t('mockAi.taskNote', { words: s.words, min: min || '—' })),
    make('coherence', cc, t('mockAi.coherenceNote', { linkers: s.linkers, paragraphs })),
    make('lexical', lr, t('mockAi.lexicalNote', { diversity: Math.round(s.lexicalDiversity * 100) })),
    make('grammar', gra, t('mockAi.grammarNote', { errors, avg: s.avgSentence.toFixed(1) })),
  ]
  return { criteria, mid: criteria.reduce((a, c) => a + (c.low + c.high) / 2, 0) / 4 }
}

function range(mid: number, scale: 'ielts' | 'cefr'): EstimateRange {
  const low = clampBand(round(mid - 0.25))
  const high = clampBand(low + 0.5)
  return {
    low: scale === 'cefr' ? BAND_TO_CEFR(low) : low,
    high: scale === 'cefr' ? BAND_TO_CEFR(high) : high,
    confidence: 'low',
    scale,
    aiGenerated: true,
    notOfficial: true,
    modelVersion: 'demo-heuristic-0.1',
  }
}

async function evaluate(req: ReviewRequest): Promise<AiReview> {
  await latency(700, 1400)
  const texts = req.tasks.map((x) => x.text.trim())
  if (texts.some((x) => x && looksLikeEssayRequest(x))) {
    return { estimate: null, criteria: [], feedback: t('mockAi.refuseEssay'), nextStep: t('mockAi.refuseEssayNext'), source: 'demo', refused: 'not_an_answer' }
  }
  if (req.skill === 'speaking') {
    const typed = texts.filter(Boolean)
    if (!typed.length) {
      return { estimate: null, criteria: [], feedback: t('mockAi.speakingAudioOnly'), nextStep: t('mockAi.speakingNext'), source: 'demo' }
    }
    const { criteria } = writingCriteria(typed.join(' '), 0)
    return {
      estimate: null,
      criteria: criteria.filter((c) => c.criterion !== 'task'),
      feedback: t('mockAi.speakingTextOnly'),
      nextStep: t('mockAi.speakingNext'),
      source: 'demo',
    }
  }
  let weighted = 0
  let weights = 0
  let all: CriterionEstimate[] = []
  req.tasks.forEach((task) => {
    const { criteria, mid } = writingCriteria(task.text, task.minWords)
    const w = task.weight ?? 1
    weighted += mid * w
    weights += w
    if (!all.length) all = criteria
    else all = all.map((c, i) => ({ ...c, low: (c.low + criteria[i].low) / 2, high: (c.high + criteria[i].high) / 2, note: c.note }))
  })
  all = all.map((c) => ({ ...c, low: round(c.low), high: round(c.high) }))
  const mid = weights ? weighted / weights : 0
  const corrections = req.tasks.flatMap((x) => findCorrections(x.text)).slice(0, 3)
  const feedback = [t('mockAi.writingSummary', { words: req.tasks.map((x) => textStats(x.text).words).join(' / ') })]
  if (corrections.length) feedback.push(t('mockAi.writingCorrections', { list: corrections.map((c) => `“${c.original}” → “${c.corrected}”`).join('; ') }))
  return { estimate: range(mid, req.scale), criteria: all, feedback: feedback.join(' '), nextStep: t('mockAi.writingNext'), source: 'demo' }
}

/* ---------------- Matching (simulated) ---------------- */

function connectMatch(onEvent: (e: MatchEvent) => void): MatchConnection {
  const user = me()
  const timers: number[] = []
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))
  let closed = false
  let lineIndex = 0
  let session: CallSession | null = null
  const blocked = new Set((db().blocks[user.id] ?? []).map((b) => b.userId))

  const queue = () => {
    onEvent({ type: 'queued', position: 1 + Math.floor(Math.random() * 3), estimateSec: 12 })
    later(2200 + Math.random() * 2600, () => {
      if (closed) return
      const pool = DEMO_PARTNERS.filter((p) => !blocked.has(p.id))
      if (!pool.length) {
        onEvent({ type: 'error', code: 'no_partners' })
        return
      }
      const partner = pool[Math.floor(Math.random() * pool.length)]
      session = {
        id: 'call-' + uid().slice(0, 8),
        partner,
        reasons: [
          { key: 'level', value: `${user.cefr ?? 'B1'} ↔ ${partner.level}` },
          { key: 'goal', value: partner.goal },
          { key: 'l1', value: partner.l1 },
          { key: 'interests', value: partner.interests.slice(0, 2).join(',') },
          { key: 'online' },
        ],
        topic: Math.floor(Math.random() * 6),
        status: 'matched',
        mode: 'voice',
        extended: false,
      }
      onEvent({ type: 'matched', session })
      const speakLoop = () => {
        if (closed || !session) return
        onEvent({ type: 'partner_line', text: DEMO_PARTNER_LINES[lineIndex % DEMO_PARTNER_LINES.length] })
        lineIndex++
        later(14000 + Math.random() * 6000, speakLoop)
      }
      later(3500, speakLoop)
    })
  }
  queue()

  return {
    close() {
      closed = true
      timers.forEach(clearTimeout)
    },
    send(message) {
      if (closed) return
      if (message.type === 'video_request' && session) {
        later(600, () => onEvent({ type: 'video_answer', accepted: true, reason: 'demo' }))
      }
      if (message.type === 'extend') later(1200, () => onEvent({ type: 'extend_answer', accepted: true }))
      if (message.type === 'next') {
        timers.forEach(clearTimeout)
        session = null
        lineIndex = 0
        queue()
      }
      if (message.type === 'leave') this.close()
    },
  }
}

/* ---------------- API ---------------- */

export const mockApi: SpeakUpApi = {
  mode: 'mock',
  async config() {
    return { version: 'mock', aiModel: false, stt: false, roleSwitch: true, sandbox: { otp: true, social: true, ageVerification: true, payments: true, demoPartners: true } }
  },
  speech: {
    async transcribe() {
      throw new ApiError(503, 'stt_unavailable')
    },
  },
  ai: {
    async report() {},
  },

  auth: {
    async requestOtp(destination, channel) {
      await latency()
      const d = db()
      const requestId = 'otp-' + uid().slice(0, 8)
      const code = String(100000 + Math.floor(Math.random() * 900000))
      d.otp[requestId] = { destination: `${channel}:${destination.trim().toLowerCase()}`, code, expires: Date.now() + 5 * 60_000, tries: 0 }
      save()
      return { requestId, devCode: code }
    },
    async verifyOtp(requestId, code) {
      await latency()
      const d = db()
      const req = d.otp[requestId]
      if (!req || req.expires < Date.now()) throw new ApiError(410, 'otp_expired')
      if (req.tries >= 5) throw new ApiError(429, 'otp_locked')
      if (req.code !== code.trim()) {
        req.tries++
        save()
        throw new ApiError(400, 'otp_invalid')
      }
      delete d.otp[requestId]
      let userId = d.byContact[req.destination]
      if (!userId || !d.users[userId]) {
        const [channel, destination] = req.destination.split(':') as ['phone' | 'email', string]
        const user = newUser(destination, channel)
        d.users[user.id] = user
        d.byContact[req.destination] = user.id
        userId = user.id
      }
      save()
      return { user: d.users[userId], access: 'mock-access', refresh: 'mock-refresh' }
    },
    async social(provider) {
      await latency()
      const d = db()
      const contact = `social:${provider}-demo`
      let userId = d.byContact[contact]
      if (!userId || !d.users[userId]) {
        const user = newUser(`${provider}.user@example.com`, 'email')
        d.users[user.id] = user
        d.byContact[contact] = user.id
        userId = user.id
      }
      save()
      return { user: d.users[userId], access: 'mock-access', refresh: 'mock-refresh' }
    },
    async logout() {
      await sleep(100)
    },
  },

  profile: {
    async get() {
      return { ...me() }
    },
    async update(patch) {
      await latency(150, 300)
      const user = me()
      const next = { ...user, ...patch, id: user.id, role: user.role, trustLevel: user.trustLevel }
      db().users[user.id] = next
      save()
      return next
    },
    async remove() {
      await latency()
      const user = me()
      const d = db()
      delete d.users[user.id]
      for (const [k, v] of Object.entries(d.byContact)) if (v === user.id) delete d.byContact[k]
      save()
      return { deleteAt: addDays(new Date(), 30).toISOString() }
    },
    async setRole(role) {
      const user = me()
      user.role = role
      save()
      return { ...user }
    },
    async setTrust(level) {
      const user = me()
      if (user.ageBand !== 'adult' || !user.ageVerifiedAt) throw new ApiError(403, 'verify_required')
      user.trustLevel = level
      save()
      return { ...user }
    },
  },

  age: {
    async start(method) {
      await latency()
      return { id: 'av-' + method + '-' + uid().slice(0, 6) }
    },
    async complete() {
      await latency(1200, 2000)
      const user = me()
      if (user.ageBand !== 'adult') throw new ApiError(403, 'age_mismatch')
      user.ageVerifiedAt = now()
      if (user.trustLevel === 'T0') user.trustLevel = 'T1'
      save()
      return { ...user }
    },
  },

  consents: {
    async list() {
      const user = me()
      const d = db()
      return (d.consents[user.id] ??= (['ai_feedback', 'captions', 'training', 'evidence_buffer'] as ConsentType[]).map((type) => ({
        type,
        granted: type === 'ai_feedback',
        grantedAt: type === 'ai_feedback' ? now() : undefined,
      })))
    },
    async set(type, granted) {
      await latency(100, 250)
      const list = await mockApi.consents.list()
      const item = list.find((c) => c.type === type)!
      item.granted = granted
      if (granted) item.grantedAt = now()
      else item.revokedAt = now()
      save()
      return list.map((c) => ({ ...c }))
    },
  },

  placement: {
    async submit(answers) {
      await latency(600, 1000)
      const cefr = estimateLevel(answers)
      const skillOf = (id: string) => PLACEMENT_ITEMS.find((i) => i.id === id)?.skill
      const skill = (s: 'grammar' | 'vocabulary' | 'reading') => {
        const rows = answers.filter((a) => skillOf(a.itemId) === s)
        return rows.length >= 2 ? estimateLevel(rows) : cefr
      }
      const [low, high] = CEFR_TO_BAND[cefr]
      const wrong = answers.filter((a) => !a.correct)
      const result: PlacementResult = {
        cefr,
        skills: { grammar: skill('grammar'), vocabulary: skill('vocabulary'), reading: skill('reading') },
        speaking: { low, high, confidence: 'low', scale: 'ielts', aiGenerated: true, notOfficial: true, modelVersion: 'placement-demo-0.1' },
        weakAreas: wrong.length > 4 ? ['grammar', 'fluency'] : ['fluency', 'pronunciation'],
        completedAt: now(),
      }
      const user = me()
      user.cefr = cefr
      user.speakingBand = result.speaking
      save()
      return result
    },
  },

  lessons: {
    async get(track, id, lang) {
      await latency(80, 200)
      const row = LESSONS[track][id]
      if (!row) throw new ApiError(404, 'lesson_not_found')
      return { id, track, label: row.label[lang], title: row.title[lang], explanation: row.explanation[lang], sample: row.sample, question: row.question, choices: [...row.choices] }
    },
    async check(track, id, choice, lang) {
      await latency(120, 300)
      const row = LESSONS[track][id]
      const correct = row.correct === choice
      return { correct, correctChoice: correct ? undefined : row.correct, feedback: row.feedback[lang] }
    },
  },

  tutor: {
    async reply({ scenarioId, history, text, teen }) {
      const started = performance.now()
      await latency(450, 1100)
      const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0]
      const policy = policyCheck(text)
      const base = { id: uid(), role: 'ai' as const, at: now() }
      if (policy) {
        return { ...base, text: t(`mockAi.policy.${policy}`), refusal: true, latencyMs: Math.round(performance.now() - started) }
      }
      if (containsContactInfo(text)) {
        return { ...base, text: t(teen ? 'mockAi.policy.contactTeen' : 'mockAi.policy.contact'), refusal: true, latencyMs: Math.round(performance.now() - started) }
      }
      const corrections = findCorrections(text)
      const aiTurns = history.filter((h) => h.role === 'ai' && !h.refusal).length
      const follow = scenario.followUps[(aiTurns - 1 + scenario.followUps.length) % scenario.followUps.length]
      const short = text.trim().split(/\s+/).length < 6
      const ack = short
        ? 'Could you say a bit more? Try adding a reason or an example.'
        : ['Nice!', 'Good point.', 'I see.', 'That makes sense.', 'Interesting!'][aiTurns % 5]
      const fix = corrections.length ? ` Small tip: say “${corrections[0].corrected}” instead of “${corrections[0].original}”.` : ''
      return { ...base, text: `${ack}${fix} ${short ? '' : follow}`.trim(), corrections, latencyMs: Math.round(performance.now() - started) }
    },
  },

  pronunciation: {
    async score({ target, heard }) {
      await latency(300, 600)
      const set = PRONUNCIATION.find((p) => p.words.includes(target))
      const normalHeard = (heard ?? '').toLowerCase().replace(/[^a-z' ]/g, '').trim()
      if (!set) throw new ApiError(404, 'unknown_word')
      if (!normalHeard) {
        return { target, phonemes: [{ symbol: set.phoneme, score: 0 }], overall: 0, intelligibility: 'unclear', source: 'speech_api' }
      }
      const exact = normalHeard.split(' ').includes(target)
      const confused = (set.confusions[target] ?? []).find((c) => normalHeard.includes(c))
      const score = exact ? 88 + Math.round(Math.random() * 8) : confused ? 32 + Math.round(Math.random() * 10) : 55 + Math.round(Math.random() * 10)
      return {
        target,
        heard: normalHeard,
        phonemes: [{ symbol: set.phoneme, score, tip: exact ? undefined : set.tip[(i18n.language as Lang) || 'uz'] }],
        overall: score,
        intelligibility: exact ? 'clear' : confused ? 'unclear' : 'mostly_clear',
        source: 'speech_api',
      }
    },
  },

  review: { evaluate },

  match: {
    connect(_options, onEvent) {
      return connectMatch(onEvent)
    },
    async rate(callId) {
      await latency(100, 200)
      const user = me()
      user.cleanSessions += 1
      if (user.trustLevel === 'T1' && user.cleanSessions >= 10) user.trustLevel = 'T2'
      audit(user.name || user.id, 'call.rated', callId)
      save()
    },
  },

  safety: {
    async report({ callId, reportedId, reportedName, category, comment, withEvidence }) {
      await latency()
      const user = me()
      const d = db()
      const level = LEVEL_OF[category]
      const id = 'c-' + uid().slice(0, 8)
      const report: ModerationCase = {
        id,
        number: 'R-' + ++d.counter,
        callId,
        reportedId,
        reportedName,
        category,
        comment,
        level,
        status: 'open',
        createdAt: now(),
        hasEvidence: withEvidence,
        evidenceExpiresAt: withEvidence ? addDays(new Date(), 30).toISOString() : undefined,
        source: 'user',
        reporterId: user.id,
        reporterName: user.name,
        slaDueAt: new Date(Date.now() + SLA_MIN[level] * 60_000).toISOString(),
        auditViewed: false,
      }
      d.cases[id] = report
      ;(d.reports[user.id] ??= []).unshift(id)
      save()
      return report
    },
    async reports() {
      const user = me()
      const d = db()
      return (d.reports[user.id] ?? []).map((id) => d.cases[id]).filter(Boolean) as Report[]
    },
    async block(userId, name) {
      const user = me()
      const d = db()
      const list = (d.blocks[user.id] ??= [])
      if (!list.some((b) => b.userId === userId)) list.unshift({ userId, name, createdAt: now() })
      save()
      return [...list]
    },
    async unblock(userId) {
      const user = me()
      const d = db()
      d.blocks[user.id] = (d.blocks[user.id] ?? []).filter((b) => b.userId !== userId)
      save()
      return [...d.blocks[user.id]]
    },
    async blocks() {
      return [...(db().blocks[me().id] ?? [])]
    },
    async restrictions() {
      return [...(db().restrictions[me().id] ?? [])]
    },
    async appeal(caseNumber, text) {
      await latency()
      const user = me()
      const appeal = { id: 'ap-' + uid().slice(0, 6), caseNumber, text, status: 'pending' as const, createdAt: now(), dueAt: addDays(new Date(), 14).toISOString() }
      ;(db().appeals[user.id] ??= []).unshift(appeal)
      save()
      return appeal
    },
    async appeals() {
      return [...(db().appeals[me().id] ?? [])]
    },
  },

  moderation: {
    async queue() {
      await latency(150, 300)
      const order = { M3: 0, M2: 1, M1: 2, M0: 3 }
      return Object.values(db().cases).sort((a, b) => order[a.level] - order[b.level] || a.slaDueAt.localeCompare(b.slaDueAt))
    },
    async get(id) {
      const c = db().cases[id]
      if (!c) throw new ApiError(404, 'case_not_found')
      return { ...c }
    },
    async viewEvidence(id) {
      const c = db().cases[id]
      c.auditViewed = true
      if (c.status === 'open') c.status = 'in_review'
      audit(me().name || 'moderator', 'evidence.viewed', c.number)
      save()
      return { ...c }
    },
    async decide(id, decision, note) {
      await latency()
      const c = db().cases[id]
      c.decision = decision
      c.status = 'closed'
      c.decidedAt = now()
      audit(me().name || 'moderator', `case.${decision}`, `${c.number}${note ? ' · ' + note : ''}`)
      save()
      return { ...c }
    },
    async audit() {
      return [...db().audit]
    },
  },

  admin: {
    async evalRuns() {
      return [...db().evalRuns]
    },
    async aiReports() {
      return []
    },
    async content() {
      return [...db().content]
    },
    async reviewContent(id, status) {
      const d = db()
      const item = d.content.find((c) => c.id === id)
      if (item) {
        item.status = status
        item.approvedBy = status === 'approved' ? me().name || 'Metodist' : undefined
        audit(me().name || 'methodist', `content.${status}`, item.title)
      }
      save()
      return [...d.content]
    },
  },

  billing: {
    async plans(): Promise<Plan[]> {
      return [
        { id: 'free', priceUzs: 0, priceUsd: 0, period: null },
        { id: 'premium_month', priceUzs: 79000, priceUsd: 6.99, period: 'month' },
        { id: 'premium_year', priceUzs: 690000, priceUsd: 59.99, period: 'year' },
      ]
    },
    async entitlements() {
      const ent = entitlementsOf(me().id)
      save()
      return structuredClone(ent)
    },
    async checkout(plan, provider) {
      await latency(1200, 2000)
      const user = me()
      const d = db()
      const ent = entitlementsOf(user.id)
      const prices = await mockApi.billing.plans()
      const price = prices.find((p) => p.id === plan)!
      ent.plan = plan
      ent.provider = provider
      ent.cancelAtPeriodEnd = false
      ent.renewsAt = addDays(new Date(), price.period === 'year' ? 365 : 30).toISOString()
      ent.limits = premiumLimits()
      user.premium = true
      ;(d.payments[user.id] ??= []).unshift({ id: 'pay-' + uid().slice(0, 6), plan, provider, amount: price.priceUzs, currency: 'UZS', status: 'paid', createdAt: now() })
      save()
      return structuredClone(ent)
    },
    async cancel() {
      await latency()
      const ent = entitlementsOf(me().id)
      ent.cancelAtPeriodEnd = true
      save()
      return structuredClone(ent)
    },
    async payments() {
      return [...(db().payments[me().id] ?? [])]
    },
    async useAiMinutes(minutes) {
      const ent = entitlementsOf(me().id)
      ent.usage.aiMinutesToday = Math.round((ent.usage.aiMinutesToday + minutes) * 10) / 10
      save()
      return structuredClone(ent)
    },
    async useLiveCall() {
      const ent = entitlementsOf(me().id)
      ent.usage.liveCallsToday += 1
      save()
      return structuredClone(ent)
    },
  },

  progress: {
    // Mock mode keeps progress only in this browser (the local store is the source of truth).
    async get() {
      return { version: 0, data: null }
    },
    async save(version) {
      return { version: version + 1, data: null }
    },
  },

  notifications: {
    async get() {
      const user = me()
      return { ...(db().notifications[user.id] ??= { push: true, email: false, telegram: false, reminderTime: '19:00', quietStart: user.ageBand === 'teen' ? '22:00' : '23:00', quietEnd: '07:00' }) }
    },
    async update(patch) {
      const user = me()
      const current = await mockApi.notifications.get()
      const next = { ...current, ...patch }
      if (user.ageBand === 'teen') {
        next.quietStart = '22:00'
        next.quietEnd = '07:00'
      }
      db().notifications[user.id] = next
      save()
      return { ...next }
    },
  },
}

