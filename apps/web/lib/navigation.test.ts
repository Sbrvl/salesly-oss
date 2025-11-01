import { describe, expect, it } from 'vitest'
import { isAppPath, isSameOrigin, safeNextPath } from './navigation'

describe('safeNextPath', () => {
  it.each([
    ['/history', '/history'],
    ['/practice?kind=sales', '/practice?kind=sales'],
    ['//evil.example', '/practice'],
    ['/\\evil.example', '/practice'],
    ['https://evil.example', '/practice'],
    // Decoded forms of next=/%09/evil, /%0A/evil and /%0D/evil: parsers strip these characters.
    ['/\t/evil.example', '/practice'],
    ['/\n/evil.example', '/practice'],
    ['/\r/evil.example', '/practice'],
    ['/\x00/evil.example', '/practice'],
    ['/practice\\..\\evil', '/practice'],
    // Still percent-encoded: stays a harmless on-site path.
    ['/%09/evil.example', '/%09/evil.example'],
    ['/history#latest', '/history#latest'],
    [null, '/practice'],
    ['', '/practice'],
  ])('%s -> %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected)
  })
})

describe('isAppPath', () => {
  it('matches app sections and their children only', () => {
    expect(isAppPath('/practice')).toBe(true)
    expect(isAppPath('/practice/price-objection')).toBe(true)
    expect(isAppPath('/practiced')).toBe(false)
    expect(isAppPath('/login')).toBe(false)
  })
})

describe('isSameOrigin', () => {
  it('accepts the same host and rejects others or a missing header', () => {
    expect(isSameOrigin('https://app.example', 'app.example')).toBe(true)
    expect(isSameOrigin('https://evil.example', 'app.example')).toBe(false)
    expect(isSameOrigin(null, 'app.example')).toBe(false)
    expect(isSameOrigin('not a url', 'app.example')).toBe(false)
  })
})
