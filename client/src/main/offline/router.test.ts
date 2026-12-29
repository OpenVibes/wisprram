import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DictationResult } from '@shared/api'
import type { ConnectionState } from '@shared/ipc'
import { ApiError } from '../url'
import { DictationRouter, PROBE_EVERY_MS, type RouterDeps } from './router'

const result = (text: string, offline = false): DictationResult => ({
  id: offline ? 'local-1' : '1', raw_text: text, text, language: 'en', audio_ms: 1, word_count: 1,
  timings: { stt_ms: 1, llm_ms: 0, total_ms: 1 }, applied_snippets: [], cleanup_used: 'none', ...(offline ? { offline } : {})
})
const blob = new Blob(['x'])
/** a server that never answers, but notices being aborted */
const hang = (_a: Blob, _o: unknown, s?: AbortSignal): Promise<never> => new Promise((_r, rej) => s?.addEventListener('abort', () => rej(s.reason), { once: true }))

function make(o: { connection?: ConnectionState; ready?: boolean; server?: Partial<RouterDeps['server']>; offline?: RouterDeps['offline']['dictate'] } = {}) {
  const d = {
    server: { dictate: vi.fn(async () => result('server')), command: vi.fn(), probe: vi.fn(async () => ({})), ...o.server } as unknown as RouterDeps['server'],
    connection: () => o.connection ?? 'connected',
    recheck: vi.fn(),
    offline: { ready: o.ready ?? true, warm: vi.fn(), dictate: vi.fn(o.offline ?? (async () => result('offline', true))) },
    onOffline: vi.fn(),
    log: () => undefined
  }
  return { d, r: new DictationRouter(d) }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('DictationRouter', () => {
  it('uses the server when it is there', async () => {
    const { d, r } = make()
    expect((await r.dictate(blob, {})).text).toBe('server')
    expect(d.offline.dictate).not.toHaveBeenCalled()
    expect(d.onOffline).not.toHaveBeenCalled()
  })

  it.each<ConnectionState>(['unreachable', 'unconfigured', 'unpaired', 'unauthorized'])('goes straight to this computer when the connection is %s', async (connection) => {
    const { d, r } = make({ connection })
    expect((await r.dictate(blob, { language: 'hi' })).text).toBe('offline')
    expect(d.server.dictate).not.toHaveBeenCalled()
    expect(d.recheck).toHaveBeenCalled() // so the next one can use the server again
    expect(d.onOffline).toHaveBeenCalledWith(expect.objectContaining({ offline: true }), { language: 'hi' })
  })

  it.each([
    ['refused', new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } })],
    ['timed out', new DOMException('t', 'TimeoutError')],
    ['HTTP 500', new ApiError('x', 500, 'x')],
    ['busy', new ApiError('x', 429, 'x')],
    ['pairing rejected', new ApiError('x', 401, 'unauthorized')]
  ])('falls back when the server fails: %s', async (_n, err) => {
    const { d, r } = make({ server: { dictate: vi.fn(async () => { throw err }) } })
    expect((await r.dictate(blob, {})).text).toBe('offline')
    expect(d.recheck).toHaveBeenCalled()
  })

  it('does not second-guess a server that refused the recording', async () => {
    const { d, r } = make({ server: { dictate: vi.fn(async () => { throw new ApiError('Recording is too large', 413, 'too_large') }) } })
    await expect(r.dictate(blob, {})).rejects.toThrow('too large')
    expect(d.offline.dictate).not.toHaveBeenCalled()
  })

  it('gives up on a vanished server as soon as the probe fails, long before the upload times out', async () => {
    const { r } = make({ server: { dictate: hang as never, probe: vi.fn(async () => { throw new DOMException('t', 'TimeoutError') }) } })
    const p = r.dictate(blob, {})
    await vi.advanceTimersByTimeAsync(1)
    expect((await p).text).toBe('offline')
  })

  it('waits for a slow server that still answers probes, also with an error', async () => {
    let finish!: (r: DictationResult) => void
    const probe = vi.fn(async () => ({})).mockRejectedValueOnce(new ApiError('busy', 503, 'x') as never)
    const { d, r } = make({ server: { dictate: () => new Promise((res) => (finish = res)), probe } })
    const p = r.dictate(blob, {})
    await vi.advanceTimersByTimeAsync(PROBE_EVERY_MS * 5 + 10)
    expect(probe.mock.calls.length).toBe(6)
    finish(result('server'))
    expect((await p).text).toBe('server')
    await vi.advanceTimersByTimeAsync(PROBE_EVERY_MS * 3)
    expect(probe.mock.calls.length).toBe(6) // and stops asking
    expect(d.offline.dictate).not.toHaveBeenCalled()
  })

  it('cancelling cancels, it does not fall back', async () => {
    const { d, r } = make({ server: { dictate: hang as never } })
    const user = new AbortController()
    const p = r.dictate(blob, {}, user.signal)
    const seen = expect(p).rejects.toThrow()
    user.abort()
    await seen
    expect(d.offline.dictate).not.toHaveBeenCalled()
  })

  it('behaves as before when offline dictation is off or not installed', async () => {
    const { d, r } = make({ ready: false, connection: 'unreachable', server: { dictate: vi.fn(async () => { throw new TypeError('fetch failed') }) } })
    await expect(r.dictate(blob, {})).rejects.toThrow('fetch failed')
    expect(d.server.probe).not.toHaveBeenCalled()
  })

  it('does not keep silence in the history', async () => {
    const { d, r } = make({ connection: 'unreachable', offline: async () => result('  ', true) })
    await r.dictate(blob, {})
    expect(d.onOffline).not.toHaveBeenCalled()
  })

  it('checks the server when recording starts and loads the model only when it looks down', () => {
    const up = make()
    up.r.recordingStarted()
    expect(up.d.recheck).toHaveBeenCalled()
    expect(up.d.offline.warm).not.toHaveBeenCalled()
    const down = make({ connection: 'unreachable' })
    down.r.recordingStarted()
    expect(down.d.offline.warm).toHaveBeenCalled()
  })
})
