import {
  PDFArray,
  PDFDict,
  PDFRef,
  PDFStream,
  type PDFContext,
  type PDFObject,
} from 'pdf-lib'
import { inspectPDF, annotations, get, key, load, str } from '../inspectors/pdf'
import { type Options, type Report, type Change, validate } from '../model'
// Compare live objects before and after detaching the selected entries.
// This also handles indirect note text, popups and shared appearance streams.
function reachable(ctx: PDFContext) {
  const pending: (PDFObject | undefined)[] = Object.values(ctx.trailerInfo)
  const seen = new Set<PDFObject>()
  while (pending.length) {
    const obj = pending.pop()
    if (!obj || seen.has(obj)) continue
    seen.add(obj)
    if (obj instanceof PDFRef) pending.push(ctx.lookup(obj))
    else if (obj instanceof PDFStream) pending.push(obj.dict)
    else if (obj instanceof PDFDict)
      for (const [, v] of obj.entries()) pending.push(v)
    else if (obj instanceof PDFArray)
      for (const v of obj.asArray()) pending.push(v)
  }
  return seen
}
export async function cleanPDF(input: Uint8Array, r: Report, opts: Options) {
  validate(r, opts)
  const doc = await load(input),
    ctx = doc.context
  const changes: Change[] = []
  const before = reachable(ctx)
  const detached = new Set<PDFObject>()
  if (opts.selected.includes('info')) {
    const info = ctx.trailerInfo.Info
    const dict = ctx.lookup(info, PDFDict)
    for (const k of dict.keys()) {
      changes.push({ action: 'info', location: 'Info', detail: k.decodeText() })
    }
    delete ctx.trailerInfo.Info
    detached.add(dict)
  }
  if (opts.selected.includes('xmp')) {
    const ref = doc.catalog.get(key('Metadata'))
    doc.catalog.delete(key('Metadata'))
    if (ref) detached.add(ref)
    changes.push({ action: 'xmp', location: 'Catalog', detail: '/Metadata' })
  }
  if (opts.selected.includes('sticky')) {
    const list = annotations(doc)
    const removed = new Set<PDFDict>()
    for (const { dict } of list)
      if (str(get(dict, 'Subtype')) === 'Text') {
        removed.add(dict)
        const popup = get(dict, 'Popup')
        if (popup instanceof PDFDict && str(get(popup, 'Subtype')) === 'Popup')
          removed.add(popup)
      }
    for (const { dict, index, array, location } of list.reverse()) {
      if (
        str(get(dict, 'Subtype')) === 'Popup' &&
        removed.has(get(dict, 'Parent') as PDFDict)
      )
        removed.add(dict)
      if (!removed.has(dict)) continue
      changes.push({
        action: 'sticky',
        location,
        detail: str(get(dict, 'Subtype')),
      })
      array.remove(index)
    }
    for (const d of removed) detached.add(d)
  }
  const after = reachable(ctx)
  for (const obj of detached) if (after.has(obj)) throw Error('unsafe')
  for (const obj of before)
    if (obj instanceof PDFRef && !after.has(obj)) ctx.delete(obj)
  const data = await doc.save({
    addDefaultPage: false,
    updateFieldAppearances: false,
  })
  const report = await inspectPDF(data, r.name)
  if (
    report.locked ||
    report.findings.some((f) => f.action && opts.selected.includes(f.action))
  )
    throw Error('unsafe')
  return { data, report, changes }
}
