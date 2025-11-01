import { describe, expect, it, vi } from 'vitest'
import { widgetCallbacks } from '../components/turnstile'

describe('Turnstile callbacks', () => {
  it('passes a solved token through', () => {
    const onToken = vi.fn()
    widgetCallbacks(onToken, vi.fn()).callback('token')
    expect(onToken).toHaveBeenCalledWith('token')
  })

  it('clears the token and reports an error the visitor can act on', () => {
    const onToken = vi.fn()
    const onError = vi.fn()
    widgetCallbacks(onToken, onError)['error-callback']()
    expect(onToken).toHaveBeenCalledWith(null)
    expect(onError).toHaveBeenCalledOnce()
  })

  it('only clears the token when it expires', () => {
    const onToken = vi.fn()
    const onError = vi.fn()
    widgetCallbacks(onToken, onError)['expired-callback']()
    expect(onToken).toHaveBeenCalledWith(null)
    expect(onError).not.toHaveBeenCalled()
  })
})
