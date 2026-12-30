import { describe, expect, it } from 'vitest'
import { joinWords, withSilence } from './engine'

describe('offline engine helpers', () => {
  it('puts silence before and after a recording', () => {
    const out = withSilence(new Float32Array([0.5, -0.5]), 0.3, 0.2, 10)
    expect([...out]).toEqual([0, 0, 0, 0.5, -0.5, 0, 0])
  })
  it('joins words and keeps paragraph breaks', () => {
    const w = (text: string) => ({ text }) as Parameters<typeof joinWords>[0][number]
    expect(joinWords([w('Dear'), w('team,'), w('\n\n'), w('Thanks.')])).toBe('Dear team,\n\nThanks.')
  })
})
