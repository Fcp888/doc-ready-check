import { type Report, bytes } from './model'
import { label, findingLabel, findingValue, type T } from '../i18n'

export const privacyWarning = (t: T) =>
  t(
    '文件名、路径和原文片段可能含敏感信息。复制或分享前请先检查。',
    'Filenames, paths and excerpts may be sensitive. Review before copying or sharing.',
  )

function cell(value: string) {
  return value
    .replace(/[\r\n\t\u2028\u2029]+/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/[\\|`*_~\[\]!]/g, '\\$&')
}

export function markdownSummary(r: Report, t: T, originalSize?: number) {
  const counts = { risk: 0, review: 0, detail: 0 }
  for (const f of r.findings) counts[f.level]++
  const size = (n: number) => (n < 1024 ? bytes(n) : `${bytes(n)} (${n} B)`)
  const before = size(originalSize ?? r.size)
  const after = originalSize === undefined ? '—' : size(r.size)
  const row = (...values: string[]) =>
    '| ' + values.map(cell).join(' | ') + ' |'
  return [
    '## Doc Ready Check · ' + t('交稿前检查摘要', 'Preflight summary'),
    '',
    '> ' + privacyWarning(t),
    '',
    row(t('文件', 'File'), t('清理前', 'Before'), t('清理后', 'After')),
    '| --- | ---: | ---: |',
    row(r.name, before, after),
    '',
    row(label('risk', t), label('review', t), label('detail', t)),
    '| ---: | ---: | ---: |',
    row(String(counts.risk), String(counts.review), String(counts.detail)),
    '',
    row(
      t('等级', 'Level'),
      t('项目', 'Check'),
      t('位置', 'Location'),
      t('内容', 'Value'),
    ),
    '| --- | --- | --- | --- |',
    ...r.findings.map((f) =>
      row(
        label(f.level, t),
        findingLabel(f.key, t),
        f.location,
        findingValue(f, t) || '—',
      ),
    ),
    '',
  ].join('\n')
}

export function standalone(r: Report, t: T) {
  const esc = (s: string) =>
    s
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const counts = { risk: 0, review: 0, detail: 0 }
  for (const f of r.findings) counts[f.level]++
  const checklist = [
    t('核对剩余「敏感」与「需复核」项，确认外发无误', 'Verify remaining sensitive and review findings before sending'),
    t('检查外部链接、UNC/本机路径及跨工作簿引用', 'Inspect external links, local/UNC paths and workbook links'),
    t('在 Excel/WPS 中复核隐藏工作表、宏与嵌入对象', 'Review hidden sheets, macros and embedded objects in Office/WPS'),
    t('目视检查字体替换、排版、打印范围与可见文字', 'Visually inspect font substitution, layout, print range and visible text'),
  ]
  const rows = r.findings
    .map(
      (f) =>
        '<tr><td><input type="checkbox" aria-label="' +
        esc(t('标记已复核：', 'Mark reviewed: ') + findingLabel(f.key, t) + ' · ' + f.location) +
        '"></td><td class="' +
        f.level +
        '">' +
        esc(label(f.level, t)) +
        '</td><td>' +
        esc(findingLabel(f.key, t)) +
        '</td><td>' +
        esc(f.location) +
        '</td><td>' +
        esc(findingValue(f, t)) +
        '</td></tr>',
    )
    .join('')
  return (
    '<!doctype html><html lang="' +
    t('zh', 'en') +
    '"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>Doc Ready Check</title><style>body{margin:5%;color:#172f3b;font:15px/1.6 system-ui}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:10px;border-bottom:1px solid #ddd;overflow-wrap:anywhere;white-space:pre-wrap}.risk{color:#b1294a}.review{color:#975100}.checklist{margin:20px 0;padding:16px 20px;border:1px solid #d7e2e6;border-radius:10px;background:#f7fbfb;break-inside:avoid}.checklist h3{margin:0 0 8px;font-size:15px}.checklist p{margin:0 0 10px;color:#4a616d;font-size:14px}.checklist ul{margin:0;padding:0;list-style:none}.checklist li{padding:4px 0}.checklist label{display:flex;align-items:center;gap:8px;cursor:pointer}tr{break-inside:avoid}@media print{body{margin:12mm}.checklist{background:#fff}}</style><h1>Doc Ready Check</h1><h2>' +
    esc(r.name) +
    ' · ' +
    bytes(r.size) +
    '</h2><p>' +
    t(
      '报告可能包含敏感信息。请手动复核可见内容、链接与版式。',
      'Sensitive report. Manually review visible content, links and layout.',
    ) +
    '</p><p>' +
    esc(
      [r.locked, ...Object.values(r.blocked)]
        .filter(Boolean)
        .map((k) => label(k!, t))
        .join(' '),
    ) +
    '</p><section class="checklist"><h3>' +
    t('交稿前签收清单', 'Pre-submission checklist') +
    '</h3><p>' +
    esc(
      `${label('risk', t)}: ${counts.risk} · ${label('review', t)}: ${counts.review} · ${label('detail', t)}: ${counts.detail}`,
    ) +
    '</p><ul>' +
    checklist
      .map((item) => '<li><label><input type="checkbox"><span>' + esc(item) + '</span></label></li>')
      .join('') +
    '</ul></section><table><thead><tr>' +
    [
      t('复核', 'Done'),
      t('等级', 'Level'),
      t('项目', 'Check'),
      t('位置', 'Location'),
      t('内容', 'Value'),
    ]
      .map((s) => '<th>' + s + '</th>')
      .join('') +
    '</tr></thead><tbody>' +
    rows +
    '</tbody></table></html>'
  )
}
