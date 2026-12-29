// The overlay window decodes recordings for the offline model: Chromium already has the opus decoder and a good
// resampler. One request, one answer. No Electron imports.
export const DECODE_TIMEOUT_MS = 20_000

export class OverlayDecoder {
  private seq = 0
  private waiting = new Map<number, { resolve(v: Float32Array): void; reject(e: Error): void; timer: ReturnType<typeof setTimeout> }>()

  constructor(private readonly send: (id: number, audio: ArrayBuffer, mimeType: string) => void) {}

  decode(audio: ArrayBuffer, mimeType: string): Promise<Float32Array> {
    const id = ++this.seq
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.done(id, null, 'The recording could not be read in time'), DECODE_TIMEOUT_MS)
      this.waiting.set(id, { resolve, reject, timer })
      this.send(id, audio, mimeType)
    })
  }

  /** The overlay's answer: raw Float32 samples, or null with a reason. */
  done(id: number, pcm: ArrayBuffer | Uint8Array | null, error?: string): void {
    const w = this.waiting.get(id)
    if (!w) return
    this.waiting.delete(id)
    clearTimeout(w.timer)
    if (!pcm) return w.reject(new Error(error || 'The recording could not be read'))
    // A copy of its own: the samples are handed over to the worker thread.
    const bytes = pcm instanceof ArrayBuffer ? pcm.slice(0) : pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength)
    w.resolve(new Float32Array(bytes as ArrayBuffer, 0, Math.floor(bytes.byteLength / 4)))
  }
}
