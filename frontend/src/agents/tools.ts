interface Tool {
  label: string
  /**
   * Drawn as lines on a square of 16 by 16. These signs are Aegis' own: they remind of the tool, but
   * are not its logo.
   */
  sign: string
}

/** The tools with a sign of their own, by the name under which they report. */
const TOOLS: Record<string, Tool> = {
  'claude-code': {
    label: 'Claude Code',
    sign: 'M8 1.5V14.5M1.5 8H14.5M3.6 3.6 12.4 12.4M12.4 3.6 3.6 12.4',
  },
  codex: { label: 'Codex', sign: aperture(6.5, 2.9) },
}

/** What to call the tool that an agent runs in, and how to draw it. */
export function toolOf(source: string): Partial<Tool> & { label: string } {
  // Not every name is a tool: "constructor" is also found in an object.
  return Object.hasOwn(TOOLS, source) ? TOOLS[source] : { label: source }
}

/** Two letters for a tool without a sign, such as GE for "gemini-cli". */
export function lettersOf(source: string) {
  return source
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 2)
    .toUpperCase()
}

/** A hexagon with a line from each corner past the middle, like the shutter of a camera. */
function aperture(outer: number, inner: number) {
  const corners = [0, 60, 120, 180, 240, 300]
  const point = (radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180
    const x = 8 + radius * Math.sin(angle)
    const y = 8 - radius * Math.cos(angle)
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return [
    `M${corners.map((corner) => point(outer, corner)).join('L')}Z`,
    ...corners.map(
      (corner) => `M${point(outer, corner)}L${point(inner, corner + 75)}`,
    ),
  ].join('')
}
