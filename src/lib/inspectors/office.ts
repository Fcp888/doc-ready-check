import {
  type Action,
  type Format,
  type Level,
  reportFor,
  bytes,
  linkLevel,
  pageSize,
  preview,
} from '../model'
import {
  openPack,
  all,
  attr,
  textOf,
  slides,
  isComment,
  isMedia,
  isNote,
  isThumbnail,
  simpleEdit,
  metaAction,
} from '../package'
import { dimensions, eligible } from './media'
const common =
  /^(Arial|Helvetica|Calibri|Cambria|Times New Roman|Verdana|Tahoma|Georgia|Courier New|Trebuchet MS|Aptos( Display)?|宋体|SimSun|Microsoft YaHei|微软雅黑)$/i
export async function inspectOffice(
  data: Uint8Array,
  name: string,
  format: Format,
) {
  const p = await openPack(data)
  const { docs, paths, edges, broken, zip, sizes } = p
  const main = {
    docx: 'word/document.xml',
    pptx: 'ppt/presentation.xml',
    xlsx: 'xl/workbook.xml',
    pdf: '',
  }[format]
  if (!docs.has(main) || !edges.some((e) => !e.source && e.target === main))
    throw Error('package')
  const r = reportFor(name, format, data.byteLength)
  const add = (
    key: string,
    level: Level,
    location: string,
    value: string,
    action?: Action,
    size?: number,
  ) => r.findings.push({ key, level, location, value, action, bytes: size })
  if (broken.length) {
    r.locked = 'broken'
    add('broken', 'risk', 'OOXML', broken.join(', '))
  }
  if (
    paths.some((x) => /(_xmlsignatures\/|vbaprojectsignature)/i.test(x)) ||
    edges.some((e) => /digital-signature/i.test(attr(e.element, 'Type')))
  ) {
    r.locked = 'signed'
    add('signed', 'risk', 'OOXML', 'Signature')
  }
  for (const path of paths) {
    if (/\/vbaProject\.bin$/i.test(path)) add('macro', 'risk', path, 'VBA')
    if (/\/embeddings\//.test(path))
      add('object', 'review', path, bytes(sizes.get(path)!))
    if (/^xl\/externalLinks\/[^/]+\.xml$/.test(path))
      add(
        'workbookLink',
        'review',
        path,
        all(docs.get(path), 'sheetName')
          .map((n) => attr(n, 'val'))
          .join(', '),
      )
  }
  for (const e of edges.filter((e) => e.external))
    add('link', linkLevel(e.target), e.path + ' #' + e.id, e.target)
  for (const file of ['core', 'app', 'custom']) {
    const path = 'docProps/' + file + '.xml'
    for (const el of Array.from(
      docs.get(path)?.documentElement.children ?? [],
    )) {
      const key = el.localName,
        custom = file === 'custom',
        val = textOf(el).trim()
      const action = custom ? 'custom' : metaAction(key)
      if (custom || val)
        add(
          custom ? 'custom' : 'meta',
          action === 'identity' || custom
            ? 'risk'
            : action || (file === 'app' && ['Template', 'TotalTime'].includes(key))
              ? 'review'
              : 'detail',
          path + ' · ' + (custom ? attr(el, 'name') : key),
          file === 'app' && key === 'TotalTime' && /^\d+$/.test(val)
            ? `${val} min`
            : val,
          action,
        )
    }
  }
  const thumbnails = new Set<string>([
    ...paths.filter(isThumbnail),
    ...edges
      .filter((e) => !e.external && !e.source && e.type === 'thumbnail')
      .map((e) => e.target),
  ])
  for (const path of thumbnails) {
    if (!sizes.has(path)) continue
    const shared = edges.some((e) => !e.external && e.target === path && e.source !== '')
    if (shared) r.blocked.thumbnail = 'sharedThumbnail'
    add('thumbnail', 'risk', path, bytes(sizes.get(path)!), 'thumbnail', sizes.get(path)!)
  }
  const deck = format === 'pptx' ? slides(p) : []
  const slideLabel = (target: string) => {
    const related = edges
      .filter((e) => e.target === target)
      .map((e) => e.source)
    const nums = deck
      .filter((s) => related.includes(s.path) || s.path === target)
      .map((s) => '#' + s.index)
    return nums.length ? nums.join(', ') + ' · ' + target : target
  }
  if (format === 'pptx') {
    add('slides', 'detail', main, String(deck.length))
    const sizes = all(docs.get(main), 'sldSz').map((e) => [
      +attr(e, 'cx'),
      +attr(e, 'cy'),
    ])
    for (const [w, h] of sizes)
      add(
        'ratio',
        sizes.length !== 1 || !(h > 0) ? 'review' : 'detail',
        main,
        h > 0
          ? w + ' × ' + h + ' EMU · ' + (w / h).toFixed(3) + ':1'
          : w + ' × ' + h + ' EMU',
      )
    if (!sizes.length) add('ratio', 'review', main, '—')
    const hidden = deck.filter((s) => s.hidden)
    if (
      hidden.length === deck.length ||
      all(docs.get(main), 'custShow').length ||
      all(docs.get(main), 'section').length ||
      new Set(deck.map((s) => s.path)).size !== deck.length
    )
      r.blocked.slides = 'complexSlides'
    for (const s of hidden) {
      add(
        'hiddenSlide',
        'risk',
        slideLabel(s.path),
        preview(all(docs.get(s.path), 't').map(textOf).join(' ')),
        'slides',
      )
      if (
        edges.some(
          (e) => e.target === s.path && e.source !== main && !isNote(e.source),
        )
      )
        r.blocked.slides = 'complexSlides'
    }
  }
  const fonts = new Map<string, string>(),
    paper: string[] = []
  const font = (name: string, path: string) => {
    if (name && !name.startsWith('+') && !fonts.has(name)) fonts.set(name, path)
  }
  const authors = new Map(
    all(docs.get('ppt/commentAuthors.xml'), 'cmAuthor').map((a) => [
      attr(a, 'id'),
      attr(a, 'name'),
    ]),
  )
  let edits = 0,
    comments = false,
    complex = false
  for (const [path, d] of docs) {
    if (path.endsWith('.rels')) continue
    if (isNote(path)) {
      const note = all(d, 'sp')
        .filter(
          (s) =>
            !['sldImg', 'sldNum', 'hdr', 'ftr', 'dt'].includes(
              attr(all(s, 'ph')[0], 'type'),
            ),
        )
        .flatMap((s) => all(s, 't').map(textOf))
        .join(' ')
      const value = preview(
        note || (!all(d, 'sp').length ? all(d, 't').map(textOf).join(' ') : ''),
      )
      add('notes', value ? 'risk' : 'detail', slideLabel(path), value, 'notes')
    }
    if (isComment(path)) {
      comments = true
      const list = all(d).filter((e) =>
        ['comment', 'cm', 'threadedComment'].includes(e.localName),
      )
      const names = all(d, 'author').map(textOf)
      for (const c of list) {
        const id = attr(c, 'authorId')
        const who = attr(c, 'author') || names[+id] || authors.get(id) || id
        add(
          'comment',
          'risk',
          slideLabel(path) + (attr(c, 'ref') ? ' · ' + attr(c, 'ref') : ''),
          preview([who, textOf(c)].filter(Boolean).join(' · ')),
          'comments',
        )
      }
      if (!list.length)
        add(
          'commentData',
          'review',
          path,
          preview(textOf(d.documentElement)),
          'comments',
        )
      if (
        /^xl\/(persons|threadedComments)/i.test(path) ||
        /^ppt\/authors/i.test(path) ||
        d.documentElement.namespaceURI?.includes('powerpoint/2018')
      )
        r.blocked.comments = 'complexComments'
    }
    if (format === 'xlsx' && path === main) {
      for (const s of all(d, 'sheet')) {
        const state = attr(s, 'state') || 'visible'
        add(
          'sheet',
          state === 'visible' ? 'detail' : 'risk',
          attr(s, 'name'),
          state,
        )
      }
      for (const n of all(d, 'definedName'))
        add('defined', 'review', attr(n, 'name'), textOf(n))
    }
    if (format === 'xlsx' && path.endsWith('.vml')) {
      const shapes = all(d, 'shape')
      if (
        !shapes.length ||
        shapes.some(
          (s) => attr(all(s, 'ClientData')[0], 'ObjectType') !== 'Note',
        )
      )
        r.blocked.comments = 'complexComments'
    }
    if (path.startsWith('ppt/') || path.startsWith('xl/theme/')) {
      for (const e of all(d)) font(attr(e, 'typeface'), path)
    }
    if (!path.startsWith('word/') || isComment(path)) continue
    if (/^word\/(header|footer)\d*\.xml$/.test(path))
      add('header', 'detail', path, preview(textOf(d.documentElement)))
    for (const e of all(d)) {
      const key = e.localName
      if (key === 'rFonts')
        for (const k of ['ascii', 'hAnsi', 'eastAsia', 'cs'])
          font(attr(e, k), path)
      if (key === 'font') font(attr(e, 'name'), path)
      if (key === 'bookmarkStart')
        add('bookmark', 'detail', path, attr(e, 'name'))
      if (key === 'pgSz')
        paper.push(
          pageSize(
            (+attr(e, 'w') * 25.4) / 1440,
            (+attr(e, 'h') * 25.4) / 1440,
          ),
        )
      if (key === 'vanish' && !/^(0|off|false)$/i.test(attr(e, 'val')))
        add(
          'hiddenText',
          'risk',
          path,
          preview(textOf(e.parentElement?.parentElement ?? undefined)),
        )
      if (key === 'ins' || key === 'del') {
        edits++
        if (!simpleEdit(e)) complex = true
        add(
          'edit',
          'risk',
          path + ' · ' + key,
          preview(attr(e, 'author') + ' · ' + textOf(e)),
          'accept',
        )
      }
      if (
        /^(move|.*Change$|cell(Ins|Del|Merge)|conflict(Ins|Del)|customXml.*Range)/.test(
          key,
        ) ||
        key === 'delInstrText' ||
        (key === 'delText' &&
          e.parentElement?.parentElement?.localName !== 'del')
      ) {
        complex = true
        add('edit', 'risk', path, key + ' ' + preview(textOf(e)), 'accept')
      }
      if (key.startsWith('comment')) comments = true
      if (key === 'p') {
        const value = all(e, 't').map(textOf).join('')
        for (const [test, id] of [
          [/\b(TODO|TBD|XXX)\b|\[待填\]|【待填】/i, 'todo'],
          [/ {2,}/, 'spaces'],
          [
            /[，。？！；：][,.?!;:]|[,.?!;:][，。？！；：]|[\u3400-\u9fff][,!?;:][\u3400-\u9fff]/,
            'punct',
          ],
        ] as const) {
          const at = value.search(test)
          if (at >= 0)
            add(id, 'review', path, value.slice(Math.max(0, at - 45), at + 95))
        }
      }
    }
  }
  if (format === 'docx' && docs.has('word/settings.xml')) {
    const rsids = all(docs.get('word/settings.xml'), 'rsid').length
    if (rsids > 0)
      add('rsid', 'review', 'word/settings.xml · w:rsids', `${rsids}`)
  }
  if (complex || (edits && comments)) r.blocked.accept = 'complexEdits'
  const mixed = new Set(paper).size > 1
  for (const [i, size] of paper.entries())
    add(
      'paper',
      mixed || size.startsWith('Other') ? 'review' : 'detail',
      '§ ' + (i + 1),
      size,
    )
  for (const [name, path] of fonts)
    add('font', common.test(name) ? 'detail' : 'review', path, name)
  for (const path of paths
    .filter(isMedia)
    .sort((a, b) => sizes.get(b)! - sizes.get(a)!)) {
    const size = sizes.get(path)!
    const b = /\.(png|jpe?g)$/i.test(path)
      ? await zip.files[path].async('uint8array')
      : undefined
    const d = b && dimensions(b)
    add(
      'media',
      size > 204800 ? 'review' : 'detail',
      path,
      bytes(size) + (d ? ' · ' + d.width + ' × ' + d.height + ' px' : ''),
      b && eligible(path, b) ? 'images' : undefined,
      size,
    )
  }
  return r
}
