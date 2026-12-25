import { useId, useState } from 'react'
import { Check, Plus, RotateCcw, Search, X } from 'lucide-react'
import type { Action, Level, Report } from '../lib/model'
import {
  canAutoClean,
  categoryLabels,
  countByLevel,
  findingCategory,
  findingGuidance,
  type FindingCategory,
} from '../lib/guidance'
import { findingLabel, findingValue, label, type T } from '../i18n'

const CATEGORY_ORDER: FindingCategory[] = [
  'all',
  'actionable',
  'manual',
  'privacy',
  'annotations',
  'hidden',
  'links',
  'layout',
]

export function FindingsList({
  r,
  t,
  level,
  onLevelChange,
  category,
  onCategoryChange,
  selected,
  onToggleAction,
  isCopy,
}: {
  r: Report
  t: T
  level: 'all' | Level
  onLevelChange: (lvl: 'all' | Level) => void
  category: FindingCategory
  onCategoryChange: (cat: FindingCategory) => void
  selected: Action[]
  onToggleAction: (action: Action) => void
  isCopy: boolean
}) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(80)
  const panelId = useId()
  const counts = countByLevel(r)
  const levels = ['all', 'risk', 'review', 'detail'] as const

  const availableCategories = CATEGORY_ORDER.filter((cat) => {
    if (cat === 'all') return true
    if (cat === 'actionable') return !isCopy && r.findings.some((f) => canAutoClean(f, r))
    if (cat === 'manual')
      return r.findings.some((f) => findingGuidance(f, r, t).mode === 'manual')
    return r.findings.some((f) => findingCategory(f) === cat)
  })

  const normalizedQuery = query.trim().toLowerCase()
  const matches = r.findings.filter((f) => {
    if (level !== 'all' && f.level !== level) return false
    if (category === 'actionable' && !canAutoClean(f, r)) return false
    if (category === 'manual' && findingGuidance(f, r, t).mode !== 'manual')
      return false
    if (
      category !== 'all' &&
      category !== 'actionable' &&
      category !== 'manual' &&
      findingCategory(f) !== category
    )
      return false
    if (!normalizedQuery) return true
    const g = findingGuidance(f, r, t)
    return [
      findingValue(f, t),
      f.location,
      f.key,
      findingLabel(f.key, t),
      g.risk,
      g.fix,
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery)
  })

  const hasActiveFilters =
    level !== 'all' || category !== 'all' || Boolean(normalizedQuery)

  const resetFilters = () => {
    onLevelChange('all')
    onCategoryChange('all')
    setQuery('')
    setLimit(80)
  }

  return (
    <div className="panel findings">
      <div className="tabs" role="tablist" aria-label={t('按风险等级筛选', 'Filter by severity')}>
        {levels.map((l, idx) => (
          <button
            type="button"
            id={`${panelId}-tab-${l}`}
            role="tab"
            aria-selected={level === l}
            aria-controls={panelId}
            tabIndex={level === l ? 0 : -1}
            className={l + ' ' + (level === l ? 'chosen' : '')}
            key={l}
            onClick={() => {
              onLevelChange(l)
              setLimit(80)
            }}
            onKeyDown={(e) => {
              let next = -1
              if (e.key === 'ArrowRight') next = (idx + 1) % levels.length
              else if (e.key === 'ArrowLeft') next = (idx - 1 + levels.length) % levels.length
              else if (e.key === 'Home') next = 0
              else if (e.key === 'End') next = levels.length - 1
              if (next < 0) return
              e.preventDefault()
              const target = levels[next]
              onLevelChange(target)
              setLimit(80)
              document.getElementById(`${panelId}-tab-${target}`)?.focus()
            }}
          >
            {label(l, t)}{' '}
            <b>{l === 'all' ? r.findings.length : counts[l]}</b>
          </button>
        ))}
      </div>
      {availableCategories.length > 2 && (
        <div className="category-chips" aria-label={t('按类别筛选', 'Filter by category')}>
          {availableCategories.map((cat) => (
            <button
              type="button"
              key={cat}
              className={category === cat ? 'chip chosen' : 'chip'}
              aria-pressed={category === cat}
              onClick={() => {
                onCategoryChange(cat)
                setLimit(80)
              }}
            >
              {t(...categoryLabels[cat])}
            </button>
          ))}
        </div>
      )}
      <div className="search-row">
        <label className="search">
          <Search />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(80)
            }}
            placeholder={t(
              '搜索项目、风险、原文或路径',
              'Search checks, risks, values or paths',
            )}
          />
          {query && (
            <button
              type="button"
              className="clear-search"
              onClick={() => {
                setQuery('')
                setLimit(80)
              }}
              aria-label={t('清空搜索', 'Clear search')}
            >
              <X />
            </button>
          )}
        </label>
        {hasActiveFilters && (
          <button
            type="button"
            className="reset-filters-inline"
            onClick={resetFilters}
          >
            <RotateCcw />
            {t('重置', 'Reset')}
          </button>
        )}
      </div>
      <div
        className="list"
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${panelId}-tab-${level}`}
      >
        {matches.slice(0, limit).map((f, i) => {
          const g = findingGuidance(f, r, t)
          const auto = !isCopy && canAutoClean(f, r)
          const checked = Boolean(auto && f.action && selected.includes(f.action))
          return (
            <div className="finding" key={`${f.key}-${f.location}-${i}`}>
              <span className={'badge ' + f.level}>{label(f.level, t)}</span>
              <div className="finding-body">
                <div className="finding-head">
                  <b>{findingLabel(f.key, t)}</b>
                  {g.mode === 'auto' && !isCopy && (
                    <span className="mode-pill auto">
                      {t('可一键清理', 'Auto-clean')}
                    </span>
                  )}
                  {g.mode === 'manual' && (
                    <span className="mode-pill manual">
                      {t('需手动处理', 'Manual')}
                    </span>
                  )}
                  <small>{f.location}</small>
                </div>
                <div className="finding-value">
                  {findingValue(f, t) || '—'}
                  {f.bytes !== undefined
                    ? ' (' + f.bytes.toLocaleString() + ' B)'
                    : ''}
                </div>
                {(f.level !== 'detail' || auto) && (
                  <div className="guidance">
                    <span>
                      <strong>{t('风险：', 'Risk: ')}</strong>
                      {g.risk}
                    </span>
                    <span>
                      <strong>{t('怎么修：', 'Fix: ')}</strong>
                      {g.fix}
                    </span>
                    {auto && f.action && (
                      <button
                        type="button"
                        className={'quick-toggle' + (checked ? ' active' : '')}
                        onClick={() => onToggleAction(f.action!)}
                      >
                        {checked ? <Check /> : <Plus />}
                        {checked
                          ? t('已加入清理', 'Selected')
                          : t('加入清理', 'Select to clean')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {!matches.length && (
        <div className="empty">
          <p>
            {hasActiveFilters
              ? t('当前筛选条件下没有匹配项', 'No findings match the current filters')
              : t('此文档未产生检查条目', 'No findings reported')}
          </p>
          {hasActiveFilters && (
            <button type="button" className="reset-btn" onClick={resetFilters}>
              <RotateCcw />
              {t('重置全部筛选', 'Reset all filters')}
            </button>
          )}
        </div>
      )}
      {matches.length > limit && (
        <button
          type="button"
          className="text"
          onClick={() => setLimit(limit + 80)}
        >
          {t(`显示更多（剩余 ${matches.length - limit} 项）`, `Show more (${matches.length - limit} left)`)} ↓
        </button>
      )}
    </div>
  )
}
