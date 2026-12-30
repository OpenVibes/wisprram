import { describe, expect, it } from 'vitest'
import type { OfflineLanguage } from '../../../shared/ipc'
import { chosenLanguages, formatSize, missingSpoken } from './offline'

const lang = (code: string, o: Partial<OfflineLanguage> = {}): OfflineLanguage => ({ code, name: code, chosen: false, installed: false, builtIn: false, downloadBytes: 1, ...o })

describe('offline helpers', () => {
  it('formats sizes', () => expect([0, 700_000, 31_845_582, 1_250_000_000].map(formatSize)).toEqual(['0 MB', '1 MB', '32 MB', '1.3 GB']))
  it('lists chosen languages in the order of the user, downloads last', () => {
    const all = [lang('en', { chosen: true }), lang('hi', { chosen: true }), lang('ta', { progress: 0.1 }), lang('fr')]
    expect(chosenLanguages(all, ['hi', 'en']).map((l) => l.code)).toEqual(['hi', 'en', 'ta'])
  })
  it('notices a spoken language that is not here', () => {
    const all = [lang('en', { installed: true }), lang('hi'), lang('zh-Hans'), lang('zh-Hant', { installed: true })]
    expect(missingSpoken(all, 'hi')?.code).toBe('hi')
    expect(missingSpoken(all, 'zh')).toBeNull()
    expect(missingSpoken(all, 'en')).toBeNull()
    expect(missingSpoken(all, 'auto')).toBeNull()
  })
})
