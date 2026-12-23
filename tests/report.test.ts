import { expect, test } from 'vitest'
import { mediaBreakdown } from '../src/components/MediaChart'
import { findingValue, type T } from '../src/i18n'
import { reportFor, type Finding } from '../src/lib/model'
import { markdownSummary, standalone } from '../src/lib/report'

const en: T = (_, english) => english
const zh: T = (chinese) => chinese

test('Markdown protects table structure, escapes HTML and neutralizes inline markup', () => {
  const r = reportFor('R&D | [plan].docx', 'docx', 8192)
  r.findings.push({
    key: 'comment',
    level: 'risk',
    location: 'C:\\a|b',
    value: 'one\r\n| two <img> `code` **bold** ![x](url) _a_ ~~b~~',
  })
  const md = markdownSummary(r, en)
  expect(md).toContain('R&amp;D \\| \\[plan\\].docx')
  expect(md).toContain('C:\\\\a\\|b')
  expect(md).toContain(
    'one \\| two &lt;img&gt; \\`code\\` \\*\\*bold\\*\\* \\!\\[x\\](url) \\_a\\_ \\~\\~b\\~\\~',
  )
  expect(md.trim().split('\n').at(-1)).toMatch(/^\| Sensitive \| Comment /)
})

test('Markdown warns before excerpts and counts the current scan with exact archive sizes', () => {
  const r = reportFor('sample.clean.pptx', 'pptx', 1025)
  for (const level of ['review', 'risk', 'review', 'detail'] as const)
    r.findings.push({ key: 'meta', level, location: 'author', value: 'Lin' })
  const md = markdownSummary(r, en, 4096)
  expect(md).toContain('Filenames, paths and excerpts may be sensitive')
  expect(md.indexOf('Filenames')).toBeLessThan(md.indexOf('sample.clean.pptx'))
  expect(md).toContain(
    '| Sensitive | Review | Info |\n| ---: | ---: | ---: |\n| 1 | 2 | 1 |',
  )
  expect(md).toContain(
    '| sample.clean.pptx | 4.0 KB (4096 B) | 1.0 KB (1025 B) |',
  )
  expect(md.match(/\| Lin \|/g)).toHaveLength(4)
  const original = markdownSummary(reportFor('原件.pdf', 'pdf', 500), zh)
  expect(original).toContain('文件名、路径和原文片段可能含敏感信息')
  expect(original).toContain('| 原件.pdf | 500 B | — |')
  expect(original).toContain('| 0 | 0 | 0 |')
})

function media(sizes: Record<string, number>) {
  const r = reportFor('items.pptx', 'pptx', 123)
  for (const [location, bytes] of Object.entries(sizes))
    r.findings.push({
      key: 'media',
      level: 'detail',
      location,
      bytes,
      value: '',
    })
  r.findings.push({
    key: 'object',
    level: 'review',
    location: 'other',
    bytes: 500,
    value: '',
  })
  return r
}

test('top five shares include small media outside the chart and exclude non-media', () => {
  const source = media({ a: 10, b: 10, c: 10, d: 10, e: 10, hero: 150 })
  const chart = mediaBreakdown(source)
  expect(chart.total).toBe(200)
  expect(chart.items).toHaveLength(5)
  expect(chart.items[0]).toMatchObject({
    path: 'hero',
    original: { size: 150, share: 75, width: 100 },
  })
})

test('comparison matches by path, uses one byte scale and recalculates shares per scan', () => {
  const chart = mediaBreakdown(
    media({ a: 100, b: 50, c: 10 }),
    media({ b: 30, a: 20 }),
  )
  expect(chart.items[0].cleaned).toEqual({ size: 20, width: 20, share: 40 })
  expect(chart.items[1].cleaned).toEqual({ size: 30, width: 30, share: 60 })
  expect(chart.items[2]).toMatchObject({
    removed: true,
    cleaned: { size: 0, width: 0, share: 0 },
  })
  expect(mediaBreakdown(media({ empty: 0 })).items[0].original.share).toBe(0)
  expect(mediaBreakdown(media({})).items).toEqual([])
})

test.each([
  ['hidden', 'right-click', '右键'],
  ['veryHidden', 'VBA editor', 'VBA 编辑器'],
])(
  'XLSX %s has localized inspection steps while keeping its raw state',
  (state, english, chinese) => {
    const sheet: Finding = {
      key: 'sheet',
      location: 'Pay',
      level: 'risk',
      value: state,
    }
    const r = reportFor('pay.xlsx', 'xlsx', 500)
    r.findings.push(sheet)
    expect(findingValue(sheet, en)).toContain('formula references')
    expect(findingValue(sheet, zh)).toContain('保留此表')
    expect(markdownSummary(r, en)).toContain(english)
    expect(standalone(r, zh)).toContain(chinese)
    expect(sheet.value).toBe(state)
    expect(findingValue({ ...sheet, value: 'visible' }, en)).toBe('visible')
    expect(findingValue({ ...sheet, key: 'comment' }, zh)).toBe(state)
  },
)
