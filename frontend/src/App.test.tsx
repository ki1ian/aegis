import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App.tsx'
import { PRODUCT_NAME } from './product.ts'

afterEach(cleanup)

describe('App', () => {
  it('shows the product name as the page heading', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      PRODUCT_NAME,
    )
  })
})
