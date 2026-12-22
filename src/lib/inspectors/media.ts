export function dimensions(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.length)
  if (
    b.length >= 24 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(12) === 0x49484452
  )
    return {
      width: v.getUint32(16),
      height: v.getUint32(20),
      type: 'png' as const,
    }
  if (b[0] !== 255 || b[1] !== 216) return
  let i = 2
  while (i + 4 <= b.length) {
    if (b[i++] !== 255) return
    while (b[i] === 255) i++
    const m = b[i++]
    if (i + 2 > b.length || m === 218 || m === 217) return
    if (m === 1 || (m >= 208 && m <= 216)) continue
    const n = v.getUint16(i)
    if (n < 2 || i + n > b.length) return
    if (n >= 8 && m >= 192 && m <= 207 && ![196, 200, 204].includes(m))
      return {
        width: v.getUint16(i + 5),
        height: v.getUint16(i + 3),
        type: 'jpeg' as const,
      }
    i += n
  }
}
export function eligible(name: string, b: Uint8Array) {
  const d = dimensions(b)
  if (
    !d ||
    !d.width ||
    !d.height ||
    b.length <= 200 * 1024 ||
    d.width * d.height > 40000000 ||
    Math.max(d.width, d.height) > 16384
  )
    return false
  if (d.type === 'jpeg') return /\.jpe?g$/i.test(name)
  if (!/\.png$/i.test(name)) return false
  const view = new DataView(b.buffer, b.byteOffset, b.length)
  for (let i = 8; i + 12 <= b.length;) {
    const tag = view.getUint32(i + 4)
    if (tag === 0x6163544c) return false
    if (tag === 0x49444154) return true
    i += view.getUint32(i) + 12
  }
  return false
}
