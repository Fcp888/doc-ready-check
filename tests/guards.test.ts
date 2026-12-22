import { test, expect } from 'vitest'
import JSZip from 'jszip'
import { PDFDocument, PDFName, PDFString } from 'pdf-lib'
import { inspect } from '../src/lib'
import { demo } from '../src/lib/demo'
import { available } from '../src/lib/model'

const jpeg = new Uint8Array([255, 216, 255, 217])
const asBytes = (z: JSZip) => z.generateAsync({ type: 'uint8array' })
test('invalid content types and explicit references disable save', async () => {
  const z = await JSZip.loadAsync(await demo('pptx', jpeg))
  const path = 'ppt/slides/slide1.xml'
  const original = await z.file(path)!.async('string')
  z.file(path, original.replace('rId1', 'rMissing'))
  expect((await inspect(await asBytes(z), 'x.pptx')).report.locked).toBe(
    'broken',
  )
  z.file(path, original)
  z.file('ppt/media/extra.unknown', jpeg)
  expect((await inspect(await asBytes(z), 'x.pptx')).report.locked).toBe(
    'broken',
  )
})
test('all slides hidden, no deletion', async () => {
  const z = await JSZip.loadAsync(await demo('pptx', jpeg))
  const path = 'ppt/slides/slide1.xml'
  z.file(
    path,
    (await z.file(path)!.async('string')).replace(
      '<p:sld ',
      '<p:sld show="false" ',
    ),
  )
  const { report } = await inspect(await asBytes(z), 'x.pptx')
  expect(available(report)).not.toContain('slides')
  expect(report.findings.filter((f) => f.key === 'hiddenSlide')).toHaveLength(2)
})
test('media ranked by uncompressed bytes, XML text and relationships retained', async () => {
  const z = await JSZip.loadAsync(await demo('docx', jpeg))
  z.file('word/media/larger.jpg', new Uint8Array(771))
  z.file('word/media/largest.jpg', new Uint8Array(922))
  const s = await inspect(await asBytes(z), 'x.docx')
  expect(
    s.report.findings.filter((f) => f.key === 'media').map((f) => f.bytes),
  ).toEqual([922, 771, 4])
  const { data } = await s.clean({
    selected: ['identity'],
    max: 1920,
    quality: 0.82,
  })
  const clean = await JSZip.loadAsync(data)
  for (const path of [
    'word/document.xml',
    'word/_rels/document.xml.rels',
    '[Content_Types].xml',
    'word/comments.xml',
  ]) {
    expect(await clean.file(path)!.async('string')).toBe(
      await z.file(path)!.async('string'),
    )
  }
})
test('annotation cleanup removes paired popup and indirect contents', async () => {
  const pdf = await PDFDocument.create(),
    ctx = pdf.context
  const page = pdf.addPage()
  const note = ctx.obj({
    Type: 'Annot',
    Subtype: 'Text',
    Rect: [0, 0, 100, 100],
    Contents: ctx.register(PDFString.of('Private')),
  })
  const ref = ctx.register(note)
  const popup = ctx.register(
    ctx.obj({
      Type: 'Annot',
      Subtype: 'Popup',
      Parent: ref,
      Rect: [0, 0, 100, 100],
    }),
  )
  note.set(PDFName.of('Popup'), popup)
  page.node.set(PDFName.of('Annots'), ctx.obj([popup, ref]))
  const s = await inspect(await pdf.save(), 'x.pdf')
  const out = await s.clean({ selected: ['sticky'], max: 1440, quality: 0.75 })
  expect(out.report.findings.some((f) => f.key === 'annotation')).toBe(false)
  const reopened = await PDFDocument.load(out.data, { updateMetadata: false })
  expect(
    reopened.context
      .enumerateIndirectObjects()
      .some(([, obj]) => obj.toString().includes('Private')),
  ).toBe(false)
})
test('annotation reply chain cannot be stripped', async () => {
  const pdf = await PDFDocument.create(),
    ctx = pdf.context
  const p = pdf.addPage()
  const ref = ctx.register(
    ctx.obj({ Type: 'Annot', Subtype: 'Text', Rect: [0, 0, 1, 1] }),
  )
  p.node.set(
    PDFName.of('Annots'),
    ctx.obj([
      ref,
      ctx.register(
        ctx.obj({
          Type: 'Annot',
          Subtype: 'Text',
          Rect: [0, 0, 1, 1],
          IRT: ref,
        }),
      ),
    ]),
  )
  const s = await inspect(await pdf.save(), 'x.pdf')
  expect(s.report.blocked.sticky).toBe('replies')
})
test('encryption marker blocks processing', async () => {
  const pdf = await PDFDocument.create()
  pdf.addPage()
  pdf.context.trailerInfo.Encrypt = pdf.context.register(
    pdf.context.obj({ Filter: 'Standard' }),
  )
  const s = await inspect(await pdf.save({ useObjectStreams: false }), 'x.pdf')
  expect(s.report.locked).toBe('encrypted')
  expect(available(s.report)).toEqual([])
})
