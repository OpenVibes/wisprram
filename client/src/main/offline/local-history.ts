// Dictations made without the server, so they can still be found, copied and deleted in History.
// A small JSON file in the app's own folder; the server's history is never changed. No Electron imports.
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { HistoryItem, HistoryPage, HistoryQuery } from '@shared/api'

export const LOCAL_ID_PREFIX = 'local-'
export const MAX_LOCAL_ITEMS = 200

export const isLocalId = (id: unknown): boolean => typeof id === 'string' && id.startsWith(LOCAL_ID_PREFIX)

export class LocalHistory {
  /** newest first */
  private items: HistoryItem[]

  constructor(
    private readonly file: string,
    private readonly log: (...a: unknown[]) => void = () => undefined
  ) {
    this.items = this.read()
  }

  list(q = ''): HistoryItem[] {
    const needle = q.trim().toLowerCase()
    return needle ? this.items.filter((i) => [i.text, i.raw_text, i.app_name ?? ''].some((s) => s.toLowerCase().includes(needle))) : [...this.items]
  }

  get(id: string): HistoryItem | undefined {
    return this.items.find((i) => i.id === id)
  }

  add(item: HistoryItem): void {
    this.items = [item, ...this.items].slice(0, MAX_LOCAL_ITEMS)
    this.write()
  }

  remove(id: string): void {
    this.items = this.items.filter((i) => i.id !== id)
    this.write()
  }

  clear(): void {
    this.items = []
    this.write()
  }

  private read(): HistoryItem[] {
    try {
      const v = JSON.parse(readFileSync(this.file, 'utf8')) as unknown
      return Array.isArray(v) ? (v as HistoryItem[]).filter((i) => i && isLocalId(i.id) && typeof i.text === 'string' && typeof i.created_at === 'string') : []
    } catch (err) {
      if ((err as { code?: string }).code !== 'ENOENT') this.log('offline history unreadable, starting empty', err)
      return []
    }
  }

  private write(): void {
    try {
      if (!this.items.length) return rmSync(this.file, { force: true })
      mkdirSync(dirname(this.file), { recursive: true })
      const tmp = `${this.file}.tmp`
      writeFileSync(tmp, JSON.stringify(this.items), { mode: 0o600 })
      chmodSync(tmp, 0o600)
      renameSync(tmp, this.file)
    } catch (err) {
      this.log('could not save the offline history', err)
    }
  }
}

/**
 * One page of the server's history with the local items sorted in by time. Asks the server only for the slice that can
 * fall on this page: with L local items, the page [offset, offset + limit) holds server items from offset - L on.
 */
export async function mergedHistory(q: HistoryQuery, local: HistoryItem[], server: (q: HistoryQuery) => Promise<HistoryPage>): Promise<HistoryPage> {
  if (!local.length) return server(q)
  const offset = q.offset ?? 0
  const limit = q.limit ?? 50
  const from = Math.max(0, offset - local.length)
  const page = await server({ ...q, offset: from, limit: offset + limit - from })
  const time = (i: HistoryItem): number => Date.parse(i.created_at) || 0
  // An item's place in the merged list = its place in its own list + how many of the other list are newer. Items whose
  // true place is off this page also come out off this page, although only a slice of the server's list is known.
  const rows = [
    ...page.items.map((item, i) => ({ item, rank: from + i + local.filter((l) => time(l) > time(item)).length })),
    ...local.map((item, i) => ({ item, rank: i + from + page.items.filter((s) => time(s) >= time(item)).length }))
  ]
  return {
    items: rows
      .filter((r) => r.rank >= offset && r.rank < offset + limit)
      .sort((a, b) => a.rank - b.rank)
      .map((r) => r.item),
    total: page.total + local.length
  }
}
