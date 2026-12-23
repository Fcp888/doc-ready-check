export type Format = 'docx' | 'pptx' | 'xlsx' | 'pdf'
export type Action =
  | 'identity'
  | 'dates'
  | 'custom'
  | 'comments'
  | 'notes'
  | 'slides'
  | 'accept'
  | 'images'
  | 'thumbnail'
  | 'info'
  | 'xmp'
  | 'sticky'
export type Options = { selected: Action[]; max: number; quality: number }
export type Level = 'risk' | 'review' | 'detail'
export type Finding = {
  key: string
  level: Level
  location: string
  value: string
  action?: Action
  bytes?: number
}
export type Report = {
  name: string
  format: Format
  size: number
  findings: Finding[]
  locked?: string
  blocked: Partial<Record<Action, string>>
}
export type Change = { action: Action; location: string; detail: string }
export type Result = { data: Uint8Array; report: Report; changes: Change[] }
export interface Session {
  report: Report
  clean: (opts: Options) => Promise<Result>
}
export function reportFor(name: string, format: Format, size: number): Report {
  return { name, format, size, findings: [], blocked: {} }
}
export function available(r: Report) {
  return [
    ...new Set(
      r.findings.flatMap((f) =>
        f.action && !r.blocked[f.action] && !r.locked ? [f.action] : [],
      ),
    ),
  ]
}
export function validate(r: Report, o: Options) {
  if (
    r.locked ||
    !o.selected.length ||
    o.selected.some((a) => !available(r).includes(a)) ||
    ![1440, 1920, 2560].includes(o.max) ||
    ![0.75, 0.82, 0.9].includes(o.quality)
  )
    throw Error('unsafe')
}
export function bytes(n: number) {
  return n < 1024
    ? n + ' B'
    : n < 1048576
      ? (n / 1024).toFixed(1) + ' KB'
      : (n / 1048576).toFixed(2) + ' MB'
}
export function formatSizeChange(before: number, after: number) {
  if (before === after) return '0%'
  if (before === 0) return '—'
  const tenths = Math.round((Math.abs(after - before) * 1000) / before)
  if (tenths === 0) return '0%'
  return `${after > before ? '+' : '-'}${(tenths / 10).toFixed(1)}%`
}
export function preview(s: string) {
  return s.replace(/\s+/g, ' ').trim().slice(0, 200)
}
export function linkLevel(s: string): Level {
  let u = s.trim()
  try {
    u = decodeURIComponent(u)
  } catch {
    /* retain raw target */
  }
  if (/^(?:file:|[a-z]:[\\/]|[\\/]{2}|\.\.?[\\/]|\/|http:)/i.test(u))
    return 'risk'
  try {
    if (
      /^(?:.*\.)?localhost\.?$|^127\.|^10\.|^192\.168\.|^172\.(?:1[6-9]|2\d|3[01])\.|^\[::1\]$|^0\.0\.0\.0$/i.test(
        new URL(u).hostname,
      )
    )
      return 'risk'
  } catch {
    return 'risk'
  }
  return /^(https:|mailto:)/i.test(u) ? 'detail' : 'review'
}
export function pageSize(w: number, h: number) {
  const [a, b] = [w, h].sort((x, y) => x - y)
  const type =
    Math.abs(a - 210) < 2 && Math.abs(b - 297) < 2
      ? 'A4'
      : Math.abs(a - 215.9) < 2 && Math.abs(b - 279.4) < 2
        ? 'Letter'
        : 'Other'
  return (
    type +
    ' · ' +
    w.toFixed(1) +
    ' × ' +
    h.toFixed(1) +
    ' mm · ' +
    (w > h ? '↔' : '↕')
  )
}
