import JSZip from 'jszip'
export const all = (root: Document | Element | undefined, name = '*') =>
  root ? Array.from(root.getElementsByTagNameNS('*', name)) : []
export const attr = (el: Element | undefined, key: string) =>
  el
    ? (Array.from(el.attributes).find((a) => a.localName === key)?.value ?? '')
    : ''
export const relId = (el: Element) =>
  Array.from(el.attributes).find(
    (a) => a.localName === 'id' && a.namespaceURI?.endsWith('/relationships'),
  )?.value
export const textOf = (el: Element | undefined) => el?.textContent ?? ''
export function xml(s: string) {
  if (/<!DOCTYPE/i.test(s)) throw Error('xml')
  const d = new DOMParser().parseFromString(s, 'application/xml')
  if (all(d, 'parsererror').length) throw Error('xml')
  return d
}
export function relPath(p: string) {
  const n = p.lastIndexOf('/') + 1
  return p.slice(0, n) + '_rels/' + p.slice(n) + '.rels'
}
export function safeDecodeURI(raw: string) {
  try {
    return decodeURI(raw)
  } catch {
    return raw
  }
}
export function resolve(source: string, target: string) {
  const path = target.split('#')[0]
  if (!path) return source
  const stack = path.startsWith('/') ? [] : source.split('/').slice(0, -1)
  for (const p of path.split('/')) {
    if (p === '.' || !p) continue
    if (p === '..') {
      if (!stack.length) throw Error('package')
      stack.pop()
    } else stack.push(p)
  }
  return stack.join('/')
}
export type Edge = {
  source: string
  path: string
  target: string
  id: string
  external: boolean
  element: Element
  type: string
}
export type Pack = Awaited<ReturnType<typeof openPack>>
export async function openPack(data: Uint8Array) {
  const zip = await JSZip.loadAsync(data)
  const paths = Object.keys(zip.files).filter((p) => !zip.files[p].dir)
  const docs = new Map<string, Document>(),
    sizes = new Map<string, number>()
  let total = 0
  if (paths.length > 12000) throw Error('limit')
  for (const p of paths) {
    const entry = zip.files[p]
    const size =
      (entry as unknown as { _data?: { uncompressedSize?: number } })._data
        ?.uncompressedSize ?? -1
    total += size
    if (
      size < 0 ||
      !Number.isSafeInteger(total) ||
      total > 300 * 1024 * 1024 ||
      entry.unsafeOriginalName !== p
    )
      throw Error('limit')
    sizes.set(p, size)
  }
  let xmlSize = 0
  for (const p of paths.filter((p) => /\.(xml|rels|vml)$/i.test(p))) {
    xmlSize += sizes.get(p)!
    if (xmlSize > 64 * 1024 * 1024) throw Error('limit')
    const bytes = await zip.files[p].async('uint8array')
    const enc =
      bytes[0] === 0xff && bytes[1] === 0xfe
        ? 'utf-16le'
        : bytes[0] === 0xfe && bytes[1] === 0xff
          ? 'utf-16be'
          : 'utf-8'
    docs.set(p, xml(new TextDecoder(enc, { fatal: true }).decode(bytes)))
  }
  const edges: Edge[] = []
  const broken: string[] = []
  const exists = (p: string) => !!zip.file(p)
  for (const [path, d] of docs) {
    if (!path.endsWith('.rels')) continue
    const source =
      path === '_rels/.rels'
        ? ''
        : path.replace(/(^|\/)_rels\//, '$1').slice(0, -5)
    if (source && !exists(source)) broken.push(path)
    const ids = new Set<string>()
    for (const element of all(d, 'Relationship')) {
      const raw = attr(element, 'Target'),
        id = attr(element, 'Id')
      const external = attr(element, 'TargetMode').toLowerCase() === 'external'
      let target = external ? raw : resolve(source, raw)
      if (!external && !exists(target)) {
        try {
          target = decodeURIComponent(target)
        } catch {
          /* invalid target */
        }
        if (!exists(target)) broken.push(path + ' → ' + raw)
      }
      if (!id || ids.has(id)) broken.push(path + ' #' + id)
      ids.add(id)
      edges.push({
        path,
        source,
        target,
        external,
        id,
        element,
        type: attr(element, 'Type').split('/').pop()!,
      })
    }
  }
  if (!docs.has('[Content_Types].xml') || !docs.has('_rels/.rels'))
    throw Error('package')
  const types = docs.get('[Content_Types].xml')
  const defaults = new Set(
    all(types, 'Default')
      .filter((n) => attr(n, 'ContentType'))
      .map((n) => attr(n, 'Extension').toLowerCase()),
  )
  const overrides = new Set<string>()
  for (const n of all(types, 'Override')) {
    const p = attr(n, 'PartName').replace(/^\//, '')
    let target = p
    if (!exists(p)) target = safeDecodeURI(p)
    if (!exists(target) || !attr(n, 'ContentType') || overrides.has(target))
      broken.push(p)
    overrides.add(target)
  }
  for (const p of paths) {
    if (
      p !== '[Content_Types].xml' &&
      !overrides.has(p) &&
      !defaults.has(p.split('.').pop()!.toLowerCase())
    )
      broken.push(p)
  }
  // Check explicit references, including slide lists and image embeds.
  const ids = new Set(edges.map((e) => e.source + '#' + e.id))
  for (const [path, doc] of docs) {
    if (path.endsWith('.rels')) continue
    for (const n of all(doc)) {
      for (const a of Array.from(n.attributes)) {
        if (
          a.value &&
          a.namespaceURI?.endsWith('/relationships') &&
          ['id', 'embed', 'link'].includes(a.localName) &&
          !ids.has(path + '#' + a.value)
        )
          broken.push(path + ' #' + a.value)
      }
    }
  }
  return { zip, paths, docs, sizes, edges, broken }
}
export function slides(p: Pack) {
  const src = 'ppt/presentation.xml'
  const d = p.docs.get(src)
  const list = all(d, 'sldIdLst')[0]
  return Array.from(list?.children ?? [])
    .filter((e) => e.localName === 'sldId')
    .map((node, i) => {
      const path =
        p.edges.find((e) => e.source === src && e.id === relId(node))?.target ??
        ''
      const slide = p.docs.get(path)
      if (!slide) throw Error('package')
      return {
        node,
        path,
        index: i + 1,
        hidden: /^(0|false|off)$/i.test(attr(slide.documentElement, 'show')),
      }
    })
}
export const isComment = (s: string) =>
  /^(word\/(comments[^/]*|people)|ppt\/(comments\/[^/]+|commentAuthors|authors)|xl\/(comments\d*|comments\/[^/]+|threadedComments\/[^/]+|persons\/[^/]+))\.xml$/i.test(
    s,
  )
export const isNote = (s: string) => /^ppt\/notesSlides\/[^/]+\.xml$/i.test(s)
export const isMedia = (s: string) => /^(word|ppt|xl)\/media\//i.test(s)
export const isThumbnail = (s: string) => /^docProps\/thumbnail\.[^/]+$/i.test(s)
export function simpleEdit(e: Element) {
  const kind = e.localName
  const word = (n: Element) => n.namespaceURI === e.namespaceURI
  if (
    all(e).some(
      (n) =>
        !word(n) ||
        ['ins', 'del', 'fldChar', 'instrText', 'drawing', 'object'].includes(
          n.localName,
        ),
    )
  )
    return false
  if (
    !['ins', 'del'].includes(kind) ||
    !e.namespaceURI?.endsWith('/wordprocessingml/2006/main') ||
    e.parentElement?.localName !== 'p' ||
    !word(e.parentElement) ||
    !e.children.length
  )
    return false
  return Array.from(e.children).every(
    (r) =>
      word(r) &&
      r.localName === 'r' &&
      Array.from(r.children).every(
        (n) =>
          word(n) &&
          (n.localName === 'rPr' ||
            n.localName === (kind === 'ins' ? 't' : 'delText')),
      ),
  )
}
export function metaAction(key: string) {
  if (['creator', 'lastModifiedBy', 'Company', 'Manager'].includes(key))
    return 'identity'
  if (['created', 'modified', 'lastPrinted'].includes(key)) return 'dates'
}
