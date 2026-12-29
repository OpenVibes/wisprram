// Offline dictation: which languages are on this computer, installing more, and turning a recording into a
// DictationResult without the server. No Electron imports (injected), so it is testable.
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { DictateOptions, DictationResult } from '@shared/api'
import type { OfflineLanguage, OfflineStatus } from '@shared/ipc'
import type { ClientSettings } from '@shared/settings'
import { OFFLINE_LANGUAGES, PACKS, SUPPORT_FILES, type CatalogLanguage } from '@shared/offline-catalog'
import { cleanOffline } from './rules'
import type { Job, JobResult } from './runner'
import type { ModelStore } from './store'
import type { JobLanguage, WorkerPaths } from './worker'

export const SAMPLE_RATE = 16_000

export interface OfflineDeps {
  getSettings(): ClientSettings
  setLanguages(codes: string[]): void
  store: ModelStore
  /** tinyasr.wasm */
  wasm: string
  runner: { run(job: Job): Promise<JobResult>; stop(): void }
  /** recording (webm/opus, wav…) → 16 kHz mono samples */
  decode(audio: ArrayBuffer, mimeType: string): Promise<Float32Array>
  onStatus(s: OfflineStatus): void
  log(...a: unknown[]): void
}

/** An offline problem the user can do something about; the message fits the pill. */
export class OfflineError extends Error {
  override name = 'OfflineError'
}

interface Download {
  pack: string
  progress: number
  abort: AbortController
}

const byCode = new Map(OFFLINE_LANGUAGES.map((l) => [l.code, l]))
/** "zh-Hans" → "zh", "sr_latn" → "sr" */
const base = (code: string): string => code.split(/[-_]/)[0]!.toLowerCase()
/** The language detector tells the two Kurdish languages apart; other variants sound the same to it. */
const detectCode = (code: string): string => (code.startsWith('ku-') ? code : base(code))

export class OfflineService {
  private downloads = new Map<string, Download>()
  private errors = new Map<string, string>()
  private lastSent = 0

  constructor(private readonly d: OfflineDeps) {}

  // ---- state -------------------------------------------------------------------------------------
  /** The user's offline languages, in their order; unknown codes are dropped. */
  private chosen(): CatalogLanguage[] {
    const raw = this.d.getSettings().offlineLanguages
    const codes = Array.isArray(raw) ? raw : ['en']
    return [...new Set(codes)].map((c) => byCode.get(c)).filter((l): l is CatalogLanguage => !!l)
  }

  private usable(l: CatalogLanguage): boolean {
    return this.d.store.missing(l.pack).length === 0
  }

  private engineThere(): boolean {
    return existsSync(this.d.wasm)
  }

  /** Switched on, and at least one language is installed. */
  get ready(): boolean {
    return this.d.getSettings().offlineFallback !== false && this.engineThere() && this.chosen().some((l) => this.usable(l))
  }

  status(): OfflineStatus {
    const chosen = new Set(this.chosen().map((l) => l.code))
    const languages = OFFLINE_LANGUAGES.map((l): OfflineLanguage => {
      const missing = this.d.store.missing(l.pack)
      const out: OfflineLanguage = {
        code: l.code,
        name: l.name,
        chosen: chosen.has(l.code),
        installed: missing.length === 0,
        builtIn: this.d.store.isBuiltIn(l.pack),
        downloadBytes: missing.reduce((n, f) => n + f.bytes, 0)
      }
      const dl = this.downloads.get(l.code)
      if (dl) out.progress = dl.progress
      const err = this.errors.get(l.code)
      if (err) out.error = err
      return out
    })
    return { supported: this.engineThere(), ready: this.ready, diskBytes: this.d.store.diskBytes(), languages }
  }

  /** Tell the windows. Progress is limited to a few updates a second. */
  private emit(progressOnly = false): void {
    const now = Date.now()
    if (progressOnly && now - this.lastSent < 200) return
    this.lastSent = now
    this.d.onStatus(this.status())
  }

  /** Settings changed elsewhere. */
  changed(): void {
    if (!this.ready) this.d.runner.stop()
    this.emit()
  }

  // ---- languages ---------------------------------------------------------------------------------
  /** Add a language: downloads its pack when it isn't here yet. Resolves when it works. */
  async install(code: string): Promise<void> {
    const lang = byCode.get(code)
    if (!lang) throw new Error('Unknown language')
    if (this.downloads.has(code)) return
    this.errors.delete(code)
    if (!this.usable(lang)) {
      if ([...this.downloads.values()].some((x) => x.pack === lang.pack)) throw new Error(`${lang.name} shares a download that is already running. Try again when it is done.`)
      const dl: Download = { pack: lang.pack, progress: 0, abort: new AbortController() }
      this.downloads.set(code, dl)
      this.emit()
      try {
        await this.d.store.install(
          lang.pack,
          (f) => {
            dl.progress = f
            this.emit(true)
          },
          dl.abort.signal
        )
        this.d.log('offline language installed', code, lang.pack)
      } catch (err) {
        if (dl.abort.signal.aborted) return
        const m = err instanceof Error ? err.message : String(err)
        this.errors.set(code, m)
        this.d.log('offline language failed', code, m)
        throw new Error(m)
      } finally {
        this.downloads.delete(code)
        this.emit()
      }
    }
    const now = this.chosen().map((l) => l.code)
    if (!now.includes(code)) this.d.setLanguages([...now, code])
    this.emit()
  }

  cancel(code: string): void {
    this.downloads.get(code)?.abort.abort()
  }

  /** Take a language off the list, and its pack off the disk unless another chosen language needs it. */
  async remove(code: string): Promise<void> {
    const lang = byCode.get(code)
    if (!lang) throw new Error('Unknown language')
    this.cancel(code)
    this.errors.delete(code)
    const rest = this.chosen().filter((l) => l.code !== code)
    this.d.setLanguages(rest.map((l) => l.code))
    if (!this.d.store.isBuiltIn(lang.pack) && !rest.some((l) => l.pack === lang.pack)) {
      this.d.runner.stop() // it may hold the pack in memory
      await this.d.store.remove(lang.pack)
    }
    this.emit()
  }

  // ---- dictation ---------------------------------------------------------------------------------
  /** The languages to listen for. Throws an OfflineError that names what is missing. */
  private languagesFor(setting: string): JobLanguage[] {
    const here = (l: CatalogLanguage): boolean => this.usable(l)
    let list: CatalogLanguage[]
    if (!setting || setting === 'auto') {
      list = this.chosen().filter(here)
    } else {
      // The server's setting is a plain code ("zh"); the packs may know variants ("zh-Hans"). The user's own come first.
      const match = [...this.chosen(), ...OFFLINE_LANGUAGES].filter((l) => l.code === setting || base(l.code) === base(setting))
      const found = match.find(here)
      if (!found) throw new OfflineError(match[0] ? `${match[0].name} isn't on this ${thisComputer()} yet` : "This language isn't available offline")
      list = [found]
    }
    if (!list.length) throw new OfflineError('No offline language installed')
    return list.map((l) => ({ code: l.code, detectAs: detectCode(l.code), pack: { id: l.pack, path: this.d.store.find(PACKS[l.pack]!)! } }))
  }

  private paths(): WorkerPaths {
    const [vad, lid, para] = SUPPORT_FILES.map((f) => this.d.store.find(f)!)
    return { wasm: this.d.wasm, vad: vad!, lid: lid!, para: para! }
  }

  /** Load the models while the user is still speaking. */
  warm(): void {
    if (!this.ready) return
    try {
      void this.d.runner.run({ paths: this.paths(), languages: this.languagesFor(this.d.getSettings().language) }).catch((err) => this.d.log('offline warm-up failed', err))
    } catch {
      /* the language isn't installed: dictating will say so */
    }
  }

  async dictate(audio: Blob, options: DictateOptions, signal?: AbortSignal): Promise<DictationResult> {
    const t0 = performance.now()
    const languages = this.languagesFor(options.language ?? 'auto')
    const pcm = await this.d.decode(await audio.arrayBuffer(), audio.type)
    signal?.throwIfAborted()
    const decodeMs = Math.round(performance.now() - t0)
    const audioMs = Math.round((pcm.length / SAMPLE_RATE) * 1000)
    const r = await this.d.runner.run({ paths: this.paths(), languages, pcm })
    signal?.throwIfAborted()
    const cleanup = options.cleanup ?? 'full'
    const style = options.style ?? 'casual'
    const { text, used } = cleanOffline(r.text, r.language, cleanup, style)
    const total = Math.round(performance.now() - t0)
    this.d.log('offline dictation', r.language, `${audioMs} ms of audio in ${total} ms`)
    return {
      id: `local-${randomUUID()}`,
      raw_text: r.text,
      text,
      language: r.language,
      audio_ms: audioMs,
      word_count: text ? text.split(/\s+/).length : 0,
      timings: { decode_ms: decodeMs, stt_ms: r.ms, llm_ms: 0, total_ms: total },
      applied_snippets: [],
      cleanup_used: used,
      stt_model: `tinyasr ${r.pack}`,
      cleanup,
      style,
      has_audio: false,
      offline: true
    }
  }
}

const thisComputer = (): string => (process.platform === 'darwin' ? 'Mac' : 'computer')

export function offlinePaths(resources: string, userData: string): { wasm: string; builtInDir: string; dir: string } {
  const builtInDir = join(resources, 'offline')
  return { wasm: join(builtInDir, 'tinyasr.wasm'), builtInDir, dir: join(userData, 'offline-models') }
}
