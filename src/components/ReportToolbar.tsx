import { useEffect, useRef, useState } from 'react'
import { Check, Copy, FileJson, FileText } from 'lucide-react'
import type { Report } from '../lib/model'
import { download } from '../lib/download'
import { markdownSummary, privacyWarning, standalone } from '../lib/report'
import type { T } from '../i18n'

export function ReportToolbar({
  t,
  r,
  originalSize,
}: {
  t: T
  r: Report
  originalSize?: number
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  const fallback = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (status === 'manual') {
      fallback.current?.focus()
      fallback.current?.select()
    }
    if (status === 'copied') {
      const timer = window.setTimeout(() => setStatus('idle'), 3000)
      return () => window.clearTimeout(timer)
    }
  }, [status])
  async function copySummary() {
    const summary = markdownSummary(r, t, originalSize)
    try {
      await navigator.clipboard.writeText(summary)
      setStatus('copied')
    } catch {
      setStatus('manual')
      fallback.current?.select()
    }
  }
  return (
    <div className="reports">
      <b>{t('导出与分享检查报告', 'Export report & summary')}</b>
      <small id="report-privacy">{privacyWarning(t)}</small>
      <div>
        <button
          type="button"
          onClick={() =>
            download(
              r.name + '.html',
              standalone(r, t),
              'text/html;charset=utf-8',
            )
          }
        >
          <FileText /> HTML
        </button>
        <button
          type="button"
          onClick={() =>
            download(
              r.name + '.json',
              JSON.stringify(r, null, 2),
              'application/json',
            )
          }
        >
          <FileJson /> JSON
        </button>
      </div>
      <button
        type="button"
        className="copy-summary"
        aria-describedby="report-privacy"
        onClick={copySummary}
      >
        {status === 'copied' ? <Check /> : <Copy />}
        <span aria-live="polite">
          {status === 'copied'
            ? t('已复制 Markdown 摘要', 'Markdown copied')
            : t('复制 Markdown 检查摘要', 'Copy Markdown Preflight Summary')}
        </span>
      </button>
      {status === 'manual' && (
        <label>
          <small role="status">
            {t(
              '无法自动复制，请手动复制下方摘要。',
              'Clipboard unavailable. Copy the selected summary manually.',
            )}
          </small>
          <textarea
            ref={fallback}
            readOnly
            rows={6}
            onFocus={(e) => e.target.select()}
            value={markdownSummary(r, t, originalSize)}
          />
        </label>
      )}
    </div>
  )
}
