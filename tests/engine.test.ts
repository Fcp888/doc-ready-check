import { test, expect, describe, it } from 'vitest'
import JSZip from 'jszip'
import { PDFDocument, PDFName, PDFString, PageSizes } from 'pdf-lib'
import { inspect } from '../src/lib'
import { available, linkLevel, type Action } from '../src/lib/model'
import { demo } from '../src/lib/demo'
import { all, openPack, xml } from '../src/lib/package'
import { dimensions, eligible } from '../src/lib/inspectors/media'
const jpg = Uint8Array.from([
  255, 216, 255, 224, 0, 4, 0, 0, 255, 194, 0, 8, 8, 4, 0, 8, 0, 0, 255, 217,
])
const opts = (...selected: Action[]) => ({ selected, max: 1440, quality: 0.82 })
const zipBytes = (z: JSZip) => z.generateAsync({ type: 'uint8array' })
async function edit(z: JSZip, path: string, from: string, to: string) {
  const s = await z.file(path)!.async('string')
  expect(s).toContain(from)
  z.file(path, s.replace(from, to))
}
async function valid(data: Uint8Array) {
  const p = await openPack(data)
  expect(p.broken).toEqual([])
  for (const [path, d] of p.docs) {
    for (const n of all(d))
      for (const a of Array.from(n.attributes)) {
        if (a.namespaceURI?.endsWith('/relationships'))
          expect(
            p.edges.some((e) => e.source === path && e.id === a.value),
            path + ' ' + a.value,
          ).toBe(true)
      }
  }
  return p
}
describe('media and targets', () => {
  test('JPEG segments, PNG IHDR, truncated and animated images', () => {
    expect(dimensions(jpg)).toMatchObject({ width: 2048, height: 1024 })
    expect(dimensions(jpg.slice(0, 14))).toBeUndefined()
    const b = new Uint8Array(300000)
    b.set([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 8, 0,
      0, 0, 4, 0, 8, 6,
    ])
    b.set([73, 68, 65, 84], 37)
    expect(dimensions(b)).toMatchObject({ width: 2048, height: 1024 })
    expect(eligible('a.png', b)).toBe(true)
    expect(eligible('a.jpg', b)).toBe(false)
    b.set([97, 99, 84, 76], 37)
    expect(eligible('a.png', b)).toBe(false)
  })
  it.each([
    'file:///d:/file',
    'http://example.org',
    'https://localhost:3000',
    '\\\\nas\\x',
    'C:\\staff',
    'https://127.0.0.1',
    'https://[::1]/',
    '%66ile:///test',
  ])('flags %s', (url) => expect(linkLevel(url)).toBe('risk'))
  test('public HTTPS', () =>
    expect(linkLevel('https://example.org')).toBe('detail'))
})
test('Word properties, comments, fonts, links, mixed paper, placeholders, safe repeat', async () => {
  const z = await JSZip.loadAsync(await demo('docx', jpg))
  await edit(
    z,
    'word/document.xml',
    '<w:body>',
    '<w:body><w:p><w:pPr><w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr></w:pPr><w:r><w:rPr><w:vanish/></w:rPr><w:t>中,文</w:t></w:r></w:p>',
  )
  const data = await zipBytes(z)
  const s = await inspect(data, 'sample.docx')
  expect(s.report.findings.map((f) => f.key)).toEqual(
    expect.arrayContaining([
      'meta',
      'custom',
      'font',
      'hiddenText',
      'todo',
      'spaces',
      'punct',
      'comment',
      'link',
      'media',
    ]),
  )
  expect(
    s.report.findings.filter((f) => f.key === 'paper' && f.level === 'review'),
  ).toHaveLength(2)
  const result = await s.clean(opts('identity', 'comments', 'custom', 'dates'))
  const pack = await valid(result.data)
  expect(pack.paths).not.toContain('word/comments.xml')
  expect(
    all(pack.docs.get('word/document.xml'), 'commentReference'),
  ).toHaveLength(0)
  expect(available(result.report)).toEqual([])
  expect(result.report.findings.find((f) => f.key === 'link')?.level).toEqual(
    'risk',
  )
  expect((await inspect(data, 'sample.docx')).report).toEqual(s.report)
})
test('simple insertions and deletions only, reject comments and moves', async () => {
  const z = await JSZip.loadAsync(await demo('docx', jpg))
  await edit(
    z,
    'word/document.xml',
    '<w:body>',
    '<w:body><w:p><w:ins w:id="1" w:author="Anne"><w:r><w:t>keep</w:t></w:r></w:ins><w:del w:id="2" w:author="Tim"><w:r><w:delText>forget</w:delText></w:r></w:del></w:p>',
  )
  const s = await inspect(await zipBytes(z), 'x.docx')
  await expect(s.clean(opts('accept'))).rejects.toThrow('unsafe')
  const safe = await s.clean(opts('comments'))
  const fresh = await inspect(safe.data, 'x.docx')
  const out = await valid((await fresh.clean(opts('accept'))).data)
  expect(
    out.docs.get('word/document.xml')?.documentElement.textContent,
  ).toContain('keep')
  expect(
    out.docs.get('word/document.xml')?.documentElement.textContent,
  ).not.toContain('forget')
  const moved = await JSZip.loadAsync(safe.data)
  await edit(moved, 'word/document.xml', '<w:body>', '<w:body><w:moveFrom/>')
  expect(
    (await inspect(await zipBytes(moved), 'x.docx')).report.blocked.accept,
  ).toBeTruthy()
})
test('PowerPoint slide order, shared cover, notes and comments removal', async () => {
  const z = await JSZip.loadAsync(await demo('pptx', jpg))
  const one = '<p:sldId id="256" r:id="rId1"/>',
    two = '<p:sldId id="257" r:id="rId2"/>'
  await edit(z, 'ppt/presentation.xml', one + two, two + one)
  await edit(
    z,
    'ppt/slides/_rels/slide2.xml.rels',
    '</Relationships>',
    '<Relationship Id="rId2" Type="image" Target="../media/cover.jpg"/></Relationships>',
  )
  await edit(
    z,
    'ppt/slides/_rels/slide1.xml.rels',
    '</Relationships>',
    '<Relationship Id="rId5" Type="comments" Target="../comments/comment1.xml"/></Relationships>',
  )
  z.file(
    'ppt/comments/comment1.xml',
    '<cmLst><cm authorId="3"><text>Draft</text></cm></cmLst>',
  )
  const s = await inspect(await zipBytes(z), 'x.pptx')
  expect(s.report.findings.find((f) => f.key === 'notes')?.location).toContain(
    '#2',
  )
  expect(
    s.report.findings.find((f) => f.key === 'hiddenSlide')?.location,
  ).toContain('#1')
  expect(s.report.findings.find((f) => f.key === 'comment')?.value).toContain(
    'Draft',
  )
  const result = await s.clean(opts('notes', 'comments', 'slides'))
  const p = await valid(result.data)
  expect(p.paths).toContain('ppt/media/cover.jpg')
  expect(p.paths.join(' ')).not.toMatch(/notesSlide|slide2|comment1/)
  expect(all(p.docs.get('ppt/presentation.xml'), 'sldId').length).toBe(1)
})
test('bad XML, broken relationships, legacy and signatures fail closed', async () => {
  expect(() => xml('<a></b>')).toThrow()
  await expect(inspect(jpg, 'old.xls')).rejects.toThrow('legacy')
  const z = await JSZip.loadAsync(await demo('docx', jpg))
  z.file('_xmlsignatures/sig1.xml', '<Signature/>')
  let s = await inspect(await zipBytes(z), 'x.docx')
  expect(s.report.locked).toBe('signed')
  await expect(s.clean(opts('identity'))).rejects.toThrow()
  z.remove('_xmlsignatures/sig1.xml')
  z.remove('word/media/cover.jpg')
  s = await inspect(await zipBytes(z), 'x.docx')
  expect(s.report.locked).toBe('broken')
})
test('Excel hidden states, external workbook, macros, names and legacy notes', async () => {
  const z = new JSZip()
  const rel = (targets: string[]) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    targets
      .map(
        (t, i) => '<Relationship Id="r' + i + '" Type="x" Target="' + t + '"/>',
      )
      .join('') +
    '</Relationships>'
  z.file('_rels/.rels', rel(['xl/workbook.xml']))
  z.file(
    '[Content_Types].xml',
    '<Types><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/><Default Extension="bin" ContentType="application/octet-stream"/></Types>',
  )
  z.file(
    'xl/workbook.xml',
    '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet r:id="r0" name="Q1"/><sheet r:id="r1" name="Ops" state="hidden"/><sheet r:id="r2" name="Pay" state="veryHidden"/></sheets><definedNames><definedName name="Pay">A1</definedName></definedNames></workbook>',
  )
  z.file(
    'xl/_rels/workbook.xml.rels',
    rel([
      'worksheets/sheet1.xml',
      'worksheets/sheet2.xml',
      'worksheets/sheet3.xml',
      'externalLinks/externalLink1.xml',
      'vbaProject.bin',
    ]),
  )
  for (let i = 1; i <= 3; i++)
    z.file(
      'xl/worksheets/sheet' + i + '.xml',
      '<worksheet><sheetData/></worksheet>',
    )
  z.file(
    'xl/worksheets/_rels/sheet1.xml.rels',
    rel(['../comments1.xml', '../drawings/vmlDrawing1.vml']),
  )
  z.file(
    'xl/drawings/vmlDrawing1.vml',
    '<xml><shape><ClientData ObjectType="Note"/></shape></xml>',
  )
  z.file(
    'xl/comments1.xml',
    '<comments><authors><author>Mina</author></authors><commentList><comment authorId="0" ref="A1"><text>Do not send</text></comment></commentList></comments>',
  )
  z.file('xl/externalLinks/externalLink1.xml', '<externalLink/>')
  z.file('xl/vbaProject.bin', jpg)
  const s = await inspect(await zipBytes(z), 'x.xlsx')
  expect(
    s.report.findings.filter((f) => f.key === 'sheet' && f.level === 'risk'),
  ).toHaveLength(2)
  expect(s.report.findings.map((f) => f.key)).toEqual(
    expect.arrayContaining(['defined', 'workbookLink', 'macro', 'comment']),
  )
  expect(
    (await valid((await s.clean(opts('comments'))).data)).paths.join(','),
  ).not.toMatch(/comments1|vmlDrawing/)
})
test('PDF clears Info, XMP and sticky note, keeps highlight, form, attachment and page sizes', async () => {
  const doc = await PDFDocument.create(),
    ctx = doc.context
  doc.setAuthor('Secret Author')
  const page = doc.addPage(PageSizes.A4)
  doc.addPage(PageSizes.Letter)
  doc.getForm().createTextField('amount')
  await doc.attach(jpg, 'photo.jpg')
  doc.catalog.set(
    PDFName.of('Metadata'),
    ctx.register(
      ctx.flateStream(
        '<x><Description><title>Secret XMP</title></Description></x>',
        { Type: 'Metadata', Subtype: 'XML' },
      ),
    ),
  )
  page.node.set(
    PDFName.of('Annots'),
    ctx.obj(
      ['Text', 'Highlight'].map((Subtype) =>
        ctx.register(
          ctx.obj({
            Type: 'Annot',
            Subtype,
            Contents: PDFString.of('Note ' + Subtype),
            Rect: [0, 0, 1, 1],
          }),
        ),
      ),
    ),
  )
  const s = await inspect(await doc.save(), 'review.pdf')
  expect(
    s.report.findings
      .filter((f) => f.key === 'paper' && f.level === 'review')
      .map((f) => f.value.split(' ')[0]),
  ).toEqual(['A4', 'Letter'])
  expect(s.report.findings.find((f) => f.key === 'xmp')?.value).toContain(
    'Secret XMP',
  )
  const out = await s.clean(opts('info', 'xmp', 'sticky'))
  const copy = await PDFDocument.load(out.data, { updateMetadata: false })
  expect(copy.context.trailerInfo.Info).toBeUndefined()
  expect(copy.catalog.has(PDFName.of('Metadata'))).toBe(false)
  expect(out.report.findings.map((f) => f.key)).toEqual(
    expect.arrayContaining(['form', 'attachment', 'annotation']),
  )
  expect(
    out.report.findings.filter((f) => f.key === 'annotation'),
  ).toHaveLength(1)
})
test('PDF signature blocks rewriting', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  doc.context.register(
    doc.context.obj({ Type: 'Sig', ByteRange: [0, 1, 2, 3] }),
  )
  const s = await inspect(await doc.save(), 's.pdf')
  expect(s.report.locked).toBe('signed')
  await expect(s.clean(opts('info'))).rejects.toThrow()
})

test('detects and removes root thumbnail, blocks shared thumbnail', async () => {
  const s = await inspect(await demo('pptx', jpg), 'deck.pptx')
  expect(
    s.report.findings.some(
      (f) => f.key === 'thumbnail' && f.level === 'risk' && f.location === 'docProps/thumbnail.jpg',
    ),
  ).toBe(true)
  const cleaned = await s.clean(opts('thumbnail'))
  const pack = await valid(cleaned.data)
  expect(pack.paths).not.toContain('docProps/thumbnail.jpg')
  expect(cleaned.report.findings.some((f) => f.key === 'thumbnail')).toBe(false)

  const sharedZip = await JSZip.loadAsync(await demo('pptx', jpg))
  await edit(
    sharedZip,
    'ppt/slides/_rels/slide1.xml.rels',
    '</Relationships>',
    '<Relationship Id="rId9" Type="image" Target="../../docProps/thumbnail.jpg"/></Relationships>',
  )
  const shared = await inspect(await zipBytes(sharedZip), 'shared.pptx')
  expect(shared.report.blocked.thumbnail).toBe('sharedThumbnail')
  await expect(shared.clean(opts('thumbnail'))).rejects.toThrow('unsafe')
})

test('surfaces Template, TotalTime, and Word w:rsids session IDs as review clues', async () => {
  const z = await JSZip.loadAsync(await demo('docx', jpg))
  await edit(
    z,
    'docProps/app.xml',
    '</Properties>',
    '<Template>CorpTemplate.dotm</Template><TotalTime>42</TotalTime></Properties>',
  )
  z.file(
    'word/settings.xml',
    '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:rsids><w:rsid w:val="00112233"/><w:rsid w:val="44556677"/></w:rsids></w:settings>',
  )
  const s = await inspect(await zipBytes(z), 'brief.docx')
  expect(
    s.report.findings.some(
      (f) => f.key === 'meta' && f.level === 'review' && f.location.endsWith('Template'),
    ),
  ).toBe(true)
  expect(
    s.report.findings.some(
      (f) => f.key === 'meta' && f.level === 'review' && f.location.endsWith('TotalTime'),
    ),
  ).toBe(true)
  expect(
    s.report.findings.find((f) => f.key === 'rsid' && f.level === 'review')?.value,
  ).toBe('2')
})

test('office edge cases: case-insensitive vanish, zero sldSz height, invalid percent encoding, macro error code', async () => {
  const { safeDecodeURI } = await import('../src/lib/package')
  expect(safeDecodeURI('word/%E0%A4%A.xml')).toBe('word/%E0%A4%A.xml')
  expect(safeDecodeURI('word/a%20b.xml')).toBe('word/a b.xml')
  await expect(inspect(jpg, 'macro.docm')).rejects.toThrow('macroUnsupported')

  const docZip = await JSZip.loadAsync(await demo('docx', jpg))
  await edit(
    docZip,
    'word/document.xml',
    '<w:body>',
    '<w:body><w:p><w:r><w:rPr><w:vanish w:val="FALSE"/><w:vanish w:val="OFF"/></w:rPr><w:t>visible</w:t></w:r></w:p>',
  )
  const docReport = (await inspect(await zipBytes(docZip), 'visible.docx')).report
  expect(docReport.findings.some((f) => f.key === 'hiddenText')).toBe(false)

  const pptZip = await JSZip.loadAsync(await demo('pptx', jpg))
  const pres = await pptZip.file('ppt/presentation.xml')!.async('string')
  pptZip.file(
    'ppt/presentation.xml',
    pres.replace(/<p:sldSz[^>]*\/>/, '<p:sldSz cx="9144000" cy="0"/>'),
  )
  const pptReport = (await inspect(await zipBytes(pptZip), 'zero.pptx')).report
  const ratio = pptReport.findings.find((f) => f.key === 'ratio')
  expect(ratio?.level).toBe('review')
  expect(ratio?.value).toBe('9144000 × 0 EMU')
})

test('UTF-16 BOM requires both bytes and dangling PDF refs are skipped safely', async () => {
  const { openPack } = await import('../src/lib/package')
  const z = await JSZip.loadAsync(await demo('docx', jpg))
  const badUtf8 = new Uint8Array([0xff, 0x3c, 0x61, 0x2f, 0x3e])
  z.file('word/custom.xml', badUtf8)
  await expect(openPack(await zipBytes(z))).rejects.toThrow()

  const pdf = await PDFDocument.create()
  const page = pdf.addPage()
  const dangling = pdf.context.nextRef()
  page.node.set(PDFName.of('Annots'), pdf.context.obj([dangling]))
  pdf.catalog.set(
    PDFName.of('AcroForm'),
    pdf.context.obj({ Fields: [dangling] }),
  )
  const s = await inspect(await pdf.save(), 'dangling.pdf')
  expect(s.report.findings.some((f) => f.key === 'pages')).toBe(true)
})
