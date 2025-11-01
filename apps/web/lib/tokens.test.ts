import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(import.meta.dirname, '../app/globals.css'), 'utf8')

function tokens(selector: ':root' | '.dark'): Record<string, [number, number, number]> {
  const block = css.slice(
    css.indexOf(`${selector} {`),
    css.indexOf('}', css.indexOf(`${selector} {`)),
  )
  const entries = [...block.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);/g)]
  return Object.fromEntries(
    entries.map(([, name, l, c, h]) => [name, [Number(l), Number(c), Number(h)]]),
  )
}

/** OKLCH to relative luminance (WCAG), through linear sRGB clamped to gamut. */
function luminance([l, c, h]: [number, number, number]): number {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const lms = [
    l + 0.3963377774 * a + 0.2158037573 * b,
    l - 0.1055613458 * a - 0.0638541728 * b,
    l - 0.0894841775 * a - 1.291485548 * b,
  ].map((value) => value ** 3) as [number, number, number]
  const [L, M, S] = lms
  const rgb = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ].map((value) => Math.min(1, Math.max(0, value)))
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!
}

function contrast(x: [number, number, number], y: [number, number, number]): number {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

describe('form control borders (WCAG 1.4.11)', () => {
  it.each([':root', '.dark'] as const)('--input clears 3:1 on surface and bg in %s', (theme) => {
    const { input, surface, bg } = tokens(theme)
    expect(contrast(input!, surface!)).toBeGreaterThanOrEqual(3)
    expect(contrast(input!, bg!)).toBeGreaterThanOrEqual(3)
  })
})
