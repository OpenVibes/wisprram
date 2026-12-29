// Decides where a dictation goes: to the server, or to the model on this computer when the server can't be reached.
// Sits between the recorder and the API client. No Electron imports.
import type { CommandOptions, CommandResult, DictateOptions, DictationResult } from '@shared/api'
import type { ConnectionState } from '@shared/ipc'
import { ApiError, classifyError } from '../url'

/** While the server works on a dictation, ask every so often whether it is still there. */
export const PROBE_EVERY_MS = 3_000
export const PROBE_TIMEOUT_MS = 2_500

export interface RouterDeps {
  server: {
    dictate(audio: Blob, options: DictateOptions, signal?: AbortSignal): Promise<DictationResult>
    command(audio: Blob, options: CommandOptions, signal?: AbortSignal): Promise<CommandResult>
    /** resolves when the server answers, rejects when it doesn't within the time */
    probe(timeoutMs: number): Promise<unknown>
  }
  connection(): ConnectionState
  /** check the connection again, in the background */
  recheck(): void
  offline: {
    readonly ready: boolean
    warm(): void
    dictate(audio: Blob, options: DictateOptions, signal?: AbortSignal): Promise<DictationResult>
  }
  onOffline?(r: DictationResult, options: DictateOptions): void
  log(...a: unknown[]): void
}

/** States in which sending the recording is known to fail. */
const DOWN: ReadonlySet<ConnectionState> = new Set<ConnectionState>(['unreachable', 'unconfigured', 'unpaired', 'unauthorized'])

export class DictationRouter {
  constructor(private readonly d: RouterDeps) {}

  /** The user started speaking: find out now where this will go, and get the offline model ready if it looks bad. */
  recordingStarted(): void {
    this.d.recheck()
    if (this.d.offline.ready && this.d.connection() !== 'connected') this.d.offline.warm()
  }

  async dictate(audio: Blob, options: DictateOptions, signal?: AbortSignal): Promise<DictationResult> {
    if (!this.d.offline.ready) return this.d.server.dictate(audio, options, signal)
    if (DOWN.has(this.d.connection())) {
      this.d.recheck()
      return this.offline(audio, options, signal)
    }
    const gone = new AbortController()
    const stop = this.watch(gone)
    try {
      return await this.d.server.dictate(audio, options, signal ? AbortSignal.any([signal, gone.signal]) : gone.signal)
    } catch (err) {
      if (signal?.aborted || !serverFailed(err, gone.signal.aborted)) throw err
      this.d.log('server failed, using the offline model', err)
      this.d.recheck()
      return this.offline(audio, options, signal)
    } finally {
      stop()
    }
  }

  /** Rewriting a selection needs the server's language model; there is no offline version. */
  command(audio: Blob, options: CommandOptions, signal?: AbortSignal): Promise<CommandResult> {
    return this.d.server.command(audio, options, signal)
  }

  private async offline(audio: Blob, options: DictateOptions, signal?: AbortSignal): Promise<DictationResult> {
    const r = await this.d.offline.dictate(audio, options, signal)
    if (r.text.trim() && !signal?.aborted) this.d.onOffline?.(r, options)
    return r
  }

  /** Aborts `gone` once the server stops answering, instead of waiting for the upload to time out. */
  private watch(gone: AbortController): () => void {
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const next = (delay: number): void => {
      timer = setTimeout(async () => {
        try {
          await this.d.server.probe(PROBE_TIMEOUT_MS)
          if (!stopped) next(PROBE_EVERY_MS)
        } catch (err) {
          // An answer, even an error, means the server is there and may still be working on it.
          if (err instanceof ApiError) return void (stopped || next(PROBE_EVERY_MS))
          if (!stopped) gone.abort()
        }
      }, delay)
    }
    next(0)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }
}

/** Would the same recording do better on this computer? Not when the server understood it and refused it. */
function serverFailed(err: unknown, gone: boolean): boolean {
  if (gone) return true
  const kind = classifyError(err)
  if (kind === 'server') return (err as ApiError).status >= 500 || (err as ApiError).status === 429
  return true
}
