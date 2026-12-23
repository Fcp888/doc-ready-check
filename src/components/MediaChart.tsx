import { ChartBar } from 'lucide-react'
import { bytes, type Report } from '../lib/model'
import type { T } from '../i18n'

function mediaItems(report: Report) {
  const sizes = new Map<string, number>()
  let total = 0
  for (const f of report.findings) {
    if (f.key !== 'media' || f.bytes === undefined) continue
    sizes.set(f.location, f.bytes)
    total += f.bytes
  }
  return { sizes, total }
}

export function mediaBreakdown(source: Report, copy?: Report) {
  const before = mediaItems(source)
  const after = copy && mediaItems(copy)
  // Keep the original ranking so a removed or compressed item stays in view.
  const largest = [...before.sizes].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const scale = Math.max(
    1,
    ...largest.map(([path, n]) => Math.max(n, after?.sizes.get(path) ?? 0)),
  )
  const bar = (size: number, total: number) => ({
    size,
    width: (size / scale) * 100,
    share: total ? (size / total) * 100 : 0,
  })
  return {
    count: before.sizes.size,
    total: before.total,
    copyTotal: after?.total,
    items: largest.map(([path, n]) => ({
      path,
      original: bar(n, before.total),
      cleaned: after && bar(after.sizes.get(path) ?? 0, after.total),
      removed: after && !after.sizes.has(path),
    })),
  }
}

export function MediaChart({
  source,
  copy,
  t,
}: {
  source: Report
  copy?: Report
  t: T
}) {
  const { count, total, copyTotal, items } = mediaBreakdown(source, copy)
  if (!count) return null
  function bar(
    data: (typeof items)[number]['original'],
    caption?: string,
    removed?: boolean,
  ) {
    return (
      <div className="media-bar" title={data.size.toLocaleString() + ' B'}>
        {caption && <span>{caption}</span>}
        <svg aria-hidden="true">
          <rect
            rx="4"
            width={data.width + '%'}
            height="100%"
            fill="currentColor"
          />
        </svg>
        <b>{removed ? t('已移除', 'Removed') : bytes(data.size)}</b>
        <span>
          {data.share > 0 && data.share < 0.1 ? '<0.1' : data.share.toFixed(1)}%
        </span>
      </div>
    )
  }
  return (
    <section className="panel media-chart">
      <div className="section-title">
        <ChartBar />
        <h2>{t('媒体大小分布', 'Media size breakdown')}</h2>
        <b>
          {bytes(total)}
          {copyTotal !== undefined && ' → ' + bytes(copyTotal)}
        </b>
      </div>
      <small>
        {count > items.length &&
          t(`最大的 5 项（共 ${count} 项） · `, `Largest 5 of ${count} · `)}
        {t(
          '占各版本全部媒体解包后大小的比例',
          'Share of all unpacked media in each version',
        )}
      </small>
      {items.map(({ path, original, cleaned, removed }) => (
        <div className="media-item" key={path}>
          <b title={path}>{path}</b>
          {bar(original, copy && t('原件', 'Before'))}
          {cleaned && bar(cleaned, t('副本', 'After'), removed)}
        </div>
      ))}
    </section>
  )
}
