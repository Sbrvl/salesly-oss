export const levelLabels = ['Missing', 'Developing', 'Solid', 'Strong'] as const
export type Level = 0 | 1 | 2 | 3

/** Maps a 0-100 score to the nearest rubric level; the score is the weighted mean of levels scaled to 100. */
export function levelForScore(score: number): Level {
  return Math.min(3, Math.max(0, Math.round((score / 100) * 3))) as Level
}
