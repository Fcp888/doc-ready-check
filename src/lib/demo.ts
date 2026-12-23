import { PDFDocument, PageSizes, PDFName, PDFString } from 'pdf-lib'
import JSZip from 'jszip'
import type { Format } from './model'
import { relPath } from './package'
const office =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships'
const w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const a = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const p = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const type = 'application/vnd.openxmlformats-officedocument.'
const leak = 'file:///C:/Users/Lin/Finance/forecast.xlsx'

async function artwork() {
  const c = document.createElement('canvas')
  c.width = 2880
  c.height = 1620
  try {
    const ctx = c.getContext('2d')!
    const img = ctx.createImageData(c.width, c.height)
    let seed = 71
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const x = ((i / 4) % c.width) / c.width,
        y = i / img.data.length
      const v = (seed >>> 24) / 6 + (y > 0.58 + 0.16 * Math.sin(6 * x) ? 40 : 0)
      img.data[i] = 9 + v
      img.data[i + 1] = 62 + 105 * x + v
      img.data[i + 2] = 87 + 86 * x + v
      img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 144px sans-serif'
    ctx.fillText('Field Notes   /   Q3', 170, 390)
    ctx.font = '64px sans-serif'
    ctx.fillText('STUDIO NORTH     +     RESEARCH', 178, 550)
    return new Uint8Array(
      await (
        await new Promise<Blob>((resolve) =>
          c.toBlob((b) => resolve(b!), 'image/jpeg', 0.95),
        )
      ).arrayBuffer(),
    )
  } finally {
    c.width = 0
    c.height = 0
  }
}
export async function demo(
  format: Exclude<Format, 'xlsx'>,
  image?: Uint8Array,
) {
  const photo = image ?? (await artwork())
  if (format === 'pdf') {
    const doc = await PDFDocument.create()
    doc.setTitle('Field Notes')
    doc.setAuthor('Lin Chen')
    doc.setSubject('Internal circulation')
    const first = doc.addPage(PageSizes.A4)
    first.drawImage(await doc.embedJpg(photo), {
      x: 42,
      y: 460,
      width: 510,
      height: 287,
    })
    first.drawText('Field Notes   /   September', { x: 42, y: 382, size: 24 })
    first.node.set(
      PDFName.of('Annots'),
      doc.context.obj([
        doc.context.register(
          doc.context.obj({
            Type: 'Annot',
            Subtype: 'Text',
            Rect: [45, 320, 65, 340],
            Contents: PDFString.of('Remove the appendix before sending'),
          }),
        ),
      ]),
    )
    doc
      .addPage(PageSizes.Letter)
      .drawText('Appendix   /   Letter', { x: 50, y: 700 })
    return doc.save()
  }
  const z = new JSZip(),
    overrides: string[] = []
  function part(path: string, content: string, kind: string) {
    z.file(path, content)
    overrides.push(
      '<Override PartName="/' + path + '" ContentType="' + kind + '"/>',
    )
  }
  function rels(source: string, links: string[][]) {
    z.file(
      relPath(source),
      '<Relationships xmlns="' +
        pkg +
        '">' +
        links
          .map(
            ([kind, target], i) =>
              '<Relationship Id="rId' +
              (i + 1) +
              '" Type="' +
              (kind.startsWith('metadata/') ? pkg : office) +
              '/' +
              kind +
              '" Target="' +
              target +
              '"' +
              (target === leak ? ' TargetMode="External"' : '') +
              '/>',
          )
          .join('') +
        '</Relationships>',
    )
  }
  const word = format === 'docx'
  const main = word ? 'word/document.xml' : 'ppt/presentation.xml'
  const rootRels = [
    ['officeDocument', main],
    ['metadata/core-properties', 'docProps/core.xml'],
    ['extended-properties', 'docProps/app.xml'],
    ['custom-properties', 'docProps/custom.xml'],
  ]
  if (!word) {
    rootRels.push(['metadata/thumbnail', 'docProps/thumbnail.jpg'])
    z.file('docProps/thumbnail.jpg', photo)
  }
  rels('', rootRels)
  part(
    'docProps/core.xml',
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>Lin Chen</dc:creator><cp:lastModifiedBy>Finance Team</cp:lastModifiedBy><cp:revision>7</cp:revision><dcterms:created xsi:type="dcterms:W3CDTF">2025-05-01T09:00:00Z</dcterms:created></cp:coreProperties>',
    'application/vnd.openxmlformats-package.core-properties+xml',
  )
  part(
    'docProps/app.xml',
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Company>Studio North</Company><Application>Doc Ready Check</Application></Properties>',
    type + 'extended-properties+xml',
  )
  part(
    'docProps/custom.xml',
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="Cost center"><vt:lpwstr>Research 42</vt:lpwstr></property></Properties>',
    type + 'custom-properties+xml',
  )
  z.file((word ? 'word' : 'ppt') + '/media/cover.jpg', photo)
  const pic = (tag: string, cx: number, cy: number) =>
    '<' +
    tag +
    ':pic><' +
    tag +
    ':nvPicPr><' +
    tag +
    ':cNvPr id="3" name="Cover"/><' +
    tag +
    ':cNvPicPr/>' +
    (word ? '' : '<p:nvPr/>') +
    '</' +
    tag +
    ':nvPicPr><' +
    tag +
    ':blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></' +
    tag +
    ':blipFill><' +
    tag +
    ':spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' +
    cx +
    '" cy="' +
    cy +
    '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></' +
    tag +
    ':spPr></' +
    tag +
    ':pic>'
  if (word) {
    rels(main, [
      ['image', 'media/cover.jpg'],
      ['hyperlink', leak],
      ['comments', 'comments.xml'],
    ])
    part(
      'word/comments.xml',
      '<w:comments xmlns:w="' +
        w +
        '"><w:comment w:id="0" w:author="Mina"><w:p><w:r><w:t>Confirm budget before sharing.</w:t></w:r></w:p></w:comment></w:comments>',
      type + 'wordprocessingml.comments+xml',
    )
    const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/'
    part(
      main,
      '<w:document xmlns:w="' +
        w +
        '" xmlns:r="' +
        office +
        '" xmlns:a="' +
        a +
        '" xmlns:pic="' +
        drawing +
        'picture" xmlns:wp="' +
        drawing +
        'wordprocessingDrawing"><w:body><w:p><w:r><w:drawing><wp:inline><wp:extent cx="5029200" cy="2828925"/><wp:docPr id="1" name="Cover"/><a:graphic><a:graphicData uri="' +
        drawing +
        'picture">' +
        pic('pic', 5029200, 2828925) +
        '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p><w:p><w:commentRangeStart w:id="0"/><w:r><w:rPr><w:rFonts w:ascii="Studio Sans"/></w:rPr><w:t>Q3 Research  TODO [待填]</w:t></w:r><w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r></w:p><w:p><w:hyperlink r:id="rId2"><w:r><w:t>Budget workbook</w:t></w:r></w:hyperlink></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>',
      type + 'wordprocessingml.document.main+xml',
    )
  } else {
    const ns =
      ' xmlns:p="' + p + '" xmlns:a="' + a + '" xmlns:r="' + office + '"'
    const pt = type + 'presentationml.'
    const tree = (content: string) =>
      '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
      content +
      '</p:spTree></p:cSld>'
    const shape = (s: string) =>
      '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Text"/><p:cNvSpPr txBox="1"/><p:nvPr>' +
      (s.startsWith('Internal') ? '<p:ph type="body" idx="1"/>' : '') +
      '</p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="300000" y="900000"/><a:ext cx="6000000" cy="1000000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-US" sz="2600"/><a:t>' +
      s +
      '</a:t></a:r></a:p></p:txBody></p:sp>'
    part(
      main,
      '<p:presentation' +
        ns +
        '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId3"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>',
      pt + 'presentation.main+xml',
    )
    rels(main, [
      ['slide', 'slides/slide1.xml'],
      ['slide', 'slides/slide2.xml'],
      ['slideMaster', 'slideMasters/slideMaster1.xml'],
    ])
    const layout = ['slideLayout', '../slideLayouts/slideLayout1.xml']
    part(
      'ppt/slideMasters/slideMaster1.xml',
      '<p:sldMaster' +
        ns +
        '>' +
        tree('') +
        '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>',
      pt + 'slideMaster+xml',
    )
    const colors = [
      '132c3c',
      'ffffff',
      '21394a',
      'e6f3f2',
      '087d72',
      'd09832',
      'cc4666',
      '3578c2',
      '59637e',
      '589489',
      '1155cc',
      '884494',
    ]
    const palette = [
      'dk1',
      'lt1',
      'dk2',
      'lt2',
      'accent1',
      'accent2',
      'accent3',
      'accent4',
      'accent5',
      'accent6',
      'hlink',
      'folHlink',
    ]
      .map(
        (k, i) =>
          '<a:' + k + '><a:srgbClr val="' + colors[i] + '"/></a:' + k + '>',
      )
      .join('')
    const font =
      '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>'
    const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
    const style =
      '<a:fmtScheme name="Studio"><a:fillStyleLst>' +
      fill.repeat(3) +
      '</a:fillStyleLst><a:lnStyleLst>' +
      ('<a:ln w="12700">' + fill + '</a:ln>').repeat(3) +
      '</a:lnStyleLst><a:effectStyleLst>' +
      '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3) +
      '</a:effectStyleLst><a:bgFillStyleLst>' +
      fill.repeat(3) +
      '</a:bgFillStyleLst></a:fmtScheme>'
    part(
      'ppt/theme/theme1.xml',
      '<a:theme xmlns:a="' +
        a +
        '" name="Studio"><a:themeElements><a:clrScheme name="Studio">' +
        palette +
        '</a:clrScheme><a:fontScheme name="Studio"><a:majorFont>' +
        font +
        '</a:majorFont><a:minorFont>' +
        font +
        '</a:minorFont></a:fontScheme>' +
        style +
        '</a:themeElements></a:theme>',
      type + 'theme+xml',
    )
    rels('ppt/slideMasters/slideMaster1.xml', [
      layout,
      ['theme', '../theme/theme1.xml'],
    ])
    part(
      'ppt/slideLayouts/slideLayout1.xml',
      '<p:sldLayout' + ns + ' type="blank">' + tree('') + '</p:sldLayout>',
      pt + 'slideLayout+xml',
    )
    rels('ppt/slideLayouts/slideLayout1.xml', [
      ['slideMaster', '../slideMasters/slideMaster1.xml'],
    ])
    part(
      'ppt/slides/slide1.xml',
      '<p:sld' +
        ns +
        '>' +
        tree(
          pic('p', 12192000, 6858000).replace(
            'name="Cover"/>',
            'name="Cover"><a:hlinkClick r:id="rId3"/></p:cNvPr>',
          ),
        ) +
        '</p:sld>',
      pt + 'slide+xml',
    )
    rels('ppt/slides/slide1.xml', [
      ['image', '../media/cover.jpg'],
      ['notesSlide', '../notesSlides/notesSlide1.xml'],
      ['hyperlink', leak],
      layout,
    ])
    part(
      'ppt/notesSlides/notesSlide1.xml',
      '<p:notes' +
        ns +
        '>' +
        tree(shape('Internal only — negotiate a 15% discount.')) +
        '</p:notes>',
      pt + 'notesSlide+xml',
    )
    rels('ppt/notesSlides/notesSlide1.xml', [['slide', '../slides/slide1.xml']])
    part(
      'ppt/slides/slide2.xml',
      '<p:sld' +
        ns +
        ' show="0">' +
        tree(shape('Confidential pricing')) +
        '</p:sld>',
      pt + 'slide+xml',
    )
    rels('ppt/slides/slide2.xml', [layout])
  }
  z.file(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/>' +
      overrides.join('') +
      '</Types>',
  )
  return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
