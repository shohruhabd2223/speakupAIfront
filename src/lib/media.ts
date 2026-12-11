/** Audio helpers: recording, local clip storage (IndexedDB), WAV encoding, speech synthesis and recognition. */

const DB_NAME = 'speakup-voice-v2'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('clips')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}

/** Stores (blob given) or reads (no blob) a recording. Recordings stay on this device. */
export async function clip(key: string, blob?: Blob): Promise<Blob | undefined> {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('clips', blob ? 'readwrite' : 'readonly')
      const store = tx.objectStore('clips')
      const req = blob ? store.put(blob, key) : store.get(key)
      tx.oncomplete = () => resolve(blob ? blob : (req.result as Blob | undefined))
      tx.onabort = () => reject(tx.error)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window

export interface Recording {
  stop(): Promise<Blob>
  cancel(): void
  stream: MediaStream
}

export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  const recorder = new MediaRecorder(stream)
  const parts: Blob[] = []
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data)
  recorder.start()
  const release = () => stream.getTracks().forEach((t) => t.stop())
  return {
    stream,
    stop: () =>
      new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          release()
          resolve(new Blob(parts, { type: recorder.mimeType || 'audio/webm' }))
        }
        if (recorder.state === 'recording') recorder.stop()
        else {
          release()
          resolve(new Blob(parts, { type: recorder.mimeType || 'audio/webm' }))
        }
      }),
    cancel: () => {
      recorder.onstop = null
      if (recorder.state === 'recording') recorder.stop()
      release()
    },
  }
}

/** Measures input level 0..1 for a live meter. Returns a stop function. */
export function levelMeter(stream: MediaStream, onLevel: (level: number) => void): () => void {
  const Ctx = window.AudioContext
  if (!Ctx) return () => {}
  const ac = new Ctx()
  const source = ac.createMediaStreamSource(stream)
  const analyser = ac.createAnalyser()
  analyser.fftSize = 512
  source.connect(analyser)
  const data = new Uint8Array(analyser.fftSize)
  let raf = 0
  const tick = () => {
    analyser.getByteTimeDomainData(data)
    let sum = 0
    for (const v of data) sum += ((v - 128) / 128) ** 2
    onLevel(Math.min(1, Math.sqrt(sum / data.length) * 4))
    raf = requestAnimationFrame(tick)
  }
  tick()
  return () => {
    cancelAnimationFrame(raf)
    source.disconnect()
    void ac.close()
  }
}

/** Converts a recording into 16-bit mono PCM WAV (what the backend STT expects). */
export async function toWav(blob: Blob, rate = 16000): Promise<Blob> {
  const ac = new AudioContext()
  let buffer: AudioBuffer
  try {
    buffer = await ac.decodeAudioData(await blob.arrayBuffer())
  } finally {
    await ac.close()
  }
  const n = Math.ceil(buffer.duration * rate)
  const oc = new OfflineAudioContext(1, n, rate)
  const src = oc.createBufferSource()
  src.buffer = buffer
  src.connect(oc.destination)
  src.start()
  const samples = (await oc.startRendering()).getChannelData(0)
  const bytes = new ArrayBuffer(44 + 2 * n)
  const d = new DataView(bytes)
  const str = (offset: number, s: string) => [...s].forEach((c, i) => d.setUint8(offset + i, c.charCodeAt(0)))
  str(0, 'RIFF'); d.setUint32(4, 36 + 2 * n, true); str(8, 'WAVE'); str(12, 'fmt ')
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, rate, true)
  d.setUint32(28, 2 * rate, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, 2 * n, true)
  for (let i = 0; i < n; i++) d.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, samples[i])) * 32767, true)
  return new Blob([bytes], { type: 'audio/wav' })
}

/* ---------- Speech synthesis (examiner / tutor voice) ---------- */

// Utterances are kept referenced while they play: Chrome may cut a speech short when its
// utterance object is garbage-collected, and then onend never fires.
let speaking: SpeechSynthesisUtterance[] = []
let speakSeq = 0
let keepAlive = 0

function englishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => /^en(-|_)(GB|US)/i.test(v.lang))
  // Voices installed on the device first: online voices stop after ~15 seconds in Chrome.
  return voices.find((v) => v.localService && /GB/i.test(v.lang)) ?? voices.find((v) => v.localService) ?? voices[0]
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.getVoices() // starts loading the voice list early
}

/** Splits text into sentence-sized pieces (long single utterances get cut off in some browsers). */
export function speechChunks(text: string, max = 180): string[] {
  const out: string[] = []
  for (const sentence of text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/)) {
    let rest = sentence
    while (rest.length > max) {
      const cut = Math.max(rest.lastIndexOf(', ', max), rest.lastIndexOf(' ', max))
      const at = cut > max / 3 ? cut + 1 : max
      out.push(rest.slice(0, at).trim())
      rest = rest.slice(at).trim()
    }
    if (!rest) continue
    const last = out[out.length - 1]
    // Short sentences are joined, so there are fewer pauses between pieces.
    if (last && last.length + rest.length + 1 <= max) out[out.length - 1] = `${last} ${rest}`
    else out.push(rest)
  }
  return out.filter(Boolean)
}

export function speak(text: string, opts: { rate?: number; onEnd?: () => void } = {}): boolean {
  if (!('speechSynthesis' in window)) return false
  const synth = window.speechSynthesis
  const seq = ++speakSeq
  synth.cancel()
  window.clearInterval(keepAlive)
  let ended = false
  const finish = () => {
    if (ended) return
    ended = true
    if (seq === speakSeq) window.clearInterval(keepAlive)
    opts.onEnd?.()
  }
  const parts = speechChunks(text)
  if (!parts.length) {
    finish()
    return true
  }
  const voice = englishVoice()
  speaking = parts.map((part, i) => {
    const u = new SpeechSynthesisUtterance(part)
    u.lang = voice?.lang ?? 'en-GB'
    u.rate = opts.rate ?? 1
    if (voice) u.voice = voice
    if (i === parts.length - 1) u.onend = finish
    u.onerror = finish
    return u
  })
  // speak() right after cancel() can swallow the first words in Chrome, so start on the next tick.
  const queue = speaking
  window.setTimeout(() => {
    if (seq !== speakSeq) return finish()
    queue.forEach((u) => synth.speak(u))
    if (!voice?.localService) {
      // Online voices pause themselves after ~15 s; a pause/resume nudge keeps them going.
      keepAlive = window.setInterval(() => {
        if (!synth.speaking) return window.clearInterval(keepAlive)
        synth.pause()
        synth.resume()
      }, 10_000)
    }
  }, 50)
  return true
}

export function stopSpeaking() {
  speakSeq++
  window.clearInterval(keepAlive)
  speaking = []
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

/* ---------- Speech recognition (browser STT, used until a server STT model is connected) ---------- */

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }>
}
interface BrowserRecognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: RecognitionResultEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

function recognitionCtor(): (new () => BrowserRecognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export const canRecognise = () => typeof window !== 'undefined' && !!recognitionCtor()

export interface Listener {
  stop(): void
}

/** Streams interim/final English transcripts. */
export function listen(handlers: {
  onText: (text: string, final: boolean) => void
  onEnd?: () => void
  onError?: (code: string) => void
  continuous?: boolean
}): Listener | null {
  const Ctor = recognitionCtor()
  if (!Ctor) return null
  const rec = new Ctor()
  rec.lang = 'en-US'
  rec.interimResults = true
  rec.continuous = handlers.continuous ?? false
  rec.maxAlternatives = 3
  rec.onresult = (e) => {
    let text = ''
    let final = false
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript
      final = e.results[i].isFinal
    }
    handlers.onText(text.trim(), final)
  }
  rec.onerror = (e) => handlers.onError?.(e.error)
  rec.onend = () => handlers.onEnd?.()
  try {
    rec.start()
  } catch {
    return null
  }
  return { stop: () => rec.stop() }
}
