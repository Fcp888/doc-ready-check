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
  const rows = r.findings
    .map(
      (f) =>
        '<tr><td><input type="checkbox"></td><td class="' +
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
    '"><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><title>Doc Ready Check</title><style>body{margin:5%;color:#172f3b;font:15px/1.6 system-ui}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:10px;border-bottom:1px solid #ddd;overflow-wrap:anywhere;white-space:pre-wrap}.risk{color:#b1294a}.review{color:#975100}tr{break-inside:avoid}</style><h1>Doc Ready Check</h1><h2>' +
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
    '</p><table><thead><tr>' +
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
