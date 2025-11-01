import { describe, expect, it } from 'vitest'
import { answerForCoach } from '../schemas'
import { evidenceSpans, locateEvidence, markRuns, segment } from './highlight'

const combiningAcute = String.fromCodePoint(0x301)

describe('locateEvidence', () => {
  it('uses UTF-16 offsets as they are, after an emoji', () => {
    const answer = 'Totally 🙂 fair, what budget did you plan?'
    const start = answer.indexOf('what budget')
    expect(locateEvidence(answer, { quote: 'what budget', start, end: start + 11 })).toEqual({
      start,
      end: start + 11,
    })
  })

  it('places quotes in an answer typed decomposed, once it is sent as NFC', () => {
    const typed = `Our cafe${combiningAcute} clients ask the same`
    const answer = answerForCoach(typed)
    // What the coach measures: offsets into the NFC text, where the accented e is one unit.
    const start = answer.indexOf('clients')
    expect(start).toBe(typed.indexOf('clients') - 1)
    expect(locateEvidence(answer, { quote: 'clients ask', start, end: start + 11 })).toEqual({
      start,
      end: start + 11,
    })
  })

  it('marks the occurrence the offsets point at, not the first one', () => {
    const answer = 'Fair point. I hear you. Truly, fair point.'
    const start = answer.lastIndexOf('fair point')
    expect(locateEvidence(answer, { quote: 'fair point', start, end: start + 10 })).toEqual({
      start,
      end: start + 10,
    })
  })

  it('gives up when the quote is not at its offsets, instead of searching', () => {
    expect(locateEvidence('  so what', { quote: 'so what', start: 0, end: 7 })).toBeNull()
    expect(locateEvidence('abc', { quote: 'xyz', start: 0, end: 3 })).toBeNull()
  })
})

describe('segment', () => {
  it('splits overlapping spans and keeps every covering id', () => {
    const text = 'I hear you, what budget?'
    const spans = evidenceSpans(text, [
      { id: 'ack', evidence: [{ quote: 'I hear you', start: 0, end: 10 }] },
      { id: 'probe', evidence: [{ quote: 'you, what budget', start: 7, end: 23 }] },
    ])
    expect(segment(text, spans)).toEqual([
      { text: 'I hear ', start: 0, ids: ['ack'] },
      { text: 'you', start: 7, ids: ['ack', 'probe'] },
      { text: ', what budget', start: 10, ids: ['probe'] },
      { text: '?', start: 23, ids: [] },
    ])
  })
  it('returns the whole text when there are no spans', () => {
    expect(segment('plain', [])).toEqual([{ text: 'plain', start: 0, ids: [] }])
  })
  it('returns nothing for empty text', () => {
    expect(segment('', [])).toEqual([])
  })
})

describe('markRuns', () => {
  const texts = (text: string, spans: { start: number; end: number; id: string }[]) =>
    markRuns(text, spans).map((run) => ({
      text: run.parts.map((part) => part.text).join(''),
      marked: run.marked,
      parts: run.parts.map((part) => part.ids),
    }))

  it("merges touching spans into one mark and keeps each part's criterion", () => {
    const text = 'a 20 minute side by side.'
    expect(
      texts(text, [
        { start: 2, end: 11, id: 'time' },
        { start: 11, end: 24, id: 'demo' },
      ]),
    ).toEqual([
      { text: 'a ', marked: false, parts: [[]] },
      { text: '20 minute side by side', marked: true, parts: [['time'], ['demo']] },
      { text: '.', marked: false, parts: [[]] },
    ])
  })

  it('merges overlapping spans', () => {
    expect(
      texts('I hear you, what budget?', [
        { start: 0, end: 10, id: 'ack' },
        { start: 7, end: 23, id: 'probe' },
      ]),
    ).toEqual([
      {
        text: 'I hear you, what budget',
        marked: true,
        parts: [['ack'], ['ack', 'probe'], ['probe']],
      },
      { text: '?', marked: false, parts: [[]] },
    ])
  })

  it('bridges a gap of spaces between two marks so it does not show as a hole', () => {
    expect(
      texts('20 minute  side by side', [
        { start: 0, end: 9, id: 'time' },
        { start: 11, end: 23, id: 'demo' },
      ]),
    ).toEqual([{ text: '20 minute  side by side', marked: true, parts: [['time'], [], ['demo']] }])
  })

  it('keeps marks apart across words or a line break', () => {
    const runs = texts('one two\nthree', [
      { start: 0, end: 3, id: 'a' },
      { start: 4, end: 7, id: 'b' },
      { start: 8, end: 13, id: 'c' },
    ])
    expect(runs.map(({ text, marked }) => [text, marked])).toEqual([
      ['one two', true],
      ['\n', false],
      ['three', true],
    ])
  })

  it('returns one plain run without spans', () => {
    expect(texts('plain', [])).toEqual([{ text: 'plain', marked: false, parts: [[]] }])
  })
})
