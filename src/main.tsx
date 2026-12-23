import { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  ArrowLeft,
  LockKeyhole,
  ShieldCheck,
  FileCheck2,
  ScanLine,
  CloudOff,
  ChevronDown,
  Download,
  FolderOpen,
  LoaderCircle,
  TriangleAlert,
  Search,
  SlidersHorizontal,
  Eye,
  FileText,
  FileJson,
  Copy,
  Check,
  RotateCcw,
  FlaskConical,
  X,
} from 'lucide-react'
import { inspect } from './lib'
import { demo } from './lib/demo'
import {
  type Format,
  type Report,
  type Session,
  type Result,
  type Action,
  type Level,
  available,
  bytes,
  formatSizeChange,
} from './lib/model'
import { markdownSummary, privacyWarning, standalone } from './lib/report'
import { type T, label, findingLabel, findingValue, labels } from './i18n'
import { MediaChart } from './MediaChart'
import './style.css'

const demos = ['docx', 'pptx', 'pdf'] as const
const demoNames = {
  docx: 'Research-brief.docx',
  pptx: 'Field-Notes.pptx',
  pdf: 'Appendix.pdf',
}
const icons = { docx: 'W', pptx: 'P', xlsx: 'X', pdf: 'PDF' }
function FileIcon({ type }: { type: Format }) {
  return (
    <span className={'paper ' + type} aria-hidden>
      <i />
      <b>{icons[type]}</b>
      <em />
    </span>
  )
}
function Landing({
  t,
  choose,
  tryDemo,
  drag,
}: {
  t: T
  choose: () => void
  tryDemo: (f: (typeof demos)[number]) => void
  drag: boolean
}) {
  return (
    <main className="landing">
      <section className="hero">
        <div className="intro">
          <div className="eyebrow">
            <span /> {t('文档交付检查', 'DOCUMENT PREFLIGHT')}
          </div>
          <h1>
            {t('交稿前，', 'One last check')}
            <br />
            <strong>{t('再检查一遍。', 'before you send.')}</strong>
          </h1>
          <p>
            {t(
              '找出文档里的隐私痕迹、隐藏内容和格式问题，按需清理、压缩，导出新副本。',
              'Find privacy leaks, hidden content and layout issues. Choose what to clean, compress images and save a new copy.',
            )}
          </p>
          <div className="promises">
            <span>
              <CloudOff />
              {t('文件不上传', 'No uploads')}
            </span>
            <span>
              <FileCheck2 />
              {t('保留原文件', 'Original preserved')}
            </span>
          </div>
        </div>
        <button className={'drop ' + (drag ? 'active' : '')} onClick={choose}>
          <span className="art">
            {(['docx', 'pptx', 'xlsx', 'pdf'] as const).map((type) => (
              <FileIcon type={type} key={type} />
            ))}
          </span>
          <strong>{t('拖放文档到这里', 'Drop a document here')}</strong>
          <span className="formats">DOCX · PPTX · XLSX · PDF　/　≤ 100 MB</span>
          <span className="primary">
            <FolderOpen />
            {t('选择本地文件', 'Choose a file')}
          </span>
        </button>
      </section>
      <section className="samples">
        <div className="section-title">
          <FlaskConical />
          <h2>{t('试用示例文档', 'Try a sample')}</h2>
          <small>
            {t('点击即生成并检查', 'Generated and scanned on click')}
          </small>
        </div>
        <div className="cards">
          {demos.map((type, i) => (
            <button key={type} className="sample" onClick={() => tryDemo(type)}>
              <FileIcon type={type} />
              <span>
                <b>
                  {
                    [
                      t('调研报告', 'Research brief'),
                      t('项目提案', 'Project proposal'),
                      t('交付附件', 'Appendix'),
                    ][i]
                  }{' '}
                  <small>{type.toUpperCase()}</small>
                </b>
                <span>
                  {
                    [
                      t('作者信息 · 批注 · 大图', 'Author · Comment · Photo'),
                      t('隐藏页 · 演讲者备注', 'Hidden slide · Notes'),
                      t('混合纸张 · 便签', 'Mixed sizes · Sticky note'),
                    ][i]
                  }
                </span>
              </span>
              <ArrowUpRight />
            </button>
          ))}
        </div>
      </section>
      <details className="scope">
        <summary>
          <ScanLine />
          {t('各格式检查范围与限制', 'Coverage and limitations')}
          <ChevronDown />
        </summary>
        {(['docx', 'pptx', 'xlsx', 'pdf'] as const).map((f, i) => (
          <p key={f}>
            <b>{f.toUpperCase()}</b>{' '}
            {
              [
                t(
                  '属性、批注、修订、隐藏文字、分节纸张、字体、标点与占位符',
                  'Properties, comments, revisions, hidden text, paper, fonts and placeholders',
                ),
                t(
                  '属性、备注、批注、隐藏页、全局比例和字体',
                  'Properties, notes, comments, hidden slides, global ratio and fonts',
                ),
                t(
                  '属性、隐藏表、批注、定义名称与外部工作簿',
                  'Properties, hidden sheets, comments, defined names and external workbooks',
                ),
                t(
                  '信息字典、文档 XMP、页面、注释、表单、附件与签名线索',
                  'Info, XMP, pages, annotations, fields, attachments and signature indicators',
                ),
              ][i]
            }
          </p>
        ))}
        <p>
          {t(
            'Office 另查外链、宏、媒体和嵌入对象。字体提示仅供参考。无法保证发现所有隐私或签名，签名文件请勿重写。',
            'Office scans also cover external links, macros, media and embedded objects. Font warnings are estimates. Detection is incomplete. Never rewrite signed files.',
          )}
        </p>
      </details>
    </main>
  )
}
function download(
  name: string,
  data: string | Uint8Array,
  mime = 'application/octet-stream',
) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : data.slice()], { type: mime }),
  )
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function Findings({ r, t }: { r: Report; t: T }) {
  const [level, setLevel] = useState<'all' | Level>('all')
  const [query, setQuery] = useState('')
  const [limit, more] = useState(80)
  const levels = ['all', 'risk', 'review', 'detail'] as const
  const matches = r.findings.filter(
    (f) =>
      (level === 'all' || f.level === level) &&
      [findingValue(f, t), f.location, f.key, findingLabel(f.key, t)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <div className="panel findings">
      <div className="tabs">
        {levels.map((l) => (
          <button
            className={l + ' ' + (level === l ? 'chosen' : '')}
            key={l}
            onClick={() => {
              setLevel(l)
              more(80)
            }}
          >
            {label(l, t)}{' '}
            <b>
              {l === 'all'
                ? r.findings.length
                : r.findings.filter((f) => f.level === l).length}
            </b>
          </button>
        ))}
      </div>
      <label className="search">
        <Search />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            more(80)
          }}
          placeholder={t(
            '搜索项目、内容或文件路径',
            'Search checks, values or paths',
          )}
        />
      </label>
      <div className="list">
        {matches.slice(0, limit).map((f, i) => (
          <div className="finding" key={i}>
            <span className={'badge ' + f.level}>{label(f.level, t)}</span>
            <div>
              <b>{findingLabel(f.key, t)}</b>
              <small>{f.location}</small>
              <div>
                {findingValue(f, t) || '—'}
                {f.bytes !== undefined
                  ? ' (' + f.bytes.toLocaleString() + ' B)'
                  : ''}
              </div>
            </div>
          </div>
        ))}
      </div>
      {!matches.length && (
        <p className="empty">{t('没有匹配项', 'No matches')}</p>
      )}
      {matches.length > limit && (
        <button className="text" onClick={() => more(limit + 80)}>
          {t('显示更多', 'Show more')} ↓
        </button>
      )}
    </div>
  )
}
function Reports({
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
      <b>{t('当前检查报告', 'Current report')}</b>
      <small id="report-privacy">{privacyWarning(t)}</small>
      <div>
        <button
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
function Review({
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
  const source = session.report,
    actions = available(source)
  const [selected, setSelected] = useState<Action[]>(
    actions.filter((a) => ['identity', 'info'].includes(a)),
  )
  const [max, setMax] = useState(1920),
    [quality, setQuality] = useState(0.82)
  const [result, setResult] = useState<Result>()
  const name = source.name.replace(/(\.[^.]+)$/, '.clean$1')
  const r = result ? { ...result.report, name } : source
  async function prepare() {
    busy(true)
    try {
      setResult(await session.clean({ selected, max, quality }))
      window.scrollTo(0, 0)
    } catch (e) {
      fail(e)
    } finally {
      busy(false)
    }
  }
  const skipped =
    result && selected.includes('images')
      ? source.findings.filter(
          (f) =>
            f.action === 'images' &&
            !result.changes.some((c) => c.location === f.location),
        )
      : []
  return (
    <main className="workspace">
      <div className="filebar">
        <FileIcon type={r.format} />
        <div>
          <h2>{r.name}</h2>
          <small>
            {bytes(r.size)}　·　
            {result
              ? t('副本复检', 'Copy rechecked')
              : t('原件检查', 'Original scan')}
          </small>
        </div>
        <button className="text" onClick={reset}>
          <RotateCcw />
          {t('换个文件', 'Start over')}
        </button>
      </div>
      {r.locked && (
        <div className="warning">
          <TriangleAlert />
          {label(r.locked, t)}
        </div>
      )}
      <div className="grid">
        <div>
          <MediaChart source={source} copy={result?.report} t={t} />
          <Findings t={t} r={r} key={String(!!result)} />
        </div>
        <aside>
          <div className="panel settings">
            {result ? (
              <>
                <h2>
                  <ShieldCheck />
                  {t('副本已重新解析', 'Copy rechecked')}
                </h2>
                <div className={r.size > source.size ? 'delta grew' : 'delta'}>
                  {bytes(source.size)} → {bytes(r.size)}{' '}
                  <strong>{formatSizeChange(source.size, r.size)}</strong>
                </div>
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
                    '结果列表已更新为副本内容。请检查链接、版式及可见内容后再发送。',
                    'Review remaining findings, links, layout and visible content before sending.',
                  )}
                </p>
                <button
                  className="primary"
                  onClick={() => download(name, result.data)}
                >
                  <Download />
                  {t('下载新副本', 'Download copy')}
                </button>
                <button
                  className="text"
                  onClick={() => {
                    setResult(undefined)
                    window.scrollTo(0, 0)
                  }}
                >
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
                  <div className="presets">
                    <button
                      type="button"
                      className="preset-external"
                      onClick={() =>
                        setSelected(
                          actions.filter((a) =>
                            [
                              'identity',
                              'dates',
                              'custom',
                              'comments',
                              'notes',
                              'slides',
                              'thumbnail',
                              'info',
                              'xmp',
                              'sticky',
                            ].includes(a),
                          ),
                        )
                      }
                    >
                      {t('对外发送推荐', 'External share')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected([])}
                    >
                      {t('清空勾选', 'Clear')}
                    </button>
                  </div>
                )}
                {actions.map((a) => {
                  const items = r.findings.filter((f) => f.action === a)
                  return (
                    <div className="option" key={a}>
                      <label>
                        <input
                          type="checkbox"
                          checked={selected.includes(a)}
                          onChange={() =>
                            setSelected(
                              selected.includes(a)
                                ? selected.filter((v) => v !== a)
                                : [...selected, a],
                            )
                          }
                        />
                        <span>{label(a, t)}</span>
                      </label>
                      <details>
                        <summary>
                          {t('查看涉及项', 'View affected items')} (
                          {items.length}) <ChevronDown />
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
                      {a === 'images' && selected.includes(a) && (
                        <>
                          <div className="selectors">
                            <label>
                              {t('最长边', 'Long edge')}
                              <select
                                value={max}
                                onChange={(e) => setMax(+e.target.value)}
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
                                onChange={(e) => setQuality(+e.target.value)}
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
                {Object.entries(r.blocked)
                  .filter(([a]) => r.findings.some((f) => f.action === a))
                  .map(([a, v]) => (
                    <p className="blocked" key={a}>
                      {label(a, t)} · {label(v, t)}
                    </p>
                  ))}
                {!actions.length ? (
                  <p>
                    {t(
                      '没有可安全自动处理的项目。',
                      'No supported automatic edits.',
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
                      className="primary"
                      disabled={!selected.length}
                      onClick={prepare}
                    >
                      <Eye />
                      {t('预览清理副本', 'Preview cleaned copy')} (
                      {selected.length})
                    </button>
                  </>
                )}
              </>
            )}
            <Reports
              key={t('zh', 'en') + !!result}
              t={t}
              r={r}
              originalSize={result && source.size}
            />
          </div>
        </aside>
      </div>
    </main>
  )
}
function App() {
  const [en, setEn] = useState(false),
    [drag, setDrag] = useState(false),
    [busy, setBusy] = useState(false)
  const [error, setError] = useState(''),
    [session, setSession] = useState<Session>()
  const input = useRef<HTMLInputElement>(null)
  const t: T = (zh, enText) => (en ? enText : zh)
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title =
      'Doc Ready Check · ' + t('交稿前文档体检', 'Document preflight')
  }, [en])
  const reset = () => {
    setSession(undefined)
    setError('')
    window.scrollTo(0, 0)
  }
  const fail = (e: unknown) => {
    setError(
      e instanceof Error && Object.hasOwn(labels, e.message)
        ? e.message
        : 'package',
    )
    window.scrollTo(0, 0)
  }
  async function open(f: File | (typeof demos)[number]) {
    if (busy || !f) return
    setBusy(true)
    setError('')
    try {
      if (typeof f !== 'string' && f.size > 104857600) throw Error('limit')
      const data =
        typeof f === 'string'
          ? await demo(f)
          : new Uint8Array(await f.arrayBuffer())
      const next = await inspect(
        data,
        typeof f === 'string' ? demoNames[f] : f.name,
      )
      setSession(next)
      window.scrollTo(0, 0)
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      className="app"
      onDragOver={(e) => {
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (!session) open(e.dataTransfer.files[0])
      }}
    >
      <header>
        <nav>
          <button className="brand" onClick={reset}>
            <img src="./mark.svg" alt="" />
            Doc Ready Check
          </button>
          <div className="privacy">
            <LockKeyhole />
            {t('仅在本机处理', 'Local only')}
          </div>
          <div className="lang">
            {['中文', 'EN'].map((l, i) => (
              <button
                key={l}
                aria-pressed={!!i === en}
                onClick={() => setEn(!!i)}
              >
                {l}
              </button>
            ))}
          </div>
        </nav>
      </header>
      <input
        hidden
        type="file"
        accept=".docx,.pptx,.xlsx,.pdf"
        ref={input}
        onChange={(e) => {
          if (e.target.files?.length) open(e.target.files[0])
          e.target.value = ''
        }}
      />
      {error && (
        <div className="warning" role="alert">
          <TriangleAlert />
          {label(error, t)}
          <button onClick={() => setError('')} aria-label={t('关闭', 'Close')}>
            <X />
          </button>
        </div>
      )}
      {session ? (
        <Review
          t={t}
          session={session}
          reset={reset}
          busy={(b) => {
            setBusy(b)
            if (b) setError('')
          }}
          fail={fail}
        />
      ) : (
        <Landing
          t={t}
          choose={() => input.current?.click()}
          tryDemo={open}
          drag={drag}
        />
      )}
      <footer>
        <ShieldCheck />
        {t(
          '文件仅在浏览器内处理，刷新即清空。',
          'Files stay in your browser. Reload to clear.',
        )}
      </footer>
      {busy && (
        <div className="busy" role="status">
          <LoaderCircle />
          {session
            ? t('生成副本并复检…', 'Rebuilding and rechecking…')
            : t('正在本地检查…', 'Checking locally…')}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
