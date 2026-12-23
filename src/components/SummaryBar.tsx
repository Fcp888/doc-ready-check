import { CheckCircle2, Info, LockKeyhole, ShieldAlert } from 'lucide-react'
import { bytes, formatSizeChange, type Level, type Report } from '../lib/model'
import { countByLevel, verdictSummary } from '../lib/guidance'
import { label, type T } from '../i18n'

export function SummaryBar({
  source,
  current,
  isCopy,
  activeLevel,
  onSelectLevel,
  t,
}: {
  source: Report
  current: Report
  isCopy: boolean
  activeLevel: 'all' | Level
  onSelectLevel: (level: 'all' | Level) => void
  t: T
}) {
  const counts = countByLevel(current)
  const beforeCounts = countByLevel(source)
  const verdict = verdictSummary(current, t, isCopy)
  const VerdictIcon =
    verdict.tone === 'locked'
      ? LockKeyhole
      : verdict.tone === 'risk'
        ? ShieldAlert
        : verdict.tone === 'review'
          ? Info
          : CheckCircle2

  const levelCards: Level[] = ['risk', 'review', 'detail']
  return (
    <section className="summary-strip" aria-label={t('体检结论概览', 'Inspection summary')}>
      <div className={'verdict-banner ' + verdict.tone}>
        <VerdictIcon />
        <div>
          <strong>{verdict.title}</strong>
          <p>{verdict.next}</p>
        </div>
      </div>
      <div className="kpi-grid">
        {levelCards.map((lvl) => {
          const val = counts[lvl]
          const prev = beforeCounts[lvl]
          const active = activeLevel === lvl
          return (
            <button
              type="button"
              key={lvl}
              className={`kpi-card ${lvl}${active ? ' selected' : ''}`}
              aria-pressed={active}
              onClick={() => onSelectLevel(active ? 'all' : lvl)}
            >
              <span>{label(lvl, t)}</span>
              <strong>
                {isCopy && prev !== val ? (
                  <>
                    <small>{prev} →</small> {val}
                  </>
                ) : (
                  val
                )}
              </strong>
              <small>
                {active
                  ? t('已筛选 · 再点取消', 'Filtered · click to clear')
                  : t('点击只看此类', 'Click to filter')}
              </small>
            </button>
          )
        })}
        <div className="kpi-card size">
          <span>{t('文件体积', 'File size')}</span>
          <strong>{bytes(current.size)}</strong>
          <small>
            {isCopy
              ? `${bytes(source.size)} · ${formatSizeChange(source.size, current.size)}`
              : current.format.toUpperCase()}
          </small>
        </div>
      </div>
    </section>
  )
}
