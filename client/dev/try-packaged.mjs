// Starts the packaged app and lets it test itself, also dictating a real recording with no server.
// node dev/try-packaged.mjs [arguments for the app]   after electron-builder has filled release/<version>/
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const client = join(dirname(fileURLToPath(import.meta.url)), '..')
const { version } = JSON.parse(readFileSync(join(client, 'package.json'), 'utf8'))
const bin = ['mac-arm64/WisprRam.app/Contents/MacOS/WisprRam', 'win-unpacked/WisprRam.exe', 'linux-unpacked/wisprram']
  .map((p) => join(client, 'release', version, p))
  .find(existsSync)
if (!bin) throw new Error(`no packaged app in release/${version}`)

const PORT = '8798'
const mock = spawn(process.execPath, [join(client, 'dev/mock-server.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 1500))

const env = {
  ...process.env,
  WISPRRAM_SMOKE: '1',
  WISPRRAM_SMOKE_URL: `http://127.0.0.1:${PORT}`,
  WISPRRAM_USER_DATA: mkdtempSync(join(tmpdir(), 'wisprram-')),
  WISPRRAM_SMOKE_AUDIO: join(client, 'dev/speech.webm'),
  WISPRRAM_SMOKE_WORDS: 'due to the slow'
}
delete env.ELECTRON_RUN_AS_NODE
console.log('trying', bin)
const app = spawn(bin, process.argv.slice(2), { env, stdio: ['ignore', 'pipe', 'pipe'] })
let out = ''
for (const s of [app.stdout, app.stderr]) s.on('data', (d) => { out += d })
const late = setTimeout(() => app.kill('SIGKILL'), 150_000)
app.on('close', (code) => {
  clearTimeout(late)
  mock.kill()
  const passed = code === 0 && out.includes('SMOKE RESULT: PASS')
  console.log(passed ? out.split('\n').filter((l) => l.includes('SMOKE')).join('\n') : out)
  console.log(passed ? 'the packaged app works' : `the packaged app failed (exit ${code})`)
  process.exit(passed ? 0 : 1)
})
