import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PRODUCT_NAME } from './src/product.ts'

const read = (file: string) => readFileSync(join('public', file))
const manifest = JSON.parse(read('manifest.json').toString())

/** What browsers ask for before they offer to install a page as an app. */
describe('the manifest', () => {
  it('describes an app with a window of its own', () => {
    expect(manifest).toMatchObject({
      name: PRODUCT_NAME,
      display: 'standalone',
      start_url: '.',
    })
    expect(readFileSync('index.html', 'utf8')).toContain(
      '<link rel="manifest" href="/manifest.json" />',
    )
  })

  it('has icons in the sizes that it promises', () => {
    const sizes = (manifest.icons as { src: string; sizes: string }[])
      .filter(({ src }) => src.endsWith('.png'))
      .map(({ src, sizes }) => {
        // A PNG file has its width and height at this place.
        const png = read(src)
        expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes)
        return sizes
      })
    expect(sizes).toEqual(['192x192', '512x512'])
    expect(existsSync('public/icons/icon.svg')).toBe(true)
  })
})
