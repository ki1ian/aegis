import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ToolSign } from './ToolSign.tsx'

const show = (source: string) => {
  render(<ToolSign source={source} />)
  const sign = screen.getByRole('img')
  return {
    name: sign.getAttribute('aria-label'),
    drawing: sign.querySelector('path')?.getAttribute('d'),
    letters: sign.dataset.letters,
  }
}

describe('ToolSign', () => {
  afterEach(cleanup)

  it('draws a sign of its own for each supported tool', () => {
    const claudeCode = show('claude-code')
    cleanup()
    const codex = show('codex')

    expect(claudeCode).toMatchObject({
      name: 'Claude Code',
      letters: undefined,
    })
    expect(codex).toMatchObject({ name: 'Codex', letters: undefined })
    expect(claudeCode.drawing).toBeTruthy()
    expect(codex.drawing).toBeTruthy()
    expect(codex.drawing).not.toBe(claudeCode.drawing)
  })

  it.each([
    ['gemini-cli', 'GE'],
    ['x-1', 'X1'],
    ['écoute', 'ÉC'],
    ['constructor', 'CO'],
  ])('shows two letters for any other tool, such as %s', (source, letters) => {
    expect(show(source)).toEqual({
      name: source,
      drawing: undefined,
      letters,
    })
  })
})
