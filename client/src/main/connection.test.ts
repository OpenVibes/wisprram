import { describe, expect, it, vi } from 'vitest'
import { defaultSettings } from '@shared/settings'

vi.mock('./log', () => ({ log: () => undefined }))
import { ConnectionMonitor } from './connection'

function setup() {
  const settings = { ...defaultSettings('darwin'), serverUrl: 'http://192.168.1.50:8790', hasToken: true }
  const api = { health: () => Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } })) }
  return new ConnectionMonitor(api as never, { get: () => settings, onChange: () => () => undefined } as never)
}

describe('AppStatus', () => {
  it('an unreachable server does not hide that the key is not heard, or any other notice', async () => {
    const conn = setup()
    conn.setKeyBlocked('accessibility')
    conn.setExtraHint('archive', "Couldn't save to the archive folder")
    const s = await conn.refresh()
    expect(s.connection).toBe('unreachable')
    expect(s.hint).toMatch(/192\.168\.1\.50/)
    expect(s.keyBlocked).toBe('accessibility')
    expect(s.notice).toBe("Couldn't save to the archive folder")
    conn.setKeyBlocked(null)
    conn.setExtraHint('archive', null)
    expect(conn.getStatus().keyBlocked).toBeUndefined()
    expect(conn.getStatus().notice).toBeUndefined()
  })
})
