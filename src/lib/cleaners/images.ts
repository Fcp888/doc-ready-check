import { dimensions, eligible } from '../inspectors/media'
export async function shrink(
  name: string,
  b: Uint8Array,
  max: number,
  quality: number,
) {
  if (!eligible(name, b)) return b
  const type = dimensions(b)!.type
  const mime = 'image/' + type
  const img = await createImageBitmap(new Blob([b.slice()], { type: mime }))
  try {
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    canvas.width = width
    canvas.height = height
    try {
      const ctx = canvas.getContext('2d', { alpha: true })!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, width, height)
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, quality),
      )
      if (!blob || blob.type !== mime || blob.size >= b.length) return b
      const out = new Uint8Array(await blob.arrayBuffer())
      const d = dimensions(out)
      return d?.type === type && d.width === width && d.height === height
        ? out
        : b
    } finally {
      canvas.width = 0
      canvas.height = 0
    }
  } finally {
    img.close()
  }
}
