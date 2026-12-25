import {
  PDFDocument,
  PDFDict,
  PDFName,
  PDFArray,
  PDFString,
  PDFHexString,
  PDFRawStream,
  decodePDFRawStream,
  type PDFObject,
} from 'pdf-lib'
import { reportFor, preview, pageSize, linkLevel } from '../model'
import { all, xml, textOf } from '../package'
export const key = PDFName.of
export const get = (d: PDFDict, k: string) => d.lookup(key(k))
export function str(o?: PDFObject) {
  return o instanceof PDFString ||
    o instanceof PDFHexString ||
    o instanceof PDFName
    ? o.decodeText()
    : (o?.toString() ?? '')
}
export const load = (input: Uint8Array) =>
  PDFDocument.load(input, { updateMetadata: false, throwOnInvalidObject: true })
function hasByteRange(input: Uint8Array): boolean {
  const decoder = new TextDecoder('latin1')
  const chunk = 262144
  const overlap = 256
  for (let i = 0; i < input.byteLength; i += chunk - overlap) {
    const end = Math.min(input.byteLength, i + chunk)
    if (/\/ByteRange\s*\[/.test(decoder.decode(input.subarray(i, end))))
      return true
    if (end === input.byteLength) break
  }
  return false
}
export function annotations(doc: PDFDocument) {
  return doc.getPages().flatMap((page, i) => {
    const array = get(page.node, 'Annots')
    if (!(array instanceof PDFArray)) return []
    return array.asArray().flatMap((ref, index) => {
      const dict = doc.context.lookupMaybe(ref, PDFDict)
      if (!dict) return []
      return [
        {
          array,
          index,
          dict,
          location: '#' + (i + 1) + ' · ' + (index + 1),
        },
      ]
    })
  })
}
export async function inspectPDF(input: Uint8Array, name: string) {
  const r = reportFor(name, 'pdf', input.length)
  const add = (
    ...args: [
      string,
      import('../model').Level,
      string,
      string,
      import('../model').Action?,
    ]
  ) => {
    const [key, level, location, value, action] = args
    r.findings.push({ key, level, location, value, action })
  }
  let doc: PDFDocument
  try {
    doc = await load(input)
  } catch (err) {
    if (!/encrypted/i.test(String(err))) throw Error('package')
    r.locked = 'encrypted'
    add('encrypted', 'risk', 'PDF', 'Encrypted')
    return r
  }
  const ctx = doc.context
  const info = ctx.lookup(ctx.trailerInfo.Info)
  if (info instanceof PDFDict)
    for (const [k, v] of info.entries())
      add(
        'meta',
        'review',
        'Info · ' + k.decodeText(),
        str(ctx.lookup(v)),
        'info',
      )
  const xmp = get(doc.catalog, 'Metadata')
  if (xmp) {
    let value = ''
    if (xmp instanceof PDFRawStream) {
      try {
        const d = xml(
          new TextDecoder().decode(decodePDFRawStream(xmp).decode()),
        )
        for (const el of all(d, 'Description')) {
          for (const a of Array.from(el.attributes))
            if (a.prefix !== 'xmlns' && a.value)
              value += a.name + ' = ' + a.value + '\n'
          for (const n of Array.from(el.children))
            value += n.nodeName + ' = ' + textOf(n).trim() + '\n'
        }
      } catch {
        /* unknown XML encoding or filter */
      }
    }
    add('xmp', 'review', 'Catalog /Metadata', value || 'XMP', 'xmp')
  }
  const pages = doc.getPages()
  add('pages', 'detail', 'PDF', String(pages.length))
  const sizes = pages.map((p) => {
    const { width, height } = p.getSize()
    const [w, h] =
      p.getRotation().angle % 180 ? [height, width] : [width, height]
    const factor = ((Number(str(get(p.node, 'UserUnit'))) || 1) * 25.4) / 72
    return pageSize(w * factor, h * factor)
  })
  const mixed = new Set(sizes).size > 1
  sizes.forEach((v, i) =>
    add(
      'paper',
      mixed || v.startsWith('Other') ? 'review' : 'detail',
      '#' + (i + 1),
      v,
    ),
  )
  let signed = !!get(doc.catalog, 'Perms') || hasByteRange(input)
  const form = get(doc.catalog, 'AcroForm')
  const visited = new Set<PDFDict>()
  function fields(a: PDFObject | undefined, parent: string) {
    if (!(a instanceof PDFArray)) return
    for (const ref of a.asArray()) {
      const d = ctx.lookupMaybe(ref, PDFDict)
      if (!d || visited.has(d)) continue
      visited.add(d)
      const field = str(get(d, 'T')),
        type = str(get(d, 'FT'))
      if (type === 'Sig') signed = true
      if (field || type) add('form', 'review', parent + field, type)
      fields(get(d, 'Kids'), parent + field + '.')
    }
  }
  if (form instanceof PDFDict) {
    fields(get(form, 'Fields'), '')
    if (get(form, 'SigFlags')) signed = true
    if (!visited.size) add('form', 'review', 'AcroForm', '—')
  }
  for (const [ref, d] of ctx.enumerateIndirectObjects()) {
    if (!(d instanceof PDFDict)) continue
    if (
      ['Sig', 'DocTimeStamp'].includes(str(get(d, 'Type'))) ||
      str(get(d, 'FT')) === 'Sig' ||
      d.has(key('ByteRange'))
    )
      signed = true
    if (d.has(key('EF')))
      add(
        'attachment',
        'risk',
        ref.toString(),
        str(get(d, 'UF') || get(d, 'F')),
      )
  }
  const names = get(doc.catalog, 'Names')
  if (
    names instanceof PDFDict &&
    get(names, 'EmbeddedFiles') &&
    !r.findings.some((f) => f.key === 'attachment')
  )
    add('attachment', 'risk', 'Names', 'EmbeddedFiles')
  for (const { dict, location } of annotations(doc)) {
    const type = str(get(dict, 'Subtype'))
    const action = get(dict, 'A')
    if (action instanceof PDFDict && get(action, 'URI')) {
      const uri = str(get(action, 'URI'))
      add('link', linkLevel(uri), location, uri)
    }
    if (get(dict, 'IRT')) r.blocked.sticky = 'replies'
    if (str(get(dict, 'FT')) === 'Sig') signed = true
    const detail = [type, str(get(dict, 'T')), str(get(dict, 'Contents'))]
      .filter(Boolean)
      .join(' · ')
    add(
      'annotation',
      type === 'Link' || type === 'Widget' ? 'detail' : 'review',
      location,
      preview(detail),
      type === 'Text' ? 'sticky' : undefined,
    )
  }
  if (signed) {
    r.locked = 'signed'
    add('signed', 'risk', 'PDF', 'Signature / SigFlags')
  }
  return r
}
