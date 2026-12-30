import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const body = (s: string): Buffer => gzipSync(Buffer.from(s.repeat(5000)))
const entry = (name: string) => {
  const gz = body(name)
  return { remote: `${name}.gz`, local: name, bytes: gz.length, sha256: createHash('sha256').update(gz).digest('hex') }
}
vi.mock('@shared/offline-catalog', () => ({ MODEL_BASE_URL: 'https://models.test/', SUPPORT_FILES: [entry('vad')], PACKS: { hi: entry('hi.tzf'), en: entry('en.tzf') } }))
const { ModelStore } = await import('./store')

let dirs: { builtInDir: string; dir: string }
beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'wr-store-'))
  dirs = { builtInDir: join(root, 'app'), dir: join(root, 'user', 'offline-models') }
  mkdirSync(dirs.builtInDir)
})
const serve = (change: (b: Buffer, url: string) => Buffer | Response = (b) => b) =>
  vi.fn(async (url: unknown) => {
    const r = change(body(String(url).split('/').pop()!.replace(/\.gz$/, '')), String(url))
    return r instanceof Response ? r : new Response(new Uint8Array(r))
  }) as unknown as typeof fetch
const never = new AbortController().signal

describe('ModelStore', () => {
  it('downloads what is missing, unpacks it and reports progress up to 1', async () => {
    const fetchImpl = serve()
    const s = new ModelStore({ ...dirs, fetch: fetchImpl })
    const seen: number[] = []
    expect(s.missing('hi').map((f) => f.local)).toEqual(['vad', 'hi.tzf'])
    await s.install('hi', (f) => seen.push(f), never)
    expect(readFileSync(join(dirs.dir, 'hi.tzf'), 'utf8')).toBe('hi.tzf'.repeat(5000))
    expect(s.missing('hi')).toEqual([])
    expect(seen[0]).toBe(0)
    expect(seen.at(-1)).toBe(1)
    expect([...seen].sort((a, b) => a - b)).toEqual(seen)
    await s.install('en', () => undefined, never)
    expect((fetchImpl as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(['https://models.test/vad.gz', 'https://models.test/hi.tzf.gz', 'https://models.test/en.tzf.gz']) // vad only once
  })

  it('uses what ships inside the app and never deletes it', async () => {
    writeFileSync(join(dirs.builtInDir, 'vad'), 'x')
    writeFileSync(join(dirs.builtInDir, 'en.tzf'), 'x')
    const s = new ModelStore(dirs)
    expect(s.missing('en')).toEqual([])
    expect(s.isBuiltIn('en')).toBe(true)
    await s.remove('en')
    expect(s.hasPack('en')).toBe(true)
    expect(s.diskBytes()).toBe(0)
  })

  it.each([
    ['a changed file', (b: Buffer) => { const c = Buffer.from(b); c[c.length - 5]! ^= 1; return c }, /damaged/],
    ['a cut off file', (b: Buffer) => b.subarray(0, b.length - 20), /damaged/],
    ['a longer file', (b: Buffer) => Buffer.concat([b, b]), /not the expected file|damaged/],
    ['an error page', () => new Response('no', { status: 404 }), /answered 404/]
  ])('refuses %s and leaves nothing behind', async (_n, change, message) => {
    const s = new ModelStore({ ...dirs, fetch: serve(change as never) })
    await expect(s.install('hi', () => undefined, never)).rejects.toThrow(message)
    expect(s.hasPack('hi')).toBe(false)
    expect(readdirSync(dirs.dir)).toEqual([])
  })

  it('says it plainly when there is no internet', async () => {
    const s = new ModelStore({ ...dirs, fetch: (async () => { throw new TypeError('fetch failed') }) as never })
    await expect(s.install('hi', () => undefined, never)).rejects.toThrow('Check your internet connection')
  })

  it('can be cancelled', async () => {
    const stop = new AbortController()
    const s = new ModelStore({ ...dirs, fetch: serve() })
    await expect(s.install('hi', () => stop.abort(), stop.signal)).rejects.toThrow('Cancelled')
    expect(existsSync(join(dirs.dir, 'hi.tzf'))).toBe(false)
  })
})
