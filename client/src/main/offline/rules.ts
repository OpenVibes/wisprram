// Rule-based text cleanup, the same rules as the server's `rule_cleanup` (backend/wisprram_server/cleanup.py), so a
// dictation made without the server still loses its "um"s and understands "new line". Keep the two in step.
import type { CleanupLevel, Style } from '@shared/api'

const P = '[,.;:!?]'
const AMBIGUOUS_PREV = new Set(
  ('a an the this that one grace trial time same long short of for over during in each every any some first second third last next my ' +
    'his her their our its your large small whole entire such per full').split(' ')
)

type Kind = 'nl' | 'sym' | 'guard'
// nl keeps the punctuation before it, sym swallows it, guard is a word that is often just a word
const COMMANDS: Array<[RegExp, string, Kind]> = (
  [
    ['new\\s+paragraph', '\n\n', 'nl'],
    ['(?:new\\s*line|next\\s+line)', '\n', 'nl'],
    ['question\\s+mark', '?', 'sym'],
    ['exclamation\\s+(?:mark|point)', '!', 'sym'],
    ['full\\s+stop', '.', 'sym'],
    ['semi-?colon', ';', 'sym'],
    ['comma', ',', 'sym'],
    ['period', '.', 'guard'],
    ['colon', ':', 'guard']
  ] as Array<[string, string, Kind]>
).map(([pat, rep, kind]) => [new RegExp(`(${P})?[ \\t]*(?<![\\p{L}\\p{N}_])(?:${pat})(?![\\p{L}\\p{N}_])(${P})?`, 'giu'), rep, kind])

const FILLER = /(?<![\p{L}\p{N}_'-])(?:u+m+|u+h+m*|e+r+m*|h+m+|m+h?m+|uh-huh)(?![\p{L}\p{N}_'-])[,.]?\s*/giu
const PARENTHETICAL = /,\s*(?:like|you know|i mean|sort of|kind of)\s*,/gi
const STUTTER = /\b(i|a|the|to|we|it|and|is|in|of|that|so|but|you|my|he|she|they)(\s+\1\b)+/gi
const PREP = '(?:at|on|by|to|around|for|from|until|till|before|after)'
const SELF_CORRECT = new RegExp(
  `\\b(?:(${PREP})\\s+)?(\\d{1,2}(?::\\d{2})?)\\s*(?:a\\.?m\\.?|p\\.?m\\.?)?\\s*[,.;]?\\s*` +
    '(?:no\\s+wait|wait\\s+no|no\\s+actually|actually\\s+no|no\\s+sorry|sorry\\s+no|i\\s+mean|or\\s+rather|no\\s+no|no|actually)' +
    `\\s*[,.;]?\\s*(?:(${PREP})\\s+)?(\\d{1,2}(?::\\d{2})?)(?![\\d:])`,
  'i'
)
const ABBREV = new Set(['e.g', 'i.e', 'etc', 'vs', 'mr', 'mrs', 'ms', 'dr', 'prof', 'approx', 'no', 'st', 'inc', 'ltd', 'fig'])

function spokenCommands(input: string): string {
  let text = input
  for (const [re, rep, kind] of COMMANDS) {
    text = text.replace(re, (m: string, before: string | undefined, _after: string | undefined, at: number, src: string) => {
      if (kind === 'guard') {
        const prev = /([A-Za-z']+)[^\p{L}\p{N}_]*$/u.exec(src.slice(0, at))
        if (!prev || AMBIGUOUS_PREV.has(prev[1]!.toLowerCase())) return m
      }
      return kind === 'nl' ? (before ?? '') + rep : rep
    })
  }
  return text
}

/** "at 3. No wait, at 4pm" → "at 4pm" */
function selfCorrections(input: string): string {
  let text = input
  for (;;) {
    const next = text.replace(SELF_CORRECT, (_m, p1: string | undefined, _n1, p2: string | undefined, n2: string) => (p2 || p1 ? `${p2 || p1} ${n2}` : n2))
    if (next === text) return text
    text = next
  }
}

function spacing(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;!?])(?=[A-Za-z])/g, '$1 ')
    .replace(/(?<!\d)([.:])(?=[A-Z][a-z])/g, '$1 ')
    .replace(/,\s*,+/g, ',')
    .replace(/^[\s,;:]+/, '')
    .replace(/([.!?])\s*[.,]+(?=\s|$)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^[ \t]+|[ \t]+$/g, '')
}

function capitalize(text: string): string {
  return text
    .replace(/^[a-z]/, (c) => c.toUpperCase())
    .replace(/(\n\s*)([a-z])/g, (_m, nl: string, c: string) => nl + c.toUpperCase())
    .replace(/([.!?])(\s+)([a-z])/g, (m, end: string, ws: string, c: string, at: number, src: string) => {
      const word = /([A-Za-z.]+)$/.exec(src.slice(0, at + 1))
      if (end === '.' && word && ABBREV.has(word[1]!.toLowerCase().replace(/\.+$/, ''))) return m
      return end + ws + c.toUpperCase()
    })
    .replace(/(?<![\p{L}\p{N}_.'])i\b(?!\.[a-z])/gu, 'I')
}

export function ruleCleanup(text: string, style: Style = 'casual'): string {
  let t = text.trim()
  if (!t) return ''
  t = spokenCommands(t).replace(FILLER, ' ').replace(PARENTHETICAL, ' ').replace(STUTTER, '$1')
  t = capitalize(spacing(selfCorrections(t)))
  if (style === 'very_casual') t = t.replace(/(?<=[\p{L}\p{M}\p{N}_])\.$/u, '')
  return t.trim()
}

/** What to insert for an offline transcript. The rules are about English; other languages keep the model's own text. */
export function cleanOffline(raw: string, language: string, level: CleanupLevel, style: Style): { text: string; used: 'rules' | 'none' } {
  if (level === 'none' || language !== 'en') return { text: raw.trim(), used: 'none' }
  return { text: ruleCleanup(raw, style), used: 'rules' }
}
