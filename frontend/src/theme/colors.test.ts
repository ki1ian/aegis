import { describe, expect, it } from 'vitest'
import themes from './themes.css?raw'

const componentStyles = import.meta.glob<string>('../**/*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** The colors that the rule with this selector sets, by name. */
function palette(selector: string) {
  const rule = themes.slice(themes.indexOf(`\n${selector}`))
  const body = rule.slice(rule.indexOf('{'), rule.indexOf('}'))
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  )
}

/** How bright a color looks, from 0 to 1, as WCAG 2.2 defines it. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const part = parseInt(hex.slice(start, start + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(one: string, other: string) {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

const TEXTS = [
  'text',
  'text-soft',
  'active',
  'idle',
  'waiting',
  'fault',
  'offline',
]
const BACKGROUNDS = ['page', 'bar', 'panel', 'panel-head', 'tint-waiting']

describe('colors', () => {
  it('measures contrast as WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  it.each([
    ['dark', ':root,'],
    ['light', ":root[data-theme='light'],"],
  ])('can be read in the %s palette (WCAG AA)', (_, selector) => {
    const colors = palette(selector)
    const tooWeak = TEXTS.flatMap((text) =>
      BACKGROUNDS.map((background) => ({
        pair: `${text} on ${background}`,
        contrast: contrast(colors[text], colors[background]),
      })),
    ).filter((result) => !(result.contrast >= 4.5))

    expect(tooWeak).toEqual([])
  })

  it('can be read on an alarm (WCAG AA)', () => {
    const { panel } = palette("[data-surface='alarm'] {\n  --panel")
    const colors = palette(':root,')

    for (const text of ['text', 'text-soft', 'fault', 'active']) {
      expect(contrast(colors[text], panel), text).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('can be read on the map (WCAG AA)', () => {
    const { panel } = palette(
      ":root[data-theme='command'] [data-surface='map'],",
    )
    const colors = palette(':root,')

    for (const text of TEXTS) {
      expect(contrast(colors[text], panel), text).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('come from the theme in every component', () => {
    expect(Object.keys(componentStyles).length).toBeGreaterThan(0)
    for (const [file, css] of Object.entries(componentStyles)) {
      expect(css, file).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/i)
    }
  })
})
