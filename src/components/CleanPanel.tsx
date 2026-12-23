import {
  ArrowLeft,
  ChevronDown,
  Download,
  Eye,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import {
  available,
  bytes,
  formatSizeChange,
  type Action,
  type Report,
  type Result,
} from '../lib/model'
import { download } from '../lib/download'
import { countByLevel, EXTERNAL_PRESET_ACTIONS } from '../lib/guidance'
import { label, type T } from '../i18n'
import { ReportToolbar } from './ReportToolbar'

export function CleanPanel({
  source,
  current,
  cleanName,
  selected,
  onSelectChange,
  max,
  onMaxChange,
  quality,
  onQualityChange,
  result,
  onPrepare,
  onBack,
  t,
}: {
  source: Report
  current: Report
  cleanName: string
  selected: Action[]
  onSelectChange: (next: Action[]) => void
  max: number
  onMaxChange: (next: number) => void
  quality: number
  onQualityChange: (next: number) => void
  result?: Result
  onPrepare: () => void
  onBack: () => void
  t: T
}) {
  const actions = available(source)
  const skipped =
    result && selected.includes('images')
      ? source.findings.filter(
          (f) =>
            f.action === 'images' &&
            !result.changes.some((c) => c.location === f.location),
        )
      : []
  const beforeCounts = countByLevel(source)
  const afterCounts = result ? countByLevel(current) : undefined
  const blockedEntries = Object.entries(current.blocked).filter(([a]) =>
    current.findings.some((f) => f.action === a),
  )

  return (
    <aside>
      <div className="panel settings">
        {result ? (
          <>
            <h2>
              <ShieldCheck />
              {t('副本已重新解析', 'Copy rechecked')}
            </h2>
            <div className={current.size > source.size ? 'delta grew' : 'delta'}>
              <span>
                {bytes(source.size)} → {bytes(current.size)}
              </span>
              <strong>{formatSizeChange(source.size, current.size)}</strong>
            </div>
            {afterCounts && (
              <p className="risk-delta">
                {t(
                  `敏感 ${beforeCounts.risk} → ${afterCounts.risk}　·　需复核 ${beforeCounts.review} → ${afterCounts.review}`,
                  `Sensitive ${beforeCounts.risk} → ${afterCounts.risk} · Review ${beforeCounts.review} → ${afterCounts.review}`,
                )}
              </p>
            )}
            <details open>
              <summary>
                {t('实际变更', 'Actual edits')} ({result.changes.length}){' '}
                <ChevronDown />
              </summary>
              <div className="log">
                {result.changes.map((c, i) => (
                  <p key={i}>
                    <b>{label(c.action, t)}</b>
                    <br />
                    {c.location} · {c.detail}
                  </p>
                ))}
              </div>
            </details>
            {skipped.length > 0 && (
              <details>
                <summary>
                  {t('未变小，保留原图', 'No reduction, kept original')} (
                  {skipped.length})<ChevronDown />
                </summary>
                <div className="log">
                  {skipped.map((f) => (
                    <p key={f.location}>{f.location}</p>
                  ))}
                </div>
              </details>
            )}
            <p>
              {t(
                '左侧列表已切换为副本复检结果。下载前请确认外链、版式及剩余风险项。',
                'Findings now show the rebuilt copy. Check links, layout and remaining items before downloading.',
              )}
            </p>
            <button
              type="button"
              className="primary"
              onClick={() => download(cleanName, result.data)}
            >
              <Download />
              {t('下载新副本', 'Download copy')}
            </button>
            <button type="button" className="text" onClick={onBack}>
              <ArrowLeft />
              {t('返回原件调整', 'Back to original')}
            </button>
          </>
        ) : (
          <>
            <h2>
              <SlidersHorizontal />
              {t('清理与压缩', 'Clean & shrink')}
            </h2>
            {actions.length > 0 && (
              <>
                <div className="presets">
                  <button
                    type="button"
                    className="preset-external"
                    onClick={() =>
                      onSelectChange(
                        actions.filter((a) =>
                          EXTERNAL_PRESET_ACTIONS.includes(a),
                        ),
                      )
                    }
                  >
                    {t('对外发送推荐', 'External share')}
                  </button>
                  <button type="button" onClick={() => onSelectChange([])}>
                    {t('清空勾选', 'Clear')}
                  </button>
                </div>
                <p className="preset-note">
                  {t(
                    '推荐预设保留修订与原图画质，避免误改排版。',
                    'External preset skips revision acceptance and image compression to preserve layout.',
                  )}
                </p>
              </>
            )}
            {actions.map((a) => {
              const items = current.findings.filter((f) => f.action === a)
              const isChecked = selected.includes(a)
              return (
                <div className="option" key={a}>
                  <label>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() =>
                        onSelectChange(
                          isChecked
                            ? selected.filter((v) => v !== a)
                            : [...selected, a],
                        )
                      }
                    />
                    <span>{label(a, t)}</span>
                  </label>
                  <details>
                    <summary>
                      {t('查看涉及项', 'View affected items')} ({items.length}){' '}
                      <ChevronDown />
                    </summary>
                    <div className="log">
                      {items.map((f, i) => (
                        <p key={i}>
                          {f.location}
                          <br />
                          {f.value}
                        </p>
                      ))}
                    </div>
                  </details>
                  {a === 'images' && isChecked && (
                    <>
                      <div className="selectors">
                        <label>
                          {t('最长边', 'Long edge')}
                          <select
                            value={max}
                            onChange={(e) => onMaxChange(+e.target.value)}
                          >
                            {[1440, 1920, 2560].map((n) => (
                              <option value={n} key={n}>
                                {n}px
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          JPEG
                          <select
                            value={quality}
                            onChange={(e) => onQualityChange(+e.target.value)}
                          >
                            {[0.75, 0.82, 0.9].map((n) => (
                              <option key={n} value={n}>
                                {n * 100}%
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <p>
                        {t(
                          '仅处理大于 200 KB 且重编码后更小的图片。缩放与 JPEG 有损，保留 PNG 透明度。',
                          'Only smaller re-encodes over 200 KB. Resizing and JPEG are lossy. PNG transparency retained.',
                        )}
                      </p>
                    </>
                  )}
                </div>
              )
            })}
            {blockedEntries.map(([a, v]) => (
              <p className="blocked" key={a}>
                {label(a, t)} · {label(v, t)}
              </p>
            ))}
            {!actions.length ? (
              <p>
                {t(
                  '没有可安全自动处理的项目，请参照左侧建议在原应用中手动核对。',
                  'No supported automatic edits. Follow the manual guidance on the left.',
                )}
              </p>
            ) : (
              <>
                <p>
                  {t(
                    '删除页面也会移除其专属内容和相关统计属性。外链、宏和隐藏表请手动处理。签名文件请勿重写。',
                    'Page removal includes private parts and related statistics. Review links, macros and hidden sheets manually. Never rewrite signed files.',
                  )}
                </p>
                <button
                  type="button"
                  className="primary"
                  disabled={!selected.length}
                  onClick={onPrepare}
                >
                  <Eye />
                  {t('预览清理副本', 'Preview cleaned copy')} ({selected.length})
                </button>
              </>
            )}
          </>
        )}
        <ReportToolbar
          key={t('zh', 'en') + String(Boolean(result))}
          t={t}
          r={current}
          originalSize={result && source.size}
        />
      </div>
    </aside>
  )
}
