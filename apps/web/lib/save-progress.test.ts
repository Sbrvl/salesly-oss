import { describe, expect, it } from 'vitest'
import { emailSavedNow } from './save-progress'

describe('emailSavedNow', () => {
  it('treats a lowercased email on the user as saved, whatever case was typed', () => {
    expect(emailSavedNow({ is_anonymous: true, email: 'me@company.com' }, 'Me@Company.com')).toBe(
      true,
    )
  })

  it('treats an account that is no longer anonymous as saved', () => {
    expect(emailSavedNow({ is_anonymous: false, email: 'me@company.com' }, 'other@x.com')).toBe(
      true,
    )
  })

  it('waits for confirmation while the guest has no email yet', () => {
    expect(emailSavedNow({ is_anonymous: true, email: '' }, 'me@company.com')).toBe(false)
    expect(emailSavedNow({ is_anonymous: true }, 'me@company.com')).toBe(false)
  })
})
