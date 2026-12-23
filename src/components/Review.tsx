import { useState } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import {
  available,
  bytes,
  type Action,
  type Level,
  type Result,
  type Session,
} from '../lib/model'
import {
  DEFAULT_SELECTED_ACTIONS,
  type FindingCategory,
} from '../lib/guidance'
import { label, type T } from '../i18n'
import { FileIcon } from './FileIcon'
import { SummaryBar } from './SummaryBar'
import { MediaChart } from './MediaChart'
import { FindingsList } from './FindingsList'
import { CleanPanel } from './CleanPanel'

export function Review({
  session,
  t,
  reset,
  busy,
  fail,
}: {
  session: Session
  t: T
  reset: () => void
  busy: (v: boolean) => void
  fail: (e: unknown) => void
}) {
  const source = session.report
  const actions = available(source)
  const [selected, setSelected] = useState<Action[]>(
    actions.filter((a) => DEFAULT_SELECTED_ACTIONS.includes(a)),
  )
  const [max, setMax] = useState(1920)
  const [quality, setQuality] = useState(0.82)
  const [result, setResult] = useState<Result>()
  const [level, setLevel] = useState<'all' | Level>('all')
  const [category, setCategory] = useState<FindingCategory>('all')

  const name = source.name.replace(/(\.[^.]+)$/, '.clean$1')
  const current = result ? { ...result.report, name } : source

  async function prepare() {
    busy(true)
    try {
      const next = await session.clean({ selected, max, quality })
      setResult(next)
      setLevel('all')
      setCategory('all')
      window.scrollTo(0, 0)
    } catch (e) {
      fail(e)
    } finally {
      busy(false)
    }
  }

  function backToOriginal() {
    setResult(undefined)
    setLevel('all')
    setCategory('all')
    window.scrollTo(0, 0)
  }

  function toggleAction(action: Action) {
    setSelected((prev) =>
      prev.includes(action)
        ? prev.filter((a) => a !== action)
        : [...prev, action],
    )
  }

  return (
    <main className="workspace">
      <div className="filebar">
        <FileIcon type={current.format} />
        <div>
          <h2>{current.name}</h2>
          <small>
            {bytes(current.size)}　·　
            {result
              ? t('副本复检', 'Copy rechecked')
              : t('原件检查', 'Original scan')}
          </small>
        </div>
        <button type="button" className="text" onClick={reset}>
          <RotateCcw />
          {t('换个文件', 'Start over')}
        </button>
      </div>
      {current.locked && (
        <div className="warning">
          <TriangleAlert />
          {label(current.locked, t)}
        </div>
      )}
      <SummaryBar
        source={source}
        current={current}
        isCopy={Boolean(result)}
        activeLevel={level}
        onSelectLevel={setLevel}
        t={t}
      />
      <div className="grid">
        <div className="main-col">
          <MediaChart source={source} copy={result?.report} t={t} />
          <FindingsList
            key={String(Boolean(result))}
            r={current}
            t={t}
            level={level}
            onLevelChange={setLevel}
            category={category}
            onCategoryChange={setCategory}
            selected={selected}
            onToggleAction={toggleAction}
            isCopy={Boolean(result)}
          />
        </div>
        <CleanPanel
          source={source}
          current={current}
          cleanName={name}
          selected={selected}
          onSelectChange={setSelected}
          max={max}
          onMaxChange={setMax}
          quality={quality}
          onQualityChange={setQuality}
          result={result}
          onPrepare={prepare}
          onBack={backToOriginal}
          t={t}
        />
      </div>
    </main>
  )
}
