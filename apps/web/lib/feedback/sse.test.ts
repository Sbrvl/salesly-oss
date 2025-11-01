import { describe, expect, it } from 'vitest'
import { createSseParser, toCoachEvent } from './sse'

describe('createSseParser', () => {
  it('parses events split across chunks', () => {
    const parse = createSseParser()
    expect(parse('event: stage\ndata: {"stage":')).toEqual([])
    expect(parse('"grading"}\n\nevent: done\n')).toEqual([
      { event: 'stage', data: '{"stage":"grading"}' },
    ])
    expect(parse('data: {"status":"evaluated"}\n\n')).toEqual([
      { event: 'done', data: '{"status":"evaluated"}' },
    ])
  })

  it('handles CRLF, comments and multi-line data', () => {
    const parse = createSseParser()
    expect(parse(': ping\r\n\r\nevent: x\r\ndata: a\r\ndata: b\r\n\r\n')).toEqual([
      { event: 'x', data: 'a\nb' },
    ])
  })

  it('defaults the event name to message', () => {
    expect(createSseParser()('data: 1\n\n')).toEqual([{ event: 'message', data: '1' }])
  })
})

describe('toCoachEvent', () => {
  it('types a known event', () => {
    expect(toCoachEvent({ event: 'score', data: '{"score":72}' })).toEqual({
      event: 'score',
      data: { score: 72 },
    })
  })

  it('ignores unknown events and bad JSON', () => {
    expect(toCoachEvent({ event: 'ping', data: '{}' })).toBeNull()
    expect(toCoachEvent({ event: 'score', data: '{oops' })).toBeNull()
    expect(toCoachEvent({ event: 'stage', data: '{"stage":"dancing"}' })).toBeNull()
  })
})
