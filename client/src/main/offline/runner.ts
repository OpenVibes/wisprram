// Owns the worker thread: starts it on first use, answers one promise per job, and lets it go when idle
// (the models take about 110 MB while loaded). No Electron imports.
import { Worker } from 'node:worker_threads'
import type { WorkerJob, WorkerReply } from './worker'

export const IDLE_UNLOAD_MS = 5 * 60_000
export const JOB_TIMEOUT_MS = 120_000

export type Job = Omit<WorkerJob, 'id'>
export type JobResult = Omit<Extract<WorkerReply, { ok: true }>, 'id' | 'ok'>

/** The part of worker_threads.Worker used here (injectable for tests). */
export interface WorkerLike {
  postMessage(v: unknown, transfer?: readonly ArrayBuffer[]): void
  on(ev: 'message' | 'error' | 'exit', cb: (v: never) => void): unknown
  terminate(): Promise<number>
  unref(): void
}

interface Pending {
  resolve(r: JobResult): void
  reject(e: Error): void
  timer: ReturnType<typeof setTimeout>
}

export class OfflineRunner {
  private worker: WorkerLike | null = null
  private pending = new Map<number, Pending>()
  private seq = 0
  private idle: ReturnType<typeof setTimeout> | null = null

  constructor(private readonly spawn: () => WorkerLike) {}

  static fromFile(file: string): OfflineRunner {
    return new OfflineRunner(() => new Worker(file) as unknown as WorkerLike)
  }

  get running(): boolean {
    return this.worker !== null
  }

  run(job: Job): Promise<JobResult> {
    const w = (this.worker ??= this.start())
    const id = ++this.seq
    if (this.idle) clearTimeout(this.idle)
    return new Promise<JobResult>((resolve, reject) => {
      const timer = setTimeout(() => this.crash(w, new Error('The offline model took too long')), JOB_TIMEOUT_MS)
      this.pending.set(id, { resolve, reject, timer })
      w.postMessage({ ...job, id }, job.pcm ? [job.pcm.buffer as ArrayBuffer] : [])
    })
  }

  /** Free the memory now (also used when a pack is deleted while it may be loaded). */
  stop(): void {
    if (this.worker) this.crash(this.worker, new Error('The offline model was stopped'))
  }

  private start(): WorkerLike {
    const w = this.spawn()
    w.unref() // never keeps the app alive
    w.on('message', ((r: WorkerReply) => {
      const p = this.pending.get(r.id)
      if (!p) return
      this.pending.delete(r.id)
      clearTimeout(p.timer)
      if (r.ok) p.resolve({ text: r.text, language: r.language, pack: r.pack, ms: r.ms })
      else p.reject(new Error(r.error))
      if (!this.pending.size) this.armIdle()
    }) as never)
    w.on('error', ((e: Error) => this.crash(w, e)) as never)
    w.on('exit', (() => this.crash(w, new Error('The offline model stopped unexpectedly'))) as never)
    return w
  }

  private armIdle(): void {
    if (this.idle) clearTimeout(this.idle)
    this.idle = setTimeout(() => this.stop(), IDLE_UNLOAD_MS)
    this.idle.unref?.()
  }

  /** Drop the worker and fail whatever it was doing. The next job starts a fresh one. */
  private crash(w: WorkerLike, err: Error): void {
    if (this.worker !== w) return
    this.worker = null
    if (this.idle) clearTimeout(this.idle)
    this.idle = null
    const waiting = [...this.pending.values()]
    this.pending.clear()
    for (const p of waiting) {
      clearTimeout(p.timer)
      p.reject(err)
    }
    void w.terminate().catch(() => undefined)
  }
}
