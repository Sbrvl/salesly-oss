import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Explainable } from '../components/landing/explainable'
import { Hero } from '../components/landing/hero'
import { ClosingCta } from '../components/landing/site-footer'
import { LevelSummary } from '../components/history/level-summary'
import { Wordmark } from '../components/logo'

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

type Pair = [foreground: string, background: string]

// Every text pair the UI uses: WCAG 1.4.3 asks 4.5:1.
const textPairs: Pair[] = [
  ...(['bg', 'surface', 'sunken'] as const).flatMap((bg): Pair[] => [
    ['fg', bg],
    ['muted', bg],
  ]),
  ['accent-fg', 'accent'],
  ['accent-fg', 'accent-hover'],
  ['accent-text', 'bg'],
  ['accent-text', 'surface'],
  ['accent-text', 'accent-soft'],
  ['fg', 'accent-soft'],
  ['brand-fg', 'brand'],
  ['ink-fg', 'ink'],
  ['ink-muted', 'ink'],
  ['brand', 'ink'],
  ['ink-fg', 'ink-raised'],
  ['fg', 'mint'],
  ['fg', 'sky'],
  ['fg', 'peach'],
  ['muted', 'mint'],
  ['muted', 'sky'],
  ['muted', 'peach'],
  ...(['missing', 'developing', 'solid', 'strong'] as const).flatMap((level): Pair[] => [
    ['fg', `lvl-${level}`],
    [`lvl-${level}-fg`, `lvl-${level}`],
    [`lvl-${level}-fg`, 'surface'],
  ]),
  ...(['success', 'warning', 'danger'] as const).flatMap((status): Pair[] => [
    [status, 'surface'],
    [status, 'bg'],
  ]),
]

// Controls, focus rings and mark underlines: WCAG 1.4.11 asks 3:1.
const nonTextPairs: Pair[] = [
  ['input', 'bg'],
  ['input', 'surface'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['lvl-developing-line', 'surface'],
  ['lvl-solid-line', 'surface'],
  ['lvl-strong-line', 'surface'],
]

describe.each([':root', '.dark'] as const)('contrast in %s', (theme) => {
  const palette = tokens(theme)
  const ratio = ([fg, bg]: Pair) => {
    expect(palette[fg], `--${fg} is defined`).toBeDefined()
    expect(palette[bg], `--${bg} is defined`).toBeDefined()
    return contrast(palette[fg]!, palette[bg]!)
  }

  it.each(textPairs)('text --%s on --%s clears 4.5:1', (fg, bg) => {
    expect(ratio([fg, bg])).toBeGreaterThanOrEqual(4.5)
  })

  it.each(nonTextPairs)('--%s on --%s clears 3:1', (fg, bg) => {
    expect(ratio([fg, bg])).toBeGreaterThanOrEqual(3)
  })
})

type Oklch = [number, number, number]
const voidTags = new Set(['input', 'br', 'img', 'meta', 'link', 'hr', 'source'])

/** Each highlighter swipe in the markup, with the class lists of its ancestors (outermost first). */
function swipesIn(html: string): string[][][] {
  const stack: string[][] = []
  const found: string[][][] = []
  for (const [, closing, tag, attrs, selfClosing] of html.matchAll(
    /<(\/?)([a-z][\w-]*)([^>]*?)(\/?)>/g,
  )) {
    if (closing) {
      stack.pop()
      continue
    }
    const classes = /class="([^"]*)"/.exec(attrs!)?.[1]?.split(/\s+/) ?? []
    if (classes.includes('swipe')) found.push([...stack, classes])
    if (!selfClosing && !voidTags.has(tag!)) stack.push(classes)
  }
  return found
}

/**
 * The colours a swipe really renders with: text on the highlight, and, where the highlight does not
 * cover the whole line, text on whatever is behind it. Classes are read the way Tailwind applies
 * them, so `dark:` variants win in dark mode.
 */
function swipeContrast(chain: string[][], theme: ':root' | '.dark') {
  const palette = tokens(theme)
  const pick = (classes: string[], prefix: string) => {
    const values = (variant: string) =>
      classes
        .filter((name) => name.startsWith(variant + prefix))
        .map((name) => name.slice(variant.length + prefix.length).split('/')[0]!)
        .filter((name) => palette[name])
    return (theme === '.dark' ? values('dark:') : [])[0] ?? values('')[0]
  }
  const self = chain.at(-1)!
  const text =
    [...chain]
      .reverse()
      .map((classes) => pick(classes, 'text-'))
      .find(Boolean) ?? 'fg'
  const behind =
    chain
      .slice(0, -1)
      .reverse()
      .map((classes) => pick(classes, 'bg-'))
      .find(Boolean) ?? 'bg'
  const custom = self
    .map((name) => /^\[--swipe:oklch\(([\d.]+)_([\d.]+)_([\d.]+)\)\]$/.exec(name))
    .find(Boolean)
  const ink: Oklch = custom
    ? [Number(custom[1]), Number(custom[2]), Number(custom[3])]
    : palette.brand!
  const size = (variant: string) =>
    self
      .map((name) => new RegExp(`^${variant}\\[background-size:100%_([\\d.]+)em\\]$`).exec(name))
      .find(Boolean)?.[1]
  const height = Number((theme === '.dark' && size('dark:')) || size('') || 0)
  return {
    onHighlight: contrast(palette[text]!, ink),
    // A swipe shorter than the line leaves the tops of the letters on the background.
    onBackground: height >= 1 ? Infinity : contrast(palette[text]!, palette[behind]!),
  }
}

describe.each([':root', '.dark'] as const)('highlighted words as rendered in %s', (theme) => {
  const surfaces = {
    wordmark: <Wordmark />,
    'hero headline': <Hero />,
    'ink band title': <Explainable />,
    'closing call to action': <ClosingCta />,
  }
  it.each(Object.entries(surfaces))('%s stays readable', (_, element) => {
    const swipes = swipesIn(renderToStaticMarkup(element))
    for (const chain of swipes) {
      const { onHighlight, onBackground } = swipeContrast(chain, theme)
      expect(onHighlight).toBeGreaterThanOrEqual(4.5)
      expect(onBackground).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('finds the swipes it checks', () => {
    expect(swipesIn(renderToStaticMarkup(<Explainable />))).toHaveLength(1)
    expect(swipesIn(renderToStaticMarkup(<Wordmark />))).toHaveLength(1)
  })
})

describe.each([':root', '.dark'] as const)('history level bars as rendered in %s', (theme) => {
  it('every bar, Missing included, clears 3:1 on the surface and the page', () => {
    const palette = tokens(theme)
    const html = renderToStaticMarkup(<LevelSummary levels={[0, 1, 2, 3]} />)
    const fills = [...html.matchAll(/class="[^"]*\bbg-([a-z-]+)/g)].map((m) => m[1]!)
    expect(fills).toHaveLength(4)
    for (const fill of fills) {
      expect(palette[fill], fill).toBeDefined()
      expect(contrast(palette[fill]!, palette.surface!)).toBeGreaterThanOrEqual(3)
      expect(contrast(palette[fill]!, palette.bg!)).toBeGreaterThanOrEqual(3)
    }
  })
})
