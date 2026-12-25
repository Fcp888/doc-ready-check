import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, LockKeyhole, ShieldCheck, TriangleAlert, X } from 'lucide-react'
import { inspect } from './lib'
import { demo } from './lib/demo'
import type { Session } from './lib/model'
import { label, labels, type T } from './i18n'
import { demoNames, Landing, type DemoFormat } from './components/Landing'
import { Review } from './components/Review'

export function App() {
  const [en, setEn] = useState(false)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [session, setSession] = useState<Session>()
  const [sessionKey, setSessionKey] = useState(0)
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

  async function open(f: File | DemoFormat | undefined) {
    if (busy) return
    if (!f) {
      setError('unsupported')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (typeof f !== 'string') {
        const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
        if (['docm', 'pptm', 'xlsm'].includes(ext)) throw Error('macroUnsupported')
        if (f.size > 104857600) throw Error('limit')
      }
      const data =
        typeof f === 'string'
          ? await demo(f)
          : new Uint8Array(await f.arrayBuffer())
      const next = await inspect(
        data,
        typeof f === 'string' ? demoNames[f] : f.name,
      )
      setSession(next)
      setSessionKey((k) => k + 1)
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
        if (!session) setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (e.dataTransfer.files.length) open(e.dataTransfer.files[0])
      }}
    >
      <header>
        <nav>
          <button type="button" className="brand" onClick={reset}>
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
                type="button"
                key={l}
                aria-pressed={Boolean(i) === en}
                onClick={() => setEn(Boolean(i))}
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
          <div className="warning-body">
            <span>{label(error, t)}</span>
            {!session && (
              <button
                type="button"
                className="warning-action"
                onClick={() => input.current?.click()}
              >
                {t('重新选择文件', 'Choose another file')}
              </button>
            )}
          </div>
          <button
            type="button"
            className="warning-close"
            onClick={() => setError('')}
            aria-label={t('关闭', 'Close')}
          >
            <X />
          </button>
        </div>
      )}
      {session ? (
        <Review
          key={sessionKey}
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
