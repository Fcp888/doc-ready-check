import type { Finding } from './lib/model'

export const labels: Record<string, [string, string]> = {
  risk: ['敏感', 'Sensitive'],
  review: ['需复核', 'Review'],
  detail: ['信息', 'Info'],
  all: ['全部', 'All'],
  identity: [
    '清除作者、修改者、公司和经理',
    'Clear author, editor, company and manager',
  ],
  dates: ['移除创建、修改与打印日期', 'Remove creation, edit and print dates'],
  custom: ['移除自定义属性', 'Remove custom properties'],
  comments: ['删除批注与关联标记', 'Remove comments and associated markers'],
  notes: ['删除演讲者备注页', 'Delete speaker notes pages'],
  slides: ['删除隐藏幻灯片', 'Delete hidden slides'],
  accept: [
    '接受简单修订（保留插入，丢弃删除）',
    'Accept simple changes (keep insertions, discard deletions)',
  ],
  images: ['压缩 JPEG / PNG', 'Compress JPEG / PNG'],
  thumbnail: ['移除文档内嵌缩略图', 'Remove embedded preview thumbnail'],
  info: ['清空全部 PDF 信息字段', 'Clear all PDF Info entries'],
  xmp: ['移除文档 XMP 元数据', 'Remove document XMP metadata'],
  sticky: ['删除 PDF 便签和弹窗', 'Delete sticky notes and popups'],
  macro: ['VBA 宏', 'VBA macro'],
  object: ['嵌入对象', 'Embedded object'],
  workbookLink: ['外部工作簿', 'External workbook'],
  link: ['外部链接', 'External link'],
  meta: ['文档属性', 'Properties'],
  ratio: ['幻灯片比例', 'Slide ratio'],
  slideCount: ['幻灯片数', 'Slide count'],
  hiddenSlide: ['隐藏幻灯片', 'Hidden slide'],
  note: ['演讲者备注', 'Speaker notes'],
  comment: ['批注', 'Comment'],
  commentData: ['批注数据', 'Comment data'],
  sheet: ['工作表', 'Sheet'],
  defined: ['定义名称', 'Defined name'],
  header: ['页眉或页脚', 'Header / footer'],
  bookmark: ['书签', 'Bookmark'],
  hiddenText: ['隐藏文字', 'Hidden text'],
  edit: ['修订', 'Revision'],
  todo: ['占位符', 'Placeholder'],
  spaces: ['连续空格', 'Repeated spaces'],
  punct: ['中英文标点', 'Punctuation'],
  paper: ['页面尺寸', 'Page size'],
  font: ['字体引用', 'Font reference'],
  media: ['媒体', 'Media'],
  thumbnailItem: ['内嵌缩略图', 'Embedded thumbnail'],
  rsid: ['修订会话指纹', 'Revision session IDs'],
  pages: ['页数', 'Page count'],
  form: ['表单', 'Form'],
  attachment: ['附件', 'Attachment'],
  annotation: ['注释', 'Annotation'],
  customField: ['自定义属性', 'Custom property'],
  metadata: ['XMP 元数据', 'XMP metadata'],
  signed: [
    '检测到签名或签名字段。重写可能破坏签名，已禁用导出副本。',
    'Signature or signature field detected. Rewriting can invalidate it. Copy export disabled.',
  ],
  broken: [
    '存在失效的内部引用，已禁用导出副本。',
    'Broken package references. Copy export disabled.',
  ],
  encrypted: [
    '文件可能已加密或使用旧版格式。请先另存为未加密的现代格式。',
    'Encrypted or legacy file. Save an unencrypted modern copy first.',
  ],
  legacy: [
    '不支持旧版 .doc / .ppt / .xls。请在 Office 或 WPS 中另存为 .docx / .pptx / .xlsx。',
    'Legacy .doc / .ppt / .xls unsupported. Use Save As in Office or WPS to create .docx / .pptx / .xlsx.',
  ],
  macroUnsupported: [
    '暂不直接支持含宏格式 .docm / .pptm / .xlsm。如需体检内容，请先在 Office 或 WPS 中另存为 .docx / .pptx / .xlsx（会移除宏）。',
    'Macro-enabled .docm / .pptm / .xlsm files are not supported yet. Use Save As in Office or WPS to save a macro-free .docx / .pptx / .xlsx copy first.',
  ],
  unsupported: [
    '请选择 DOCX、PPTX、XLSX 或 PDF。',
    'Choose a DOCX, PPTX, XLSX or PDF.',
  ],
  limit: [
    '文件过大或结构超限（100 MB 文件、300 MB 解包、64 MB XML、12,000 个文件）。',
    'File or package exceeds limits (100 MB input, 300 MB expanded, 64 MB XML, 12,000 entries).',
  ],
  package: [
    '无法读取文档，请确认文件完整、未加密且扩展名正确。',
    'Cannot read this document. Check its integrity, extension and encryption.',
  ],
  xml: [
    'XML 无法安全解析。请在原应用中重新保存。',
    'Unsafe or invalid XML. Resave in the original application.',
  ],
  unsafe: [
    '无法安全完成或验证这些修改，请减少选项后重试。',
    'Cannot safely apply or verify these edits. Try fewer options.',
  ],
  noSavings: [
    '重新编码未减小图片体积，已保留原图。',
    'Re-encoding did not save space. Original images retained.',
  ],
  complexSlides: [
    '存在自定义放映、分节、跨页引用或没有剩余页面，请在 PowerPoint 中处理。',
    'Custom shows, sections, slide references or no remaining slides. Edit in PowerPoint.',
  ],
  complexComments: [
    '复杂批注或混合绘图，请在原应用中删除。',
    'Complex comments or mixed drawings. Remove in the original application.',
  ],
  complexEdits: [
    '含批注、移动或复杂修订。请在 Word 中审阅。',
    'Comments, moves or complex changes detected. Review in Word.',
  ],
  replies: [
    '含回复关系，请在 PDF 编辑器中删除。',
    'Annotation replies detected. Use a PDF editor.',
  ],
  sharedThumbnail: [
    '缩略图被其他部件引用，已阻止自动移除。',
    'Thumbnail is referenced by another part. Automatic removal blocked.',
  ],
}
export type T = (zh: string, en: string) => string
export function findingValue(f: Finding, t: T) {
  if (f.key !== 'sheet' || !['hidden', 'veryHidden'].includes(f.value))
    return f.value
  const reason = t(
    '隐藏的数据仍在文件中。为避免破坏公式引用，自动清理会保留此表及其隐藏状态。',
    'Hidden data stays in the file. Cleaning preserves this sheet and its visibility to protect formula references.',
  )
  const steps =
    f.value === 'hidden'
      ? t(
          '在 Excel 或 WPS 中打开副本，右键单击工作表标签，选择「取消隐藏」并选中此表。',
          'In a copy, right-click a sheet tab in Excel or WPS, choose Unhide and select this sheet.',
        )
      : t(
          'Excel 的「取消隐藏」列表不显示此表。请在副本中用桌面版 Excel 的 VBA 编辑器选中此表，将 Visible 改为 xlSheetVisible。若 WPS 无法显示，请联系文件所有者。',
          'Excel’s Unhide list omits this sheet. In a copy, select it in desktop Excel’s VBA editor and set Visible to xlSheetVisible. If WPS cannot show it, ask the workbook owner.',
        )
  return [
    f.value,
    reason,
    steps,
    t(
      '发送前检查数据，移除敏感内容并复核公式。',
      'Before sending, review the data, remove sensitive content and check formulas.',
    ),
  ].join('\n')
}
export const label = (key: string, t: T) =>
  labels[key] ? t(...labels[key]) : key
export const findingLabel = (key: string, t: T) =>
  label(
    (
      {
        notes: 'note',
        slides: 'slideCount',
        xmp: 'metadata',
        custom: 'customField',
        thumbnail: 'thumbnailItem',
      } as Record<string, string>
    )[key] ?? key,
    t,
  )
