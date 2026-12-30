// tinyasr (Apache-2.0, github.com/dkaraush/tinyasr) compiled to WebAssembly: speech → text on this computer.
// Thin typed wrapper over its C API. No Electron imports, no threads: it runs inside offline/worker.ts.
// The binary is client/resources/offline/tinyasr.wasm; scripts/build-tinyasr.sh rebuilds it from source.

// Node has WebAssembly, but its types only come with the DOM ones.
declare const WebAssembly: {
  instantiate(bytes: Uint8Array<ArrayBuffer>, imports: Record<string, Record<string, unknown>>): Promise<{ instance: { exports: unknown } }>
}

interface Exports {
  memory: { buffer: ArrayBuffer }
  tinyasr_alloc(n: number): number
  tinyasr_dealloc(p: number, n: number): void
  tinyasr_load(asr: number, asrLen: number, vad: number, vadLen: number, err: number, errLen: number): number
  tinyasr_set_para(m: number, para: number, len: number, err: number, errLen: number): number
  tinyasr_free(m: number): void
  tinyasr_lang_count(m: number): number
  tinyasr_lang(m: number, i: number): number
  tinyasr_file_new(m: number, lang: number, beam: number, err: number, errLen: number): number
  tinyasr_file_push(f: number, pcm: number, n: number): void
  tinyasr_file_finish(f: number): void
  tinyasr_file_next(f: number): number
  tinyasr_file_free(f: number): void
  tinylid_load(p: number, len: number): number
  tinylid_set_vad(m: number, vad: number, len: number): number
  tinylid_detect(m: number, pcm: number, n: number, candidates: number, out: number, outLen: number, p: number): number
}

const ERR_LEN = 512
const LANG_LEN = 64

export interface Word {
  text: string
  start?: number
  end?: number
}

export class TinyAsr {
  private readonly err: number
  private vad: { ptr: number; len: number } | null = null
  private para: { ptr: number; len: number } | null = null
  private lid = 0

  private constructor(private readonly x: Exports) {
    this.err = x.tinyasr_alloc(ERR_LEN)
  }

  static async create(wasm: Uint8Array<ArrayBuffer>): Promise<TinyAsr> {
    const { instance } = await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } })
    return new TinyAsr(instance.exports as Exports)
  }

  /** The shared models. Call once, before anything else. */
  setSupport(s: { vad: Uint8Array; lid: Uint8Array; para: Uint8Array }): void {
    this.vad = this.put(s.vad)
    this.para = this.put(s.para)
    const lid = this.put(s.lid)
    this.lid = this.x.tinylid_load(lid.ptr, lid.len)
    this.x.tinyasr_dealloc(lid.ptr, lid.len)
    if (!this.lid) throw new Error('The language detection model could not be read')
    this.x.tinylid_set_vad(this.lid, this.vad.ptr, this.vad.len)
  }

  /** Load a language pack; returns a handle for transcribe() / unload(). */
  load(pack: Uint8Array): number {
    if (!this.vad) throw new Error('setSupport() must run first')
    const raw = this.put(pack)
    const m = this.x.tinyasr_load(raw.ptr, raw.len, this.vad.ptr, this.vad.len, this.err, ERR_LEN)
    this.x.tinyasr_dealloc(raw.ptr, raw.len) // the library keeps its own packed copy
    if (!m) throw new Error(`The language pack could not be read: ${this.str(this.err)}`)
    // Paragraph breaks only improve long dictations; text without them is still right.
    if (this.para) this.x.tinyasr_set_para(m, this.para.ptr, this.para.len, this.err, ERR_LEN)
    return m
  }

  unload(model: number): void {
    this.x.tinyasr_free(model)
  }

  languages(model: number): string[] {
    return Array.from({ length: this.x.tinyasr_lang_count(model) }, (_, i) => this.str(this.x.tinyasr_lang(model, i)))
  }

  /** Which of `candidates` is spoken, and how sure the model is. null: no speech, or none of them is known. */
  detect(pcm: Float32Array, candidates: string[]): { lang: string; p: number } | null {
    if (!this.lid || !candidates.length) return null
    const audio = this.put(bytesOf(pcm))
    const list = this.put(cstring(candidates.join(',')))
    const out = this.x.tinyasr_alloc(LANG_LEN)
    const p = this.x.tinyasr_alloc(4)
    try {
      if (this.x.tinylid_detect(this.lid, audio.ptr, pcm.length, list.ptr, out, LANG_LEN, p) !== 1) return null
      return { lang: this.str(out), p: new DataView(this.x.memory.buffer).getFloat32(p, true) }
    } finally {
      this.x.tinyasr_dealloc(audio.ptr, audio.len)
      this.x.tinyasr_dealloc(list.ptr, list.len)
      this.x.tinyasr_dealloc(out, LANG_LEN)
      this.x.tinyasr_dealloc(p, 4)
    }
  }

  /** The whole recording. `pcm`: 16 kHz mono in [-1, 1]. An empty answer is asked again with other silence around it. */
  transcribe(model: number, pcm: Float32Array, lang: string): string {
    for (const lead of LEADS) {
      const text = this.pass(model, withSilence(pcm, lead, TAIL), lang)
      if (text) return text
    }
    return ''
  }

  private pass(model: number, pcm: Float32Array, lang: string): string {
    const code = this.put(cstring(lang))
    const f = this.x.tinyasr_file_new(model, code.ptr, 0, this.err, ERR_LEN)
    this.x.tinyasr_dealloc(code.ptr, code.len)
    if (!f) throw new Error(this.str(this.err) || `"${lang}" is not in this language pack`)
    const audio = this.put(bytesOf(pcm))
    try {
      this.x.tinyasr_file_push(f, audio.ptr, pcm.length)
      this.x.tinyasr_file_finish(f)
      const words: Word[] = []
      for (let piece = this.x.tinyasr_file_next(f); piece; piece = this.x.tinyasr_file_next(f)) {
        words.push(...(JSON.parse(this.str(piece)) as Word[]))
      }
      return joinWords(words)
    } finally {
      this.x.tinyasr_dealloc(audio.ptr, audio.len)
      this.x.tinyasr_file_free(f)
    }
  }

  private put(b: Uint8Array): { ptr: number; len: number } {
    const ptr = this.x.tinyasr_alloc(b.length)
    if (!ptr) throw new Error('Not enough memory for the offline model')
    new Uint8Array(this.x.memory.buffer, ptr, b.length).set(b) // after the alloc: growing memory replaces the buffer
    return { ptr, len: b.length }
  }

  private str(ptr: number): string {
    const mem = new Uint8Array(this.x.memory.buffer)
    const end = mem.indexOf(0, ptr)
    return new TextDecoder().decode(mem.subarray(ptr, end < 0 ? ptr : end))
  }
}

// People talk the moment they press the key. The model needs a little quiet first: on 44 recordings that start with
// speech, 3 came back empty and 12.7 % of the English words were wrong without it, against 0 and 5.3 % with it.
const LEADS = [0.8, 0.3, 1.2]
const TAIL = 0.5

/** The recording with seconds of silence before and after it. */
export function withSilence(pcm: Float32Array, lead: number, tail: number, rate = 16_000): Float32Array {
  const before = Math.round(lead * rate)
  const out = new Float32Array(before + pcm.length + Math.round(tail * rate))
  out.set(pcm, before)
  return out
}

/** Words are joined with spaces; "\n" and "\n\n" words are line and paragraph breaks. */
export function joinWords(words: readonly Word[]): string {
  return words
    .map((w) => w.text)
    .join(' ')
    .replace(/[ \t]*(\n+)[ \t]*/g, '$1')
    .trim()
}

const cstring = (s: string): Uint8Array => new TextEncoder().encode(`${s}\0`)
const bytesOf = (f: Float32Array): Uint8Array => new Uint8Array(f.buffer, f.byteOffset, f.byteLength)
