import { describe, expect, it } from 'vitest'
import { cleanOffline, ruleCleanup } from './rules'

// The same table as backend/tests/test_rules.py: both cleaners must agree.
const SAME_AS_SERVER: Array<[string, string]> = [
  ['um so I think uh we should meet', 'So I think we should meet'],
  ['Um, hello there', 'Hello there'],
  ['hello comma how are you question mark', 'Hello, how are you?'],
  ['Hello, comma, how are you? Question mark.', 'Hello, how are you?'],
  ['I will be there at five period', 'I will be there at five.'],
  ['see you tomorrow exclamation mark', 'See you tomorrow!'],
  ['first line new line second line', 'First line\nSecond line'],
  ['first paragraph new paragraph second paragraph', 'First paragraph\n\nSecond paragraph'],
  ['it was a long period of time', 'It was a long period of time'],
  ['we met in a period of growth', 'We met in a period of growth'],
  ['the meeting is at 4pm no wait 5pm', 'The meeting is at 5pm'],
  ['um so I think uh we should meet at 4 no actually 5 pm', 'So I think we should meet at 5 pm'],
  ["i think i'm ready and i will go", "I think I'm ready and I will go"],
  ['this is is a test', 'This is a test'],
  ['it was, like, really good', 'It was really good'],
  ['hello    world', 'Hello world'],
  ['that costs three dollars. and it works', 'That costs three dollars. And it works'],
  ['use e.g. this one', 'Use e.g. this one'],
  ['', ''],
  ['   ', ''],
  ['um uh', '']
]

describe('ruleCleanup', () => {
  it.each(SAME_AS_SERVER)('%j → %j', (raw, want) => expect(ruleCleanup(raw)).toBe(want))
  it('very casual drops the last full stop', () => expect(ruleCleanup('see you soon.', 'very_casual')).toBe('See you soon'))
  it('is idempotent', () => {
    expect(ruleCleanup('well , okay !')).toBe('Well, okay!')
    expect(ruleCleanup('Well, okay!')).toBe('Well, okay!')
  })
  it('keeps one preposition in a correction across a sentence break', () => {
    const out = ruleCleanup('the meeting is on Tuesday at 3. No wait, at 4pm new paragraph thanks everyone')
    expect(out).toBe('The meeting is on Tuesday at 4pm\n\nThanks everyone')
  })
  it('keeps the paragraphs the model made', () => expect(ruleCleanup('One.\n\nTwo.')).toBe('One.\n\nTwo.'))
  it('does not cut words with accents apart', () => expect(ruleCleanup('Zoë erm said éum')).toBe('Zoë said éum'))
})

describe('cleanOffline', () => {
  it('cleans English', () => expect(cleanOffline('um hello', 'en', 'full', 'casual')).toEqual({ text: 'Hello', used: 'rules' }))
  it('leaves the text alone when cleanup is off', () => expect(cleanOffline(' um hello ', 'en', 'none', 'casual')).toEqual({ text: 'um hello', used: 'none' }))
  it('leaves other languages alone', () => expect(cleanOffline('मुझे कल मिलना है.', 'hi', 'full', 'casual')).toEqual({ text: 'मुझे कल मिलना है.', used: 'none' }))
})
