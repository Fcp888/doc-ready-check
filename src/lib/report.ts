import { type Report, bytes } from './model'
import { label, findingLabel, type T } from '../i18n'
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
        esc(f.value) +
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
