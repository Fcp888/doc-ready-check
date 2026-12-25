import {
  type Action,
  type Report,
  type Options,
  type Change,
  validate,
} from '../model'
import {
  openPack,
  all,
  attr,
  isComment,
  isNote,
  isThumbnail,
  relPath,
  slides,
  metaAction,
  safeDecodeURI,
} from '../package'
import { inspectOffice } from '../inspectors/office'
import { shrink } from './images'
import { dimensions } from '../inspectors/media'

export async function cleanOffice(input: Uint8Array, r: Report, opts: Options) {
  validate(r, opts)
  const p = await openPack(input)
  const { zip, docs, edges, paths } = p
  const has = (a: Action) => opts.selected.includes(a)
  const changes: Change[] = []
  const dirty = new Set<string>()
  const remove = new Map<string, Action>()
  function change(action: Action, location: string, detail: string) {
    changes.push({ action, location, detail })
    dirty.add(location)
  }
  for (const path of paths) {
    if (has('custom') && path === 'docProps/custom.xml')
      remove.set(path, 'custom')
    if (
      has('comments') &&
      (isComment(path) ||
        (/^xl\/drawings\/.*\.vml$/i.test(path) &&
          edges.some(
            (e) =>
              e.target === path &&
              edges.some((c) => c.source === e.source && isComment(c.target)),
          )))
    )
      remove.set(path, 'comments')
    if (has('notes') && isNote(path)) remove.set(path, 'notes')
  }
  if (has('thumbnail')) {
    const thumbnails = new Set<string>([
      ...paths.filter(isThumbnail),
      ...edges
        .filter((e) => !e.external && !e.source && e.type === 'thumbnail')
        .map((e) => e.target),
    ])
    for (const path of thumbnails) {
      if (edges.some((e) => !e.external && e.target === path && e.source !== ''))
        throw Error('unsafe')
      remove.set(path, 'thumbnail')
    }
  }
  if (has('slides')) {
    for (const slide of slides(p).filter((s) => s.hidden)) {
      remove.set(slide.path, 'slides')
      slide.node.remove()
      change('slides', 'ppt/presentation.xml', '#' + slide.index)
    }
  }
  // Discard private parts owned exclusively by removed slides, notes or comments.
  let grew = true
  while (grew) {
    grew = false
    for (const e of edges) {
      if (e.external || !remove.has(e.source) || remove.has(e.target)) continue
      if (!(
        isNote(e.target) ||
        isComment(e.target) ||
        /\/(media|embeddings|charts|diagrams|tags)\//.test(e.target)
      ))
        continue
      if (
        edges.some(
          (other) =>
            !other.external &&
            other.target === e.target &&
            !remove.has(other.source),
        )
      )
        continue
      remove.set(e.target, remove.get(e.source)!)
      grew = true
    }
  }
  for (const [path, a] of remove) {
    const rel = relPath(path)
    if (zip.file(rel)) remove.set(rel, a)
  }
  for (const e of edges) {
    if (e.external || !remove.has(e.target) || remove.has(e.source)) continue
    const a = remove.get(e.target)!
    for (const n of all(docs.get(e.source))) {
      if (
        !Array.from(n.attributes).some(
          (k) => k.namespaceURI?.endsWith('/relationships') && k.value === e.id,
        )
      )
        continue
      if (n.localName === 'legacyDrawing' && a === 'comments') {
        n.remove()
        change(a, e.source, 'legacyDrawing ' + e.id)
      } else throw Error('unsafe')
    }
    e.element.remove()
    change(a, e.path, e.id + ' → ' + e.target)
  }
  const types = '[Content_Types].xml'
  for (const n of all(docs.get(types), 'Override')) {
    const raw = attr(n, 'PartName').replace(/^\//, '')
    const path = remove.has(raw) ? raw : safeDecodeURI(raw)
    if (remove.has(path)) {
      n.remove()
      change(remove.get(path)!, types, path)
    }
  }
  for (const [path, action] of remove) {
    zip.remove(path)
    change(action, path, '−')
  }
  for (const [path, d] of docs) {
    if (remove.has(path)) continue
    if (/^docProps\/(core|app)\.xml$/.test(path)) {
      for (const el of Array.from(d.documentElement.children)) {
        if (
          path === 'docProps/app.xml' &&
          ((has('slides') &&
            [
              'Slides',
              'HiddenSlides',
              'TitlesOfParts',
              'HeadingPairs',
            ].includes(el.localName)) ||
            ((has('slides') || has('notes')) && el.localName === 'Notes'))
        ) {
          el.remove()
          change(has('slides') ? 'slides' : 'notes', path, el.localName)
          continue
        }
        const a = metaAction(el.localName)
        if (a && has(a)) {
          el.remove()
          change(a, path, el.localName)
        }
      }
    }
    if (!path.startsWith('word/')) continue
    if (has('comments')) {
      for (const tag of [
        'commentRangeStart',
        'commentRangeEnd',
        'commentReference',
        'annotationRef',
      ]) {
        const nodes = all(d, tag)
        if (nodes.length) change('comments', path, tag + ' × ' + nodes.length)
        nodes.forEach((n) => n.remove())
      }
    }
    if (has('accept')) {
      for (const n of [...all(d, 'ins'), ...all(d, 'del')]) {
        change('accept', path, n.localName + ' #' + attr(n, 'id'))
        if (n.localName === 'del') n.remove()
        else n.replaceWith(...Array.from(n.childNodes))
      }
    }
  }
  for (const path of dirty) {
    if (remove.has(path)) continue
    const xml = new XMLSerializer().serializeToString(docs.get(path)!)
    zip.file(path, xml.replace(/^<\?xml[^?]*\?>/, ''))
  }
  if (has('images')) {
    for (const f of r.findings.filter(
      (f) => f.action === 'images' && !remove.has(f.location),
    )) {
      const entry = zip.files[f.location]
      const b = await entry.async('uint8array')
      const out = await shrink(f.location, b, opts.max, opts.quality)
      if (out === b) continue
      const d = dimensions(out)!
      zip.file(f.location, out)
      change(
        'images',
        f.location,
        b.length +
          ' → ' +
          out.length +
          ' B · ' +
          d.width +
          ' × ' +
          d.height +
          ' px',
      )
    }
  }
  if (!changes.length) throw Error('noSavings')
  const data = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  })
  const report = await inspectOffice(data, r.name, r.format)
  if (
    report.locked ||
    report.findings.some(
      (f) => f.action && f.action !== 'images' && has(f.action),
    )
  )
    throw Error('unsafe')
  return { data, report, changes }
}
