import { beforeAll, afterAll, expect, test, vi } from 'vitest'
import { Blob } from 'node:buffer'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { shrink } from '../src/lib/cleaners/images'
import { demo } from '../src/lib/demo'
import { inspect } from '../src/lib'
import { available } from '../src/lib/model'
import { standalone } from '../src/lib/report'

beforeAll(() => {
  vi.stubGlobal('Blob', Blob)
  vi.stubGlobal('createImageBitmap', async (b: Blob) =>
    Object.assign(await loadImage(Buffer.from(await b.arrayBuffer())), {
      close() {},
    }),
  )
  const create = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) =>
    tag === 'canvas'
      ? (createCanvas(1, 1) as unknown as HTMLCanvasElement)
      : create(tag),
  )
})
afterAll(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
test('resize a translucent PNG and decode output pixels', async () => {
  const c = createCanvas(1100, 700)
  const ctx = c.getContext('2d'),
    frame = ctx.createImageData(1100, 700)
  let seed = 35
  for (let i = 0; i < frame.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    frame.data.set([seed >>> 24, (seed >>> 16) & 255, 120, 128], i)
  }
  ctx.putImageData(frame, 0, 0)
  const b = new Uint8Array(c.toBuffer('image/png'))
  const out = await shrink('alpha.png', b, 550, 0.75)
  expect(out.length).toBeLessThan(b.length)
  const result = await loadImage(Buffer.from(out))
  expect([result.width, result.height]).toEqual([550, 350])
  ctx.clearRect(0, 0, 1100, 700)
  ctx.drawImage(result, 0, 0)
  expect(ctx.getImageData(100, 100, 1, 1).data[3]).toBe(128)
  expect(await shrink('wrong.svg', b, 550, 0.75)).toBe(b)
})
test.each(['docx', 'pptx', 'pdf'] as const)(
  'full demo and copy preview %s',
  async (format) => {
    const data = await demo(format)
    const s = await inspect(data, '<img onerror=alert()>.' + format)
    const html = standalone(s.report, (_, en) => en)
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
    const result = await s.clean({
      selected: available(s.report),
      max: 1440,
      quality: 0.75,
    })
    expect(result.changes.length).toBeGreaterThan(0)
    if (format !== 'pdf') {
      expect(result.changes.some((c) => c.action === 'images')).toEqual(true)
      expect(result.data.length).toBeLessThan(data.length)
    }
  },
)
