#!/usr/bin/env node
// Puts the offline speech models that ship inside the installers into client/resources/offline/ (gitignored, ~45 MB).
//   node scripts/fetch-offline-models.mjs      (npm run models)
// Names, sizes and hashes come from src/shared/offline-catalog.ts. Files that are already there are kept.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const client = join(dirname(fileURLToPath(import.meta.url)), '..')
const catalog = readFileSync(join(client, 'src/shared/offline-catalog.ts'), 'utf8')
const base = /MODEL_BASE_URL = '([^']+)'/.exec(catalog)[1]
const builtIn = /BUILT_IN_PACK = '([^']+)'/.exec(catalog)[1]
const files = [...catalog.matchAll(/(?:'([^']+)': )?\{ remote: '([^']+)', local: '([^']+)', bytes: (\d+), sha256: '([0-9a-f]{64})' \}/g)]
  .map(([, pack, remote, local, bytes, sha256]) => ({ pack, remote, local, bytes: Number(bytes), sha256 }))
  .filter((f) => !f.pack || f.pack === builtIn)
if (files.length !== 4) throw new Error(`expected 3 support files and 1 pack in the catalog, found ${files.length}`)

const out = join(client, 'resources/offline')
mkdirSync(out, { recursive: true })
await Promise.all(
  files.map(async (f) => {
    const target = join(out, f.local)
    if (existsSync(target)) return console.log(`have  ${f.local}`)
    const res = await fetch(base + f.remote, { signal: AbortSignal.timeout(300_000) })
    if (!res.ok) throw new Error(`${f.remote}: HTTP ${res.status}`)
    const gz = Buffer.from(await res.arrayBuffer())
    if (createHash('sha256').update(gz).digest('hex') !== f.sha256) throw new Error(`${f.remote}: wrong SHA-256`)
    writeFileSync(`${target}.part`, gunzipSync(gz))
    renameSync(`${target}.part`, target)
    console.log(`saved ${f.local} (${(f.bytes / 1e6).toFixed(1)} MB download)`)
  })
)
