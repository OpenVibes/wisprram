// Pure helpers for the offline dictation UI.
import type { OfflineLanguage } from '../../../shared/ipc'
import type { Platform } from './keys'

/** What people call the thing in front of them. */
export const thisComputer = (p: Platform): string => (p === 'darwin' ? 'this Mac' : 'this computer')

/** 31_845_582 → "32 MB" */
export function formatSize(bytes: number): string {
  if (bytes <= 0) return '0 MB'
  return bytes < 1e6 ? '1 MB' : bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`
}

/** The chosen languages in the user's order (their main one first), then the ones being downloaded. */
export function chosenLanguages(all: OfflineLanguage[], order: string[] | undefined): OfflineLanguage[] {
  const place = (l: OfflineLanguage): number => {
    const i = (order ?? []).indexOf(l.code)
    return i < 0 ? Infinity : i
  }
  return all.filter((l) => l.chosen || l.progress !== undefined).sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))
}

/** The entry for the "Spoken language" setting when it can't be heard offline yet: a plain code like "zh" matches "zh-Hans". */
export function missingSpoken(all: OfflineLanguage[], spoken: string | undefined): OfflineLanguage | null {
  if (!spoken || spoken === 'auto') return null
  const same = all.filter((l) => l.code === spoken || l.code.split(/[-_]/)[0] === spoken.split(/[-_]/)[0])
  return same.length && !same.some((l) => l.installed) ? same[0]! : null
}
