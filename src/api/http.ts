import { useSession } from '@/store/session'
import { uid } from '@/lib/core'
import { ApiError, type MatchEvent, type SpeakUpApi } from './contract'
import type { Session } from './types'

/**
 * Live adapter for the Django backend: REST via DRF (/api/v1/) and WebSocket via Django Channels (/ws/).
 * Endpoints follow TZ §17. Request/response bodies are snake_case on the wire.
 */

const BASE = import.meta.env.VITE_API_BASE || '/api/v1'
const WS_BASE = import.meta.env.VITE_WS_BASE || '/ws'

const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())
const toCamel = (s: string) => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())

function convert(value: unknown, fn: (s: string) => string): unknown {
  if (Array.isArray(value)) return value.map((v) => convert(v, fn))
  if (value && typeof value === 'object' && !(value instanceof Blob) && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [fn(k), convert(v, fn)]))
  }
  return value
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  form?: FormData
  idempotent?: boolean
  /** Send and return JSON as is (no snake_case/camelCase conversion), e.g. the progress document. */
  raw?: boolean
}

let refreshing: Promise<boolean> | null = null

async function refresh(): Promise<boolean> {
  const session = useSession.getState().session
  if (!session?.refresh) return false
  refreshing ??= fetch(`${BASE}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: session.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false
      const data = (await r.json()) as { access: string; refresh?: string }
      useSession.getState().setTokens(data.access, data.refresh ?? session.refresh)
      return true
    })
    .catch(() => false)
    .finally(() => (refreshing = null))
  return refreshing
}

async function request<T>(path: string, options: RequestOptions = {}, retry = true): Promise<T> {
  const session = useSession.getState().session
  const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Language': document.documentElement.lang || 'uz' }
  if (session?.access) headers.Authorization = `Bearer ${session.access}`
  if (options.idempotent) headers['Idempotency-Key'] = uid()
  let body: BodyInit | undefined
  if (options.form) body = options.form
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.raw ? options.body : convert(options.body, toSnake))
  }
  let response: Response
  try {
    response = await fetch(BASE + path, { method: options.method ?? (body ? 'POST' : 'GET'), headers, body })
  } catch {
    throw new ApiError(0, 'network')
  }
  if (response.status === 401 && session?.access) {
    if (retry && (await refresh())) return request<T>(path, options, false)
    // Refresh token expired or revoked: sign out so the app returns to the welcome page.
    useSession.getState().setSession(null)
  }
  if (!response.ok) {
    // RFC 7807 problem+json
    const problem = (await response.json().catch(() => ({}))) as { type?: string; title?: string; detail?: string; code?: string }
    const error = new ApiError(response.status, problem.code || problem.type || String(response.status), problem.detail || problem.title)
    ;(error as ApiError & { body?: unknown }).body = options.raw ? problem : convert(problem, toCamel)
    throw error
  }
  if (response.status === 204) return undefined as T
  const json = await response.json()
  return (options.raw ? json : convert(json, toCamel)) as T
}

const get = <T>(p: string) => request<T>(p)
const post = <T>(p: string, body?: unknown, idempotent = false) => request<T>(p, { method: 'POST', body: body ?? {}, idempotent })
const put = <T>(p: string, body: unknown) => request<T>(p, { method: 'PUT', body })
const del = <T>(p: string) => request<T>(p, { method: 'DELETE' })

/** Refreshes the access token when it expires within a minute (WebSocket auth uses it once, on connect). */
async function freshAccess(): Promise<string> {
  const access = useSession.getState().session?.access ?? ''
  try {
    const payload = JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number }
    if (payload.exp && payload.exp * 1000 - Date.now() < 60_000) await refresh()
  } catch {
    /* not a JWT: let the server decide */
  }
  return useSession.getState().session?.access ?? ''
}

function wsUrl(path: string) {
  const token = useSession.getState().session?.access ?? ''
  // VITE_WS_BASE may be a full address (backend on another domain), otherwise this site's own
  const base = /^wss?:\/\//.test(WS_BASE) ? WS_BASE : location.origin.replace(/^http/, 'ws') + WS_BASE
  return `${base}${path}?token=${encodeURIComponent(token)}`
}

export const httpApi: SpeakUpApi = {
  mode: 'live',
  config: () => get('/config/'),
  speech: {
    transcribe: (audio) => {
      const form = new FormData()
      form.append('audio', audio, 'speech.wav')
      return request('/speech/transcribe/', { method: 'POST', form })
    },
  },
  ai: {
    report: (input) => post('/ai/reports/', input),
  },
  auth: {
    requestOtp: (destination, channel) => post('/auth/otp/request/', { destination, channel }),
    verifyOtp: (requestId, code) => post<Session>('/auth/otp/verify/', { requestId, code }),
    social: (provider) => post<Session>('/auth/social/', { provider }),
    logout: () => post('/auth/logout/', { refresh: useSession.getState().session?.refresh }),
  },
  profile: {
    get: () => get('/profile/'),
    update: (patch) => put('/profile/', patch),
    remove: () => del('/profile/'),
    // Demo role switch; the server allows it only in development (ALLOW_ROLE_SWITCH).
    setRole: (role) => post('/dev/role/', { role }),
    setTrust: (level) => post('/dev/trust/', { level }),
  },
  age: {
    start: (method) => post('/age-verification/start/', { method }),
    complete: (id) => get(`/age-verification/${id}/`),
  },
  consents: {
    list: () => get('/consents/'),
    set: (type, granted) => (granted ? post('/consents/', { type }) : del(`/consents/${type}/`)),
  },
  placement: {
    submit: (answers) => post('/placement/submit/', { answers }),
  },
  lessons: {
    get: (track, id) => get(`/lessons/${track}-${id}/`),
    check: (track, id, choice) => post('/attempts/', { lessonId: `${track}-${id}`, choice }),
  },
  tutor: {
    // The streaming voice channel is /ws/ai-tutor/?scenario=…; this REST fallback serves text turns.
    reply: (input) => post('/ai-tutor/turns/', { scenarioId: input.scenarioId, text: input.text, history: input.history.slice(-12) }),
  },
  pronunciation: {
    score: ({ target, heard, audio }) => {
      const form = new FormData()
      form.append('target', target)
      if (heard) form.append('heard', heard)
      if (audio) form.append('audio', audio, 'answer.wav')
      return request('/pronunciation/score/', { method: 'POST', form })
    },
  },
  review: {
    evaluate: (req) => {
      const form = new FormData()
      form.append('payload', JSON.stringify(convert({ ...req, tasks: req.tasks.map(({ audio: _audio, ...rest }) => rest) }, toSnake)))
      req.tasks.forEach((task, i) => task.audio && form.append(`audio_${i}`, task.audio, `part-${i + 1}.wav`))
      return request(req.skill === 'writing' ? '/writing/evaluate/' : '/mocks/', { method: 'POST', form })
    },
  },
  match: {
    connect(options, onEvent) {
      let socket: WebSocket | null = null
      let closedByClient = false
      let failed = false
      void freshAccess().then(() => {
        if (closedByClient) return
        const ws = new WebSocket(wsUrl('/match/'))
        socket = ws
        ws.onopen = () => ws.send(JSON.stringify({ type: 'join', ...(convert(options, toSnake) as object) }))
        ws.onmessage = (e) => {
          let event: MatchEvent
          try {
            const raw = JSON.parse(String(e.data)) as { type: string; data?: unknown }
            // WebRTC payloads are passed through unchanged; everything else is camelCased.
            event = (raw.type === 'signal' ? raw : convert(raw, toCamel)) as MatchEvent
          } catch {
            return
          }
          onEvent(event)
        }
        const fail = (code: string) => {
          if (closedByClient || failed) return
          failed = true
          onEvent({ type: 'error', code })
        }
        ws.onerror = () => fail('socket')
        ws.onclose = (e) => {
          if (e.code !== 1000) fail(e.code === 4401 ? 'not_authenticated' : 'socket')
        }
      })
      return {
        close: () => {
          closedByClient = true
          socket?.close(1000)
        },
        send: (message) => {
          if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
        },
      }
    },
    rate: (callId, rating) => post(`/calls/${callId}/rating/`, { rating }),
  },
  safety: {
    report: (input) => post('/reports/', input, true),
    reports: () => get('/reports/'),
    block: (userId, name) => post('/blocks/', { userId, name }),
    unblock: (userId) => del(`/blocks/${userId}/`),
    blocks: () => get('/blocks/'),
    restrictions: () => get('/restrictions/'),
    appeal: (caseNumber, text) => post('/appeals/', { caseNumber, text }),
    appeals: () => get('/appeals/'),
  },
  moderation: {
    queue: () => get('/mod/queue/'),
    get: (id) => get(`/mod/cases/${id}/`),
    viewEvidence: (id) => get(`/mod/cases/${id}/evidence/`),
    decide: (id, decision, note) => post(`/mod/cases/${id}/decision/`, { decision, note }),
    audit: () => get('/admin/audit/'),
  },
  admin: {
    evalRuns: () => get('/admin/eval-runs/'),
    aiReports: () => get('/admin/ai-reports/'),
    content: () => get('/content/lessons/'),
    reviewContent: (id, status) => post(`/content/lessons/${id}/review/`, { status }),
  },
  billing: {
    plans: () => get('/plans/'),
    entitlements: () => get('/entitlements/'),
    checkout: (plan, provider) => post('/payments/', { plan, provider }, true),
    cancel: () => post('/subscriptions/cancel/', {}, true),
    payments: () => get('/payments/'),
    useAiMinutes: (minutes) => post('/usage/ai-minutes/', { minutes }),
    useLiveCall: () => post('/usage/live-calls/'),
  },
  progress: {
    get: () => request('/progress/', { raw: true }).then((d) => {
      const doc = d as { version: number; updated_at?: string | null; data: Record<string, unknown> | null }
      return { version: doc.version, updatedAt: doc.updated_at, data: doc.data }
    }),
    save: (version, data) => request('/progress/', { method: 'PUT', body: { version, data }, raw: true }).then((d) => {
      const doc = d as { version: number; updated_at?: string | null; data: Record<string, unknown> | null }
      return { version: doc.version, updatedAt: doc.updated_at, data: doc.data }
    }),
  },
  notifications: {
    get: () => get('/notifications/settings/'),
    update: (patch) => put('/notifications/settings/', patch),
  },
}
