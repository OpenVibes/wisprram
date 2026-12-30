import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultSettings } from '@shared/settings'

const mac = vi.hoisted(() => ({ trusted: false, prompts: 0, starts: 0, on: [] as string[], fail: false, handlers: {} as Record<string, (e: { keycode: number }) => void> }))
vi.mock('electron', () => ({
  app: { getPath: () => '/tmp' },
  shell: {},
  globalShortcut: { register: () => true, unregister: () => undefined, unregisterAll: () => undefined },
  systemPreferences: {
    isTrustedAccessibilityClient: (prompt: boolean) => {
      if (prompt) mac.prompts++
      return mac.trusted
    },
    getMediaAccessStatus: () => 'granted'
  }
}))
vi.mock('./log', () => ({ log: () => undefined }))
vi.mock('./uio', () => ({
  loadUiohook: () => ({
    UiohookKey: { AltRight: 3640 },
    uIOhook: {
      on: (name: string, cb: (e: { keycode: number }) => void) => {
        mac.on.push(name)
        mac.handlers[name] = cb
      },
      start: () => {
        if (mac.fail) throw new Error('Failed to enable access for assistive devices.')
        mac.starts++
      },
      stop: () => undefined
    }
  })
}))

const platform = process.platform
const setPlatform = (value: string): void => void Object.defineProperty(process, 'platform', { value })

async function setup() {
  vi.resetModules()
  const { Hotkeys, ACCESS_POLL_MS } = await import('./hotkeys')
  const calls: string[] = []
  const recorder = { isRecording: false, pttPress: () => calls.push('press'), pttRelease: () => calls.push('release'), pttCancel: () => calls.push('cancel'), lockHandsFree: () => calls.push('lock'), cancel: () => undefined, toggleHandsFree: () => undefined, toggleCommand: () => undefined }
  const blocked: (string | null)[] = []
  const settings = { ...defaultSettings('darwin'), pttKey: 'AltRight' }
  const keys = new Hotkeys(recorder as never, () => settings, { setHint: () => undefined, setKeyBlocked: (by) => blocked.push(by) })
  return { keys, settings, calls, blocked, ACCESS_POLL_MS }
}

describe('Hotkeys on macOS', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setPlatform('darwin')
    Object.assign(mac, { trusted: false, prompts: 0, starts: 0, on: [], fail: false, handlers: {} })
  })
  afterEach(() => {
    vi.useRealTimers()
    setPlatform(platform)
  })

  it('says what is missing, and starts by itself once Accessibility is allowed', async () => {
    const { keys, settings, calls, blocked, ACCESS_POLL_MS } = await setup()
    keys.start(settings, { ask: true })
    expect(mac.prompts).toBe(1)
    expect(blocked.at(-1)).toBe('accessibility')
    vi.advanceTimersByTime(ACCESS_POLL_MS * 4)
    expect(mac.starts).toBe(0)

    mac.trusted = true
    vi.advanceTimersByTime(ACCESS_POLL_MS)
    expect(mac.starts).toBe(1)
    expect(blocked.at(-1)).toBeNull()

    mac.handlers.keydown!({ keycode: 3640 })
    vi.advanceTimersByTime(1000)
    mac.handlers.keyup!({ keycode: 3640 })
    expect(calls).toEqual(['press', 'release'])
    vi.advanceTimersByTime(ACCESS_POLL_MS * 4)
    expect(mac.starts).toBe(1)
    keys.stop()
  })

  it('does not ask when the setup pages do it', async () => {
    const { keys, settings } = await setup()
    keys.start(settings, { ask: false })
    expect(mac.prompts).toBe(0)
    keys.stop()
  })

  it('listens only once, also when the first start failed', async () => {
    const { keys, settings } = await setup()
    mac.trusted = true
    mac.fail = true
    keys.start(settings)
    mac.fail = false
    keys.retryHook()
    expect(mac.starts).toBe(1)
    expect(mac.on).toEqual(['keydown', 'keyup'])
    keys.stop()
  })

  it('stops waiting when the app quits', async () => {
    const { keys, settings, ACCESS_POLL_MS } = await setup()
    keys.start(settings)
    keys.stop()
    mac.trusted = true
    vi.advanceTimersByTime(ACCESS_POLL_MS * 4)
    expect(mac.starts).toBe(0)
  })
})
