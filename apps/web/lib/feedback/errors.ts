import { MIN_ANSWER_WORDS } from '../schemas'

export type AttemptErrorKind =
  | 'auth'
  | 'profile'
  | 'archived'
  | 'round_conflict'
  | 'round_abandoned'
  | 'rate_limit'
  | 'budget'
  | 'unavailable'
  | 'model'
  | 'invalid'
  | 'too_short'
  | 'network'
  | 'interrupted'

export type AttemptError = { kind: AttemptErrorKind; title: string; message: string }

const errors: Record<AttemptErrorKind, Omit<AttemptError, 'kind'>> = {
  auth: {
    title: 'Your session has ended',
    message: 'Sign in again to get feedback. Your answer is kept on this device.',
  },
  profile: {
    title: 'Finish your profile first',
    message:
      'The coach grades against your product and role, and one of them is missing. Your answer is kept.',
  },
  archived: {
    title: 'This scenario is retired',
    message: 'It no longer takes new answers. Your past attempts on it stay in your history.',
  },
  round_conflict: {
    title: 'Already answered in this round',
    message: 'Each moment in a round is graded once. Reload to go to the next moment.',
  },
  round_abandoned: {
    title: 'Round ended: you started a new one',
    message:
      'Starting a round ends the one before it, so this moment takes no more answers. Your answer is kept on this device.',
  },
  rate_limit: {
    title: 'Daily limit reached',
    message:
      'You have used today’s attempts. The limit is a rolling 24 hours, so a slot frees up 24 hours after your earliest attempt today. Your answer is kept.',
  },
  budget: {
    title: 'Practice is paused for everyone',
    message:
      'Salesly has used today’s grading budget for everyone, so this is not about your account. Your answer is kept; try again later.',
  },
  unavailable: {
    title: 'The coach is not reachable',
    message: 'Nothing was graded. Your answer is kept, so you can retry in a moment.',
  },
  model: {
    title: 'Couldn’t score this answer',
    message: 'The grader could not finish, so nothing was scored. Your answer is kept. Retry.',
  },
  invalid: {
    title: 'This answer could not be sent',
    message: 'Check that it is not empty and not too long, then try again.',
  },
  too_short: {
    title: 'Add a little more',
    message: `The coach needs at least ${MIN_ANSWER_WORDS} words to grade an answer. Your answer is kept.`,
  },
  interrupted: {
    title: 'Your last answer was interrupted',
    message: 'It was not graded. The answer is back in the box, so you can send it again as it is.',
  },
  network: {
    title: 'The connection dropped',
    message: 'Feedback stopped arriving. Your answer is kept. Retry when you are back online.',
  },
}

export function attemptError(kind: AttemptErrorKind, message?: string): AttemptError {
  return { kind, ...errors[kind], ...(message ? { message } : {}) }
}

/** A reset time as the user's local clock time, with the weekday when it is not today. */
export function localTime(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const sameDay = at.toDateString() === now.toDateString()
  return at.toLocaleString(undefined, {
    ...(sameDay ? {} : { weekday: 'short' }),
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** Maps a refused POST /api/attempts, with the proxy's `{error, resets_at}` body, to what the user can do. */
export function errorForStatus(
  status: number,
  body?: { error?: string; resets_at?: string } | null,
  now = new Date(),
): AttemptError {
  if (status === 401) return attemptError('auth')
  if (status === 429) {
    const kind = body?.error === 'budget' ? 'budget' : 'rate_limit'
    if (!body?.resets_at) return attemptError(kind)
    const again = `You can practise again at ${localTime(body.resets_at, now)}.`
    return attemptError(
      kind,
      kind === 'budget'
        ? `Salesly has used today’s grading budget for everyone, so this is not about your account. ${again} Your answer is kept.`
        : `You have used today’s attempts. ${again} Your answer is kept.`,
    )
  }
  if (status === 409) {
    if (body?.error === 'profile_incomplete') return attemptError('profile')
    return attemptError(body?.error === 'round_abandoned' ? 'round_abandoned' : 'round_conflict')
  }
  if (status === 422) {
    if (body?.error === 'archived') return attemptError('archived')
    return attemptError(body?.error === 'invalid' ? 'invalid' : 'too_short')
  }
  if (status === 400 || status === 403 || status === 404) {
    return attemptError('invalid')
  }
  return attemptError('unavailable')
}
