// WisprRam main process bootstrap.
import { join } from 'node:path'
import { homedir } from 'node:os'
import { app, nativeTheme, powerMonitor } from 'electron'
import { IPC } from '@shared/ipc'
import { ApiClient } from './api-client'
import { ArchiveService } from './archive-service'
import { ConnectionMonitor } from './connection'
import { getFrontmostApp } from './context'
import { Hotkeys } from './hotkeys'
import { registerIpc, type IpcContext } from './ipc-handlers'
import { log } from './log'
import { captureSelection, insertText } from './paste'
import { OverlayDecoder } from './offline/decoder'
import { LocalHistory } from './offline/local-history'
import { DictationRouter } from './offline/router'
import { OfflineRunner } from './offline/runner'
import { offlinePaths, OfflineService } from './offline/service'
import { ModelStore } from './offline/store'
import { Recorder } from './recorder'
import { SettingsStore } from './settings-store'
import { runSmokeTest } from './smoke'
import { AppTray } from './tray'
import { resourcesDir, Windows } from './windows'

const SMOKE = process.env['WISPRRAM_SMOKE'] === '1'
const isMac = process.platform === 'darwin'

// ---- before ready ----------------------------------------------------------------------------------
app.setName('WisprRam')
// Pin userData so dev and packaged builds share one folder (and allow tests to use a temp one).
app.setPath('userData', process.env['WISPRRAM_USER_DATA'] || join(app.getPath('appData'), 'WisprRam'))

if (process.platform === 'linux' && process.env['XDG_SESSION_TYPE'] === 'wayland') {
  // Lets globalShortcut work on Wayland through the XDG GlobalShortcuts portal.
  app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal')
}

process.on('uncaughtException', (err) => log('uncaughtException', err))
process.on('unhandledRejection', (err) => log('unhandledRejection', err))

const windows = new Windows()

if (!SMOKE && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (app.isReady()) windows.openMainWindow()
  })
  void app.whenReady().then(boot).catch((err) => {
    log('fatal boot error', err)
    app.exit(1)
  })
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

async function boot(): Promise<void> {
  log('starting', app.getVersion(), process.platform, process.arch, SMOKE ? '(smoke)' : '')
  const settings = new SettingsStore()
  await settings.init()
  nativeTheme.themeSource = settings.get().theme

  const api = new ApiClient(() => ({ baseUrl: settings.get().serverUrl, token: settings.getToken() }))
  const conn = new ConnectionMonitor(api, settings)

  // Offline dictation: a small speech model on this computer, for when the server can't be reached.
  const decoder = new OverlayDecoder((id, audio, mime) => windows.sendToOverlay(IPC.evRecDecode, id, audio, mime))
  const localHistory = new LocalHistory(join(app.getPath('userData'), 'offline-history.json'), log)
  const { wasm, builtInDir, dir } = offlinePaths(resourcesDir(), app.getPath('userData'))
  const runner = OfflineRunner.fromFile(join(__dirname, 'offline-worker.js'))
  const offline = new OfflineService({
    getSettings: () => settings.get(),
    setLanguages: (offlineLanguages) => void settings.set({ offlineLanguages }),
    store: new ModelStore({ builtInDir, dir }),
    wasm,
    runner,
    decode: (audio, mime) => decoder.decode(audio, mime),
    onStatus: (s) => {
      windows.sendToMain(IPC.evOffline, s)
      conn.setOfflineReady(s.ready)
    },
    log
  })
  conn.setOfflineReady(offline.ready)
  const router = new DictationRouter({
    server: {
      dictate: (a, o, s) => api.dictate(a, o, s),
      command: (a, o, s) => api.command(a, o, s),
      probe: (ms) => api.health(undefined, ms)
    },
    connection: () => conn.getStatus().connection,
    recheck: () => void conn.refresh(),
    offline,
    onOffline: (r, o) =>
      localHistory.add({
        id: r.id,
        created_at: new Date().toISOString(),
        kind: 'dictation',
        raw_text: r.raw_text,
        text: r.text,
        app_name: o.app?.name ?? null,
        audio_ms: r.audio_ms,
        word_count: r.word_count,
        has_audio: false,
        meta: { offline: true, stt_model: r.stt_model, cleanup: r.cleanup, style: r.style, language: r.language, cleanup_used: r.cleanup_used, timings: r.timings }
      }),
    log
  })

  const archive = new ArchiveService({
    getSettings: () => settings.get(),
    defaultDir: () => {
      let docs: string
      try {
        docs = app.getPath('documents')
      } catch {
        docs = join(homedir(), 'Documents')
      }
      return join(docs, 'WisprRam')
    },
    client: () => ({ version: app.getVersion(), platform: process.platform, arch: process.arch }),
    api: { historyGet: async (id) => localHistory.get(id) ?? api.historyGet(id), historyAudio: (id) => api.historyAudio(id) },
    onSaved: (e) => windows.sendToMain(IPC.evArchiveSaved, e),
    setHint: (t) => conn.setExtraHint('archive', t),
    log
  })

  let hotkeys: Hotkeys | null = null
  let lastStart = 0
  const recorder = new Recorder({
    getSettings: () => settings.get(),
    overlay: {
      start: (opts) => windows.sendToOverlay(IPC.evRecStart, opts),
      stop: () => windows.sendToOverlay(IPC.evRecStop),
      cancel: () => windows.sendToOverlay(IPC.evRecCancel)
    },
    api: router,
    insert: (text) => {
      const s = settings.get()
      return insertText(text, s.pasteMethod, s.restoreClipboard)
    },
    captureSelection,
    getContext: getFrontmostApp,
    onState: (s) => {
      windows.broadcast(IPC.evRecState, s)
      conn.setRecState(s)
      windows.onRecState(s, settings.get().showOverlay)
      hotkeys?.onRecState()
      if (s.phase === 'recording' && s.startedAt !== lastStart) {
        lastStart = s.startedAt // not again when a hold turns into hands-free
        if (s.mode !== 'command') router.recordingStarted()
      }
    },
    onResult: (r) => windows.sendToMain(IPC.evResult, r),
    archive: (job) => archive.saveJob(job),
    log
  })

  hotkeys = new Hotkeys(recorder, () => settings.get(), { setHint: (k, t) => conn.setExtraHint(k, t), setKeyBlocked: (by) => conn.setKeyBlocked(by) })

  windows.installPermissionHandlers()
  windows.createOverlay()

  const tray = new AppTray({
    open: (page) => windows.openMainWindow(page),
    toggleHandsFree: () => recorder.toggleHandsFree(),
    quit: () => app.quit()
  })
  tray.create(conn.getStatus())
  conn.onStatus((s) => {
    tray.update(s)
    windows.broadcast(IPC.evStatus, s)
  })

  settings.onChange((cur, prev) => {
    windows.broadcast(IPC.evSettings, cur)
    if (cur.archiveDir !== prev.archiveDir || cur.archiveEnabled !== prev.archiveEnabled) conn.setExtraHint('archive', null)
    if (cur.offlineFallback !== prev.offlineFallback || cur.offlineLanguages !== prev.offlineLanguages) offline.changed()
    if (cur.theme !== prev.theme) nativeTheme.themeSource = cur.theme
    if (!SMOKE && (cur.pttKey !== prev.pttKey || cur.handsFreeShortcut !== prev.handsFreeShortcut || cur.commandShortcut !== prev.commandShortcut)) {
      hotkeys?.applySettings(cur)
    }
    if (!cur.showOverlay && prev.showOverlay) windows.onRecState({ phase: 'idle' }, false)
  })
  if (app.isPackaged) settings.applyLoginItem()

  const ctx: IpcContext = {
    settings,
    api,
    conn,
    recorder,
    archive,
    offline,
    localHistory,
    decoder,
    windows,
    retryHook: () => hotkeys?.retryHook(),
    prepareForeignInsert: async () => {
      windows.hideMain()
      if (isMac) app.hide()
      await sleep(250)
    },
    finishForeignInsert: () => {
      if (isMac) app.show() // un-hide without stealing focus from the target app
    }
  }
  registerIpc(ctx)

  powerMonitor.on('resume', () => void conn.refresh())
  powerMonitor.on('unlock-screen', () => void conn.refresh())

  app.on('activate', () => windows.openMainWindow())
  app.on('window-all-closed', () => {
    /* keep running in the tray */
  })
  app.on('before-quit', () => {
    windows.isQuitting = true
    conn.stop()
    hotkeys?.stop()
    runner.stop()
    tray.destroy()
  })

  conn.start()

  if (SMOKE) {
    void runSmokeTest({ settings, api, conn, windows, archive, offline, router })
    return
  }

  hotkeys.start(settings.get(), { ask: settings.get().onboardingDone }) // during setup the permissions page asks

  const s = settings.get()
  if (!s.onboardingDone) {
    windows.openMainWindow('onboarding')
  } else if (app.getLoginItemSettings().wasOpenedAtLogin || process.argv.includes('--hidden')) {
    if (isMac) app.dock?.hide()
  } else {
    windows.openMainWindow('home')
  }
}
