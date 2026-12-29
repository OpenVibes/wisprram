// The offline model files on disk: what ships inside the app, what was downloaded, downloading and deleting packs.
// No Electron imports (paths and fetch are injected).
import { createHash } from 'node:crypto'
import { createWriteStream, existsSync, statSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createGunzip } from 'node:zlib'
import { MODEL_BASE_URL, PACKS, SUPPORT_FILES, type ModelFile } from '@shared/offline-catalog'

/** No data for this long means the connection is gone. */
export const STALL_MS = 30_000

export interface StoreDeps {
  /** read-only files inside the app */
  builtInDir: string
  /** downloads, in the user's app folder */
  dir: string
  fetch?: typeof fetch
}

export class ModelStore {
  constructor(private readonly d: StoreDeps) {}

  /** Path of a model file, or null when it is not on this computer. */
  find(f: ModelFile): string | null {
    for (const dir of [this.d.builtInDir, this.d.dir]) {
      const p = join(dir, f.local)
      if (existsSync(p)) return p
    }
    return null
  }

  hasPack(id: string): boolean {
    return !!PACKS[id] && this.find(PACKS[id]) !== null
  }

  isBuiltIn(id: string): boolean {
    return !!PACKS[id] && existsSync(join(this.d.builtInDir, PACKS[id].local))
  }

  /** Bytes the downloads take on disk. */
  diskBytes(): number {
    let n = 0
    for (const f of [...SUPPORT_FILES, ...Object.values(PACKS)]) {
      try {
        n += statSync(join(this.d.dir, f.local)).size
      } catch {
        /* not downloaded */
      }
    }
    return n
  }

  /** What still has to be downloaded for a pack to work. */
  missing(id: string): ModelFile[] {
    const pack = PACKS[id]
    if (!pack) throw new Error(`Unknown language pack ${id}`)
    return [...SUPPORT_FILES, pack].filter((f) => !this.find(f))
  }

  /** Download everything a pack needs. Each file appears under its final name only after its hash was checked. */
  async install(id: string, onProgress: (fraction: number) => void, signal: AbortSignal): Promise<void> {
    const files = this.missing(id)
    const total = files.reduce((n, f) => n + f.bytes, 0)
    let done = 0
    onProgress(0)
    for (const f of files) {
      const before = done
      await this.download(f, (n) => onProgress(Math.min(1, (before + n) / total)), signal)
      done += f.bytes
    }
    onProgress(1)
  }

  /** Delete a downloaded pack. The ones inside the app stay. */
  async remove(id: string): Promise<void> {
    const pack = PACKS[id]
    if (pack) await rm(join(this.d.dir, pack.local), { force: true })
  }

  private async download(f: ModelFile, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
    await mkdir(this.d.dir, { recursive: true })
    const target = join(this.d.dir, f.local)
    const tmp = `${target}.part`
    const stall = new AbortController()
    let timer = setTimeout(() => stall.abort(), STALL_MS)
    const both = AbortSignal.any([signal, stall.signal])
    const hash = createHash('sha256')
    let n = 0
    const count = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        clearTimeout(timer)
        timer = setTimeout(() => stall.abort(), STALL_MS)
        n += chunk.length
        if (n > f.bytes) return cb(new Error('The download is not the expected file'))
        hash.update(chunk)
        onBytes(n)
        cb(null, chunk)
      }
    })
    try {
      const res = await (this.d.fetch ?? fetch)(MODEL_BASE_URL + f.remote, { signal: both })
      if (!res.ok || !res.body) throw new Error(`The download server answered ${res.status}`)
      await pipeline(Readable.fromWeb(res.body as never), count, createGunzip(), createWriteStream(tmp), { signal: both })
      if (n !== f.bytes || hash.digest('hex') !== f.sha256) throw new Error('The download is damaged. Try again.')
      await rename(tmp, target)
    } catch (err) {
      await rm(tmp, { force: true }).catch(() => undefined)
      if (signal.aborted) throw new Error('Cancelled')
      throw new Error(downloadMessage(err, stall.signal.aborted))
    } finally {
      clearTimeout(timer)
    }
  }
}

function downloadMessage(err: unknown, stalled: boolean): string {
  if (stalled) return 'The download stopped. Check your internet connection and try again.'
  const e = err as { code?: string; cause?: { code?: string }; message?: string }
  const code = e.cause?.code ?? e.code ?? ''
  if (code === 'ENOSPC') return 'There is not enough free space on this computer.'
  if (code.startsWith('Z_')) return 'The download is damaged. Try again.'
  if (err instanceof TypeError || /^(E[A-Z_]+|UND_ERR)/.test(code)) return 'The language could not be downloaded. Check your internet connection and try again.'
  return e.message || 'The language could not be downloaded.'
}
