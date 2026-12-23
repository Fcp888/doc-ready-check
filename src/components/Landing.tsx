import {
  ArrowUpRight,
  ChevronDown,
  CloudOff,
  FileCheck2,
  FlaskConical,
  FolderOpen,
  ScanLine,
} from 'lucide-react'
import type { T } from '../i18n'
import { FileIcon } from './FileIcon'

export const demos = ['docx', 'pptx', 'pdf'] as const
export type DemoFormat = (typeof demos)[number]
export const demoNames: Record<DemoFormat, string> = {
  docx: 'Research-brief.docx',
  pptx: 'Field-Notes.pptx',
  pdf: 'Appendix.pdf',
}

export function Landing({
  t,
  choose,
  tryDemo,
  drag,
}: {
  t: T
  choose: () => void
  tryDemo: (f: DemoFormat) => void
  drag: boolean
}) {
  const highlights = [
    t('批注与修订记录', 'Comments & revisions'),
    t('作者/公司/本机路径', 'Author & local paths'),
    t('隐藏页与隐藏工作表', 'Hidden slides & sheets'),
    t('超大图片体积', 'Oversized images'),
  ]
  const samples = [
    {
      type: 'docx' as const,
      title: t('调研报告', 'Research brief'),
      tags: t('作者信息 · 批注 · 大图', 'Author · Comment · Photo'),
    },
    {
      type: 'pptx' as const,
      title: t('项目提案', 'Project proposal'),
      tags: t('隐藏页 · 演讲者备注', 'Hidden slide · Notes'),
    },
    {
      type: 'pdf' as const,
      title: t('交付附件', 'Appendix'),
      tags: t('混合纸张 · 便签', 'Mixed sizes · Sticky note'),
    },
  ]
  const scopes = [
    {
      format: 'DOCX',
      detail: t(
        '属性、批注、修订、修订会话指纹（w:rsids）、隐藏文字、分节纸张、字体、标点与占位符',
        'Properties, comments, revisions, session IDs (w:rsids), hidden text, paper, fonts and placeholders',
      ),
    },
    {
      format: 'PPTX',
      detail: t(
        '属性、内嵌缩略图、备注、批注、隐藏页、全局比例和字体',
        'Properties, thumbnails, notes, comments, hidden slides, global ratio and fonts',
      ),
    },
    {
      format: 'XLSX',
      detail: t(
        '属性、隐藏/深度隐藏工作表（附排查指引）、批注、定义名称与外部工作簿',
        'Properties, hidden/veryHidden sheets (with manual steps), comments, defined names and external workbooks',
      ),
    },
    {
      format: 'PDF',
      detail: t(
        '信息字典、文档 XMP、页面尺寸、注释、表单、附件与签名线索',
        'Info, XMP, page sizes, annotations, fields, attachments and signature indicators',
      ),
    },
  ]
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
              '拖进文件即可看懂隐私风险与修改建议，按需勾选清理、压缩图片，生成复检后的新副本。',
              'Drop a file to see plain-language privacy risks and fixes. Pick what to clean, shrink images and export a rechecked copy.',
            )}
          </p>
          <ul className="check-pills" aria-label={t('检查重点', 'Key checks')}>
            {highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="promises">
            <span>
              <CloudOff />
              {t('全程本地运行，不上传', 'Local only — no uploads')}
            </span>
            <span>
              <FileCheck2 />
              {t('只生成新副本，不改原件', 'Original always preserved')}
            </span>
          </div>
        </div>
        <button
          type="button"
          className={'drop ' + (drag ? 'active' : '')}
          onClick={choose}
        >
          <span className="art">
            {(['docx', 'pptx', 'xlsx', 'pdf'] as const).map((type) => (
              <FileIcon type={type} key={type} />
            ))}
          </span>
          <strong>
            {drag
              ? t('松开即可开始检查', 'Release to inspect locally')
              : t('拖放文档到这里', 'Drop a document here')}
          </strong>
          <span className="formats">
            DOCX · PPTX · XLSX · PDF　/　≤ 100 MB
          </span>
          <span className="primary">
            <FolderOpen />
            {t('选择本地文件', 'Choose a file')}
          </span>
          <span className="drop-note">
            {t(
              '旧版 .doc/.ppt/.xls 或含宏格式请先在 Office/WPS 另存为现代无宏格式',
              'Save legacy .doc/.ppt/.xls or macro files as modern macro-free copies first',
            )}
          </span>
        </button>
      </section>
      <section className="samples">
        <div className="section-title">
          <FlaskConical />
          <h2>{t('一键试用示例文档', 'Try a sample in one click')}</h2>
          <small>
            {t('点击即在内存生成并体检，无需找文件', 'Generated and scanned in memory')}
          </small>
        </div>
        <div className="cards">
          {samples.map(({ type, title, tags }) => (
            <button
              type="button"
              key={type}
              className="sample"
              onClick={() => tryDemo(type)}
            >
              <FileIcon type={type} />
              <span>
                <b>
                  {title} <small>{type.toUpperCase()}</small>
                </b>
                <span>{tags}</span>
              </span>
              <ArrowUpRight />
            </button>
          ))}
        </div>
      </section>
      <details className="scope">
        <summary>
          <ScanLine />
          {t('各格式检查范围与安全边界', 'Coverage and safety limits')}
          <ChevronDown />
        </summary>
        {scopes.map(({ format, detail }) => (
          <p key={format}>
            <b>{format}</b> {detail}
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
