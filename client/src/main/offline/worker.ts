// Worker thread that owns the offline models, so transcribing never blocks the app and a crash stays in here.
// Talks to OfflineRunner (runner.ts) with the messages below, one job at a time.
import { readFile } from 'node:fs/promises'
import { parentPort } from 'node:worker_threads'
import { TinyAsr } from './engine'

export interface JobPack {
  id: string
  path: string
}
export interface JobLanguage {
  /** the code the pack knows */
  code: string
  /** the code the language detector knows */
  detectAs: string
  pack: JobPack
}
export interface WorkerPaths {
  wasm: string
  vad: string
  lid: string
  para: string
}
export interface WorkerJob {
  id: number
  paths: WorkerPaths
  /** one entry: use it. Several: detect which is spoken; the first one wins when it is not clear. */
  languages: JobLanguage[]
  /** absent: only load the models (warm-up) */
  pcm?: Float32Array
}
export type WorkerReply = { id: number; ok: true; text: string; language: string; pack: string; ms: number } | { id: number; ok: false; error: string }

/** Packs kept in memory: enough to switch between two languages without reloading. */
const MAX_LOADED = 2
/** Below this the detector is guessing (very short clips): take the user's first language. */
const SURE = 0.6

let engine: Promise<TinyAsr> | null = null
const loaded = new Map<string, number>()

function getEngine(p: WorkerPaths): Promise<TinyAsr> {
  engine ??= (async () => {
    const [wasm, vad, lid, para] = await Promise.all([p.wasm, p.vad, p.lid, p.para].map((f) => readFile(f)))
    const e = await TinyAsr.create(new Uint8Array(wasm!))
    e.setSupport({ vad: vad!, lid: lid!, para: para! })
    return e
  })()
  engine.catch(() => (engine = null)) // e.g. a file was missing: try again next time
  return engine
}

async function getModel(e: TinyAsr, pack: JobPack): Promise<number> {
  const hit = loaded.get(pack.path)
  if (hit !== undefined) {
    loaded.delete(pack.path) // re-insert: most recently used last
    loaded.set(pack.path, hit)
    return hit
  }
  const bytes = await readFile(pack.path)
  while (loaded.size >= MAX_LOADED) {
    const [oldest, m] = loaded.entries().next().value!
    e.unload(m)
    loaded.delete(oldest)
  }
  const m = e.load(bytes)
  loaded.set(pack.path, m)
  return m
}

async function run(job: WorkerJob): Promise<WorkerReply> {
  const t0 = performance.now()
  const e = await getEngine(job.paths)
  let lang = job.languages[0]
  if (!lang) throw new Error('No offline language is installed')
  if (job.pcm && job.languages.length > 1) {
    const heard = e.detect(job.pcm, [...new Set(job.languages.map((l) => l.detectAs))])
    if (heard && heard.p >= SURE) lang = job.languages.find((l) => l.detectAs === heard.lang) ?? lang
  }
  const model = await getModel(e, lang.pack)
  const text = job.pcm ? e.transcribe(model, job.pcm, lang.code) : ''
  return { id: job.id, ok: true, text, language: lang.code, pack: lang.pack.id, ms: Math.round(performance.now() - t0) }
}

let queue: Promise<void> = Promise.resolve()
parentPort?.on('message', (job: WorkerJob) => {
  queue = queue.then(async () => {
    let reply: WorkerReply
    try {
      reply = await run(job)
    } catch (err) {
      reply = { id: job.id, ok: false, error: err instanceof Error ? err.message : String(err) }
    }
    parentPort!.postMessage(reply)
  })
})
