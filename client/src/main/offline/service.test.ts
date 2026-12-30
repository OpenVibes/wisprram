import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { OfflineStatus } from '@shared/ipc'
import { OFFLINE_LANGUAGES, PACKS, SUPPORT_FILES } from '@shared/offline-catalog'
import { defaultSettings, type ClientSettings } from '@shared/settings'
import type { Job, JobResult } from './runner'
import { OfflineService } from './service'
import type { ModelStore } from './store'

function make(over: Partial<ClientSettings> = {}, onDisk = ['en-es-it-pt']) {
  let settings: ClientSettings = { ...defaultSettings('darwin'), ...over }
  const disk = new Set(onDisk)
  const wasm = join(mkdtempSync(join(tmpdir(), 'wr-svc-')), 'tinyasr.wasm')
  writeFileSync(wasm, 'x')
  const store = {
    missing: (id: string) => (disk.has(id) ? [] : [PACKS[id]!]),
    isBuiltIn: (id: string) => id === 'en-es-it-pt',
    find: (f: { local: string }) => `/m/${f.local}`,
    diskBytes: () => 0,
    install: vi.fn(async (id: string, p: (n: number) => void) => (p(0.5), void disk.add(id))),
    remove: vi.fn(async (id: string) => void disk.delete(id))
  }
  const run = vi.fn(async (job: Job): Promise<JobResult> => ({ text: 'um hello there', language: job.languages[0]!.code, pack: job.languages[0]!.pack.id, ms: 5 }))
  const sent: OfflineStatus[] = []
  const stop = vi.fn()
  const s = new OfflineService({
    getSettings: () => settings,
    setLanguages: (offlineLanguages) => void (settings = { ...settings, offlineLanguages }),
    store: store as unknown as ModelStore,
    wasm,
    runner: { run, stop },
    decode: async () => new Float32Array(32_000),
    onStatus: (x) => void sent.push(x),
    log: () => undefined
  })
  return { s, store, run, stop, sent, settings: () => settings, disk }
}
const blob = new Blob(['x'], { type: 'audio/webm' })

describe('OfflineService', () => {
  it('is ready out of the box, and not when switched off or without a language', () => {
    expect(make().s.ready).toBe(true)
    expect(make({ offlineFallback: false }).s.ready).toBe(false)
    expect(make({}, []).s.ready).toBe(false)
    expect(make({ offlineLanguages: [] }).s.ready).toBe(false)
    expect(make({ offlineLanguages: ['nonsense'] }).s.ready).toBe(false)
  })

  it('turns a recording into a dictation result', async () => {
    const { s } = make()
    const r = await s.dictate(blob, { language: 'auto', cleanup: 'full', style: 'casual' })
    expect(r).toMatchObject({ text: 'Hello there', raw_text: 'um hello there', language: 'en', audio_ms: 2000, word_count: 2, cleanup_used: 'rules', offline: true, stt_model: 'tinyasr en-es-it-pt' })
    expect(r.id).toMatch(/^local-/)
  })

  it('auto listens for every installed language the user chose, main one first', async () => {
    const { s, run } = make({ offlineLanguages: ['hi', 'en', 'ta'] }, ['en-es-it-pt', 'hi-mr-ur'])
    await s.dictate(blob, { language: 'auto' })
    expect(run.mock.calls[0]![0].languages.map((l) => l.code)).toEqual(['hi', 'en'])
  })

  it('a fixed language is used even when it is not on the list, if its pack is here', async () => {
    const { s, run } = make()
    await s.dictate(blob, { language: 'es' })
    expect(run.mock.calls[0]![0].languages).toEqual([{ code: 'es', detectAs: 'es', pack: { id: 'en-es-it-pt', path: '/m/en-es-it-pt.tzf' } }])
  })

  it('a plain server code finds the variant the user chose', async () => {
    const { s, run } = make({ offlineLanguages: ['zh-Hant'] }, ['zh'])
    await s.dictate(blob, { language: 'zh' })
    expect(run.mock.calls[0]![0].languages[0]).toMatchObject({ code: 'zh-Hant', detectAs: 'zh' })
  })

  it('names the language that is missing instead of writing nonsense', async () => {
    await expect(make().s.dictate(blob, { language: 'hi' })).rejects.toThrow(/^Hindi isn't on this (Mac|computer) yet$/)
  })

  it('install downloads once, adds the language and tells the windows', async () => {
    const { s, store, settings, sent } = make()
    await s.install('hi')
    expect(store.install).toHaveBeenCalledTimes(1)
    expect(settings().offlineLanguages).toEqual(['en', 'hi'])
    expect(sent[0]!.languages.find((l) => l.code === 'hi')!.progress).toBe(0)
    expect(sent.at(-1)!.languages.find((l) => l.code === 'hi')).toMatchObject({ installed: true, chosen: true, downloadBytes: 0 })
    await s.install('mr') // same pack
    expect(store.install).toHaveBeenCalledTimes(1)
  })

  it('a failed download is reported and does not add the language', async () => {
    const { s, store, settings, sent } = make()
    store.install.mockRejectedValueOnce(new Error('No internet'))
    await expect(s.install('hi')).rejects.toThrow('No internet')
    expect(settings().offlineLanguages).toEqual(['en'])
    expect(sent.at(-1)!.languages.find((l) => l.code === 'hi')!.error).toBe('No internet')
  })

  it('remove keeps a pack another language still needs, and always the built-in one', async () => {
    const { s, store, settings } = make({ offlineLanguages: ['en', 'hi', 'mr'] }, ['en-es-it-pt', 'hi-mr-ur'])
    await s.remove('hi')
    expect(store.remove).not.toHaveBeenCalled()
    await s.remove('mr')
    expect(store.remove).toHaveBeenCalledWith('hi-mr-ur')
    await s.remove('en')
    expect(store.remove).toHaveBeenCalledTimes(1)
    expect(settings().offlineLanguages).toEqual([])
  })

  it('cancelled while decoding: the model is not asked', async () => {
    const { s, run } = make()
    await expect(s.dictate(blob, {}, AbortSignal.abort())).rejects.toThrow()
    expect(run).not.toHaveBeenCalled()
  })
})

describe('offline catalog', () => {
  it('every language has a pack, every file a size and a hash, no code twice', () => {
    for (const l of OFFLINE_LANGUAGES) expect(PACKS[l.pack], l.code).toBeDefined()
    for (const f of [...SUPPORT_FILES, ...Object.values(PACKS)]) {
      expect(f.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(f.bytes).toBeGreaterThan(500_000)
      expect(f.remote).toBe(`${f.local}.gz`)
    }
    expect(new Set(OFFLINE_LANGUAGES.map((l) => l.code)).size).toBe(OFFLINE_LANGUAGES.length)
  })
})
