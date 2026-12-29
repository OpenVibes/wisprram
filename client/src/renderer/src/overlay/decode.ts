// Decodes a recording (webm/opus, wav…) for the offline speech model: 16 kHz, mono, Float32.
const SAMPLE_RATE = 16_000

export async function decodeToPcm(audio: ArrayBuffer): Promise<ArrayBuffer> {
  // decodeAudioData resamples to the rate of its context
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE)
  const buf = await ctx.decodeAudioData(audio)
  const first = buf.getChannelData(0)
  if (buf.numberOfChannels === 1) return first.slice().buffer
  const mix = first.slice()
  for (let c = 1; c < buf.numberOfChannels; c++) {
    const ch = buf.getChannelData(c)
    for (let i = 0; i < mix.length; i++) mix[i]! += ch[i]!
  }
  for (let i = 0; i < mix.length; i++) mix[i]! /= buf.numberOfChannels
  return mix.buffer
}
