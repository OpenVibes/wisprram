import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { HistoryItem, HistoryPage, HistoryQuery } from '@shared/api'
import { LocalHistory, MAX_LOCAL_ITEMS, mergedHistory } from './local-history'

const at = (minute: number): string => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString()
const item = (id: string, minute: number, text = id): HistoryItem => ({ id, created_at: at(minute), kind: 'dictation', raw_text: text, text, app_name: 'Notes', audio_ms: 1, word_count: 1 })
const file = (): string => join(mkdtempSync(join(tmpdir(), 'wr-lh-')), 'sub', 'offline-history.json')

describe('LocalHistory', () => {
  it('keeps items over a restart, newest first, readable only by the user', () => {
    const f = file()
    const h = new LocalHistory(f)
    h.add(item('local-1', 1))
    h.add(item('local-2', 2))
    expect(new LocalHistory(f).list().map((i) => i.id)).toEqual(['local-2', 'local-1'])
    if (process.platform !== 'win32') expect(statSync(f).mode & 0o777).toBe(0o600)
  })
  it('searches text and app name', () => {
    const h = new LocalHistory(file())
    h.add(item('local-1', 1, 'Buy milk'))
    h.add(item('local-2', 2, 'Call Sam'))
    expect(h.list('MILK').map((i) => i.id)).toEqual(['local-1'])
    expect(h.list('notes')).toHaveLength(2)
  })
  it('removes, clears and leaves no file behind', () => {
    const f = file()
    const h = new LocalHistory(f)
    h.add(item('local-1', 1))
    h.add(item('local-2', 2))
    h.remove('local-1')
    expect(JSON.parse(readFileSync(f, 'utf8'))).toHaveLength(1)
    h.clear()
    expect(existsSync(f)).toBe(false)
  })
  it('is capped', () => {
    const h = new LocalHistory(file())
    for (let i = 0; i < MAX_LOCAL_ITEMS + 5; i++) h.add(item(`local-${i}`, i))
    expect(h.list()).toHaveLength(MAX_LOCAL_ITEMS)
    expect(h.list()[0]!.id).toBe(`local-${MAX_LOCAL_ITEMS + 4}`)
  })
  it('survives a damaged file', () => {
    const f = join(mkdtempSync(join(tmpdir(), 'wr-lh-')), 'x.json')
    writeFileSync(f, '{oops')
    expect(new LocalHistory(f).list()).toEqual([])
  })
})

describe('mergedHistory', () => {
  const serverOf = (all: HistoryItem[]) => vi.fn(async (q: HistoryQuery): Promise<HistoryPage> => ({ items: all.slice(q.offset ?? 0, (q.offset ?? 0) + (q.limit ?? 50)), total: all.length }))

  it('asks the server unchanged when nothing is local', async () => {
    const server = serverOf([item('s1', 1)])
    await mergedHistory({ limit: 5, q: 'x' }, [], server)
    expect(server).toHaveBeenCalledWith({ limit: 5, q: 'x' })
  })

  it('every page, of any size and mix, equals a slice of the full sorted list', async () => {
    let seed = 7
    const rnd = (n: number): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
    for (let round = 0; round < 60; round++) {
      const minutes = [...new Set(Array.from({ length: 1 + rnd(40) }, () => rnd(500)))].sort((a, b) => b - a)
      const all = minutes.map((m) => item(rnd(3) === 0 ? `local-${m}` : `s-${m}`, m))
      const local = all.filter((i) => i.id.startsWith('local-'))
      const server = serverOf(all.filter((i) => !i.id.startsWith('local-')))
      const limit = 1 + rnd(9)
      for (let offset = 0; offset < all.length + limit; offset += limit) {
        const page = await mergedHistory({ offset, limit }, local, server)
        expect(page.items.map((i) => i.id)).toEqual(all.slice(offset, offset + limit).map((i) => i.id))
        expect(page.total).toBe(all.length)
      }
    }
  })
})
