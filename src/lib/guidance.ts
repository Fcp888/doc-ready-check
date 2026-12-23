import type { Action, Finding, Level, Report } from './model'
import type { T } from '../i18n'

export const DEFAULT_SELECTED_ACTIONS: readonly Action[] = ['identity', 'info']

export const EXTERNAL_PRESET_ACTIONS: readonly Action[] = [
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
]

export type FindingCategory =
  | 'all'
  | 'actionable'
  | 'manual'
  | 'privacy'
  | 'annotations'
  | 'hidden'
  | 'links'
  | 'layout'

export type GuidanceMode = 'auto' | 'manual' | 'info'

export type Guidance = {
  mode: GuidanceMode
  risk: string
  fix: string
}

export function countByLevel(r: Report): Record<Level, number> {
  const counts: Record<Level, number> = { risk: 0, review: 0, detail: 0 }
  for (const f of r.findings) counts[f.level]++
  return counts
}

export function canAutoClean(f: Finding, r: Report): f is Finding & { action: Action } {
  return Boolean(f.action && !r.locked && !r.blocked[f.action])
}

export function findingCategory(f: Finding): Exclude<FindingCategory, 'all' | 'actionable' | 'manual'> {
  if (
    ['meta', 'custom', 'xmp', 'thumbnail', 'rsid'].includes(f.key)
  )
    return 'privacy'
  if (['comment', 'commentData', 'notes', 'edit', 'annotation'].includes(f.key))
    return 'annotations'
  if (
    ['hiddenSlide', 'hiddenText', 'sheet', 'macro', 'object', 'attachment', 'form', 'bookmark', 'defined'].includes(
      f.key,
    )
  )
    return 'hidden'
  if (['link', 'workbookLink'].includes(f.key)) return 'links'
  return 'layout'
}

export const categoryLabels: Record<FindingCategory, [string, string]> = {
  all: ['全部类别', 'All categories'],
  actionable: ['可一键清理', 'Auto-cleanable'],
  manual: ['需手动处理', 'Manual review'],
  privacy: ['隐私与属性', 'Privacy & metadata'],
  annotations: ['批注与修订', 'Notes & edits'],
  hidden: ['隐藏与嵌入', 'Hidden & embedded'],
  links: ['外部链接', 'External links'],
  layout: ['排版与媒体', 'Layout & media'],
}

export function verdictSummary(
  r: Report,
  t: T,
  isCopy: boolean,
): { tone: 'locked' | 'risk' | 'review' | 'clean'; title: string; next: string } {
  const counts = countByLevel(r)
  if (r.locked === 'signed')
    return {
      tone: 'locked',
      title: t('检测到签名，已锁定为只读检查', 'Signed document — read-only inspection'),
      next: t(
        '重写会破坏电子签名，请保留原件并在签署软件中核对内容。',
        'Rewriting can break signatures. Keep the original and verify in your signing app.',
      ),
    }
  if (r.locked === 'encrypted')
    return {
      tone: 'locked',
      title: t('文件已加密，无法深入检查或清理', 'Encrypted file — cannot scan or clean'),
      next: t(
        '请先在原应用取消密码并另存为未加密副本，再重新体检。',
        'Remove the password in the original app and save an unencrypted copy first.',
      ),
    }
  if (r.locked === 'broken')
    return {
      tone: 'locked',
      title: t('文档内部结构有失效引用，已禁用导出', 'Broken internal references — export disabled'),
      next: t(
        '请用 Office 或 WPS 打开并另存为新文件后重新检查。',
        'Open and re-save in Office or WPS before scanning again.',
      ),
    }
  if (counts.risk > 0)
    return {
      tone: 'risk',
      title: isCopy
        ? t(`副本仍留有 ${counts.risk} 项敏感项`, `${counts.risk} sensitive items remain in copy`)
        : t(`发现 ${counts.risk} 项敏感项，建议处理后再发`, `${counts.risk} sensitive items found — clean before sending`),
      next: isCopy
        ? t(
            '剩余敏感项多需在原应用手动修改（如外链、隐藏表或隐藏文字）。',
            'Remaining sensitive items usually require manual edits (links, hidden sheets or hidden text).',
          )
        : t(
            '在右侧点「对外发送推荐」可一键勾选安全清理项，再预览副本。',
            'Use “External share” on the right to select safe removals, then preview a copy.',
          ),
    }
  if (counts.review > 0)
    return {
      tone: 'review',
      title: t(
        `未发现高风险敏感项，有 ${counts.review} 项建议复核`,
        `No sensitive items — ${counts.review} items worth checking`,
      ),
      next: t(
        '快速核对字体、纸张、外链及占位符，确认无误即可发送。',
        'Skim fonts, page sizes, links and placeholders before sending.',
      ),
    }
  return {
    tone: 'clean',
    title: t('未发现常见交稿风险', 'No common preflight issues detected'),
    next: t(
      '仍建议在目标软件里目视确认版式、打印范围与最终内容。',
      'Still verify layout, print area and visible text in your target app.',
    ),
  }
}

export function findingGuidance(f: Finding, r: Report, t: T): Guidance {
  const auto = canAutoClean(f, r)
  const blockedReason = f.action ? r.blocked[f.action] : undefined
  const manualMode: GuidanceMode = f.level === 'detail' && !auto ? 'info' : 'manual'
  const mode: GuidanceMode = auto ? 'auto' : manualMode

  const metaProp = f.location.split(' · ').at(-1) ?? ''
  switch (f.key) {
    case 'meta':
      if (f.action === 'identity')
        return {
          mode,
          risk: t('会暴露作者、修改者、公司或经理姓名。', 'Reveals author, editor, company or manager.'),
          fix: auto
            ? t('勾选「清除作者、修改者、公司和经理」自动移除。', 'Select “Clear author, editor, company and manager”.')
            : t('在文件属性/检查文档中手动清空。', 'Clear manually in document properties.'),
        }
      if (f.action === 'dates')
        return {
          mode,
          risk: t('暴露创建、修改或打印时间线。', 'Exposes creation, edit or print timestamps.'),
          fix: auto
            ? t('勾选「移除创建、修改与打印日期」自动移除。', 'Select “Remove creation, edit and print dates”.')
            : t('在原应用检查文档信息并移除时间属性。', 'Remove timestamps in the original app.'),
        }
      if (f.action === 'info')
        return {
          mode,
          risk: t('PDF 信息字典可能记录作者、软件和内部标题。', 'PDF Info dictionary can expose author, tool or title.'),
          fix: auto
            ? t('勾选「清空全部 PDF 信息字段」自动清理。', 'Select “Clear all PDF Info entries”.')
            : t('在 PDF 编辑器中清空文档属性。', 'Clear metadata in a PDF editor.'),
        }
      if (metaProp === 'Template')
        return {
          mode: 'manual',
          risk: t('可能暴露公司内部模板名或来源。', 'May reveal an internal template name or origin.'),
          fix: t('工具暂不改写 Template 字段，可在 Office 属性或重存时核对。', 'Not auto-removed; review in Office document inspector.'),
        }
      if (metaProp === 'TotalTime')
        return {
          mode: 'manual',
          risk: t('会透露累计编辑时长，影响外部对工作量的判断。', 'Shows cumulative editing time.'),
          fix: t('工具暂不改写 TotalTime 字段，如敏感请在原应用重置。', 'Not auto-removed; reset in the original app if sensitive.'),
        }
      return {
        mode: 'info',
        risk: t('属于常规文档属性记录。', 'Standard document property metadata.'),
        fix: t('确认不含内部编号或机密描述即可。', 'Confirm it contains no internal codes or secrets.'),
      }
    case 'custom':
      return {
        mode,
        risk: t('自定义字段常含内部项目号、部门或成本中心。', 'Custom fields often hold internal IDs or cost centers.'),
        fix: auto
          ? t('勾选「移除自定义属性」一键删除。', 'Select “Remove custom properties”.')
          : t('在文档属性中手动删除自定义字段。', 'Delete custom fields in document properties.'),
      }
    case 'thumbnail':
      return {
        mode,
        risk: t('内嵌预览图可能拍到修改前的敏感画面或封面文字。', 'Embedded thumbnail may show stale or sensitive content.'),
        fix: auto
          ? t('勾选「移除文档内嵌缩略图」一键删除。', 'Select “Remove embedded preview thumbnail”.')
          : blockedReason === 'sharedThumbnail'
            ? t('该缩略图被其他页面引用，请在原应用确认并替换。', 'Referenced by another part; inspect in the original app.')
            : t('在原应用取消“保存缩略图”后重存。', 'Disable thumbnail saving in the original app and re-save.'),
      }
    case 'xmp':
      return {
        mode,
        risk: t('PDF 隐藏的 XMP 数据常残留作者、路径和编辑工具历史。', 'Hidden XMP XML may leak author, paths or tool history.'),
        fix: auto
          ? t('勾选「移除文档 XMP 元数据」自动删除。', 'Select “Remove document XMP metadata”.')
          : t('使用 PDF 编辑器清除隐藏元数据。', 'Strip hidden metadata in a PDF editor.'),
      }
    case 'rsid':
      return {
        mode: 'manual',
        risk: t('Word 修订会话 ID 可用于推断文档经过几次编辑或来源比对。', 'Word session IDs can hint at edit sessions or file lineage.'),
        fix: t('无法在此安全清除，可复制纯内容到新建空白文档并重新排版。', 'Not auto-removed; paste clean content into a new blank doc if required.'),
      }
    case 'comments':
    case 'comment':
    case 'commentData':
      return {
        mode,
        risk: t('内部讨论意见和批注人姓名会随文件一起外发。', 'Internal review notes and commenter names travel with the file.'),
        fix: auto
          ? t('勾选「删除批注与关联标记」一键清理。', 'Select “Remove comments and associated markers”.')
          : t('含复杂/话题批注，请在原应用执行「删除所有批注」。', 'Complex/threaded comments — delete all comments in the original app.'),
      }
    case 'notes':
      return {
        mode,
        risk: t('演讲者备注常包含底价、话术或内部提示，对方打开即可看到。', 'Speaker notes often contain internal cues or pricing.'),
        fix: auto
          ? t('勾选「删除演讲者备注页」一键清理。', 'Select “Delete speaker notes pages”.')
          : t('请在 PowerPoint/WPS 中逐页清空备注。', 'Clear notes manually in PowerPoint or WPS.'),
      }
    case 'hiddenSlide':
      return {
        mode,
        risk: t('隐藏幻灯片虽不放映，但收件人随时可取消隐藏查看。', 'Hidden slides stay readable to anyone opening the deck.'),
        fix: auto
          ? t('勾选「删除隐藏幻灯片」一键移除（含专属备注）。', 'Select “Delete hidden slides” to remove them and private parts.')
          : t('含自定义放映、分节或跨页引用，请在 PowerPoint 中手动删页。', 'Custom shows, sections or references exist — delete in PowerPoint.'),
      }
    case 'hiddenText':
      return {
        mode: 'manual',
        risk: t('设为“隐藏”的文字仍留在正文中，检索或全选即可看到。', 'Hidden-formatted text stays searchable and selectable.'),
        fix: t('在 Word 打开「显示编辑标记」定位并删除隐藏文字。', 'Enable formatting marks in Word to locate and delete hidden runs.'),
      }
    case 'edit':
      return {
        mode,
        risk: t('保留的修订记录会暴露增删改原文与修改人。', 'Tracked changes expose deleted wording and editors.'),
        fix: auto
          ? t('勾选「接受简单修订」保留插入并丢弃删除（请先核对排版）。', 'Select “Accept simple changes” (review layout afterwards).')
          : t('含批注、移动或复杂修订，请在 Word 中「接受所有修订并停止修订」。', 'Accept all changes in Word and turn Track Changes off.'),
      }
    case 'sheet':
      if (f.value === 'visible')
        return {
          mode: 'info',
          risk: t('正常可见的工作表。', 'Normally visible sheet.'),
          fix: t('发送前确认数据范围为对外版本。', 'Confirm visible data is intended for external sharing.'),
        }
      return {
        mode: 'manual',
        risk: t('隐藏表或深度隐藏表的数据仍在文件里，且可能关联公式。', 'Hidden/veryHidden sheet data remains inside the workbook.'),
        fix:
          f.value === 'veryHidden'
            ? t('在副本用桌面版 Excel VBA 编辑器改 Visible 后检查并手动删除。', 'Unhide via desktop Excel VBA editor in a copy, inspect, then delete.')
            : t('在 Excel/WPS 右键标签「取消隐藏」，确认无公式引用后再删。', 'Right-click a sheet tab → Unhide, check formulas, then delete if safe.'),
      }
    case 'link':
      return {
        mode: f.level === 'detail' ? 'info' : 'manual',
        risk:
          f.level === 'risk'
            ? t('指向本机路径、内网地址或明文 HTTP，会暴露目录结构或失效。', 'Local/private path or HTTP URL exposes folder layout or breaks externally.')
            : f.level === 'review'
              ? t('特殊协议或相对链接，外发前建议核对目标。', 'Non-standard or relative link target.')
              : t('公开链接，确认可访问且未带内部参数即可。', 'Public link — confirm it is intended and clean.'),
        fix: t('工具不自动改链接，请在原应用中修改或取消超链接。', 'Edit or remove hyperlinks manually in the original app.'),
      }
    case 'workbookLink':
      return {
        mode: 'manual',
        risk: t('跨工作簿链接可能暴露外部文件名、路径及缓存数据。', 'External workbook links may leak filenames, paths or cached values.'),
        fix: t('在 Excel「数据 → 编辑链接」断开链接或粘贴为数值。', 'Break links or paste values via Excel Data → Edit Links.'),
      }
    case 'macro':
      return {
        mode: 'manual',
        risk: t('VBA 宏含可执行代码，易被收件方安全软件拦截或泄露脚本逻辑。', 'VBA macros can trigger security blocks or expose code.'),
        fix: t('若不需要宏，请在原应用另存为无宏格式并复核功能。', 'If unneeded, save as a macro-free format in the original app.'),
      }
    case 'object':
      return {
        mode: 'manual',
        risk: t('内嵌文件（如打包的 Excel/PDF）可能含未检查的隐私内容。', 'Embedded files may contain unscanned sensitive data.'),
        fix: t('在原应用双击核查内容，必要时改为截图或独立附件。', 'Inspect embedded files in the original app or replace with static images.'),
      }
    case 'attachment':
      return {
        mode: 'manual',
        risk: t('PDF 附件独立于正文页面，极易被忽略后一并发送。', 'PDF attachments travel invisibly alongside visible pages.'),
        fix: t('在 PDF 编辑器的附件面板中检查并移除不需要的附件。', 'Review and remove unneeded files in your PDF editor’s attachments panel.'),
      }
    case 'annotation':
      return {
        mode: auto ? 'auto' : f.level === 'detail' ? 'info' : 'manual',
        risk: auto
          ? t('便签注释含内部评语，会随 PDF 打开直接显示。', 'Sticky notes expose internal comments.')
          : t('批注、高亮或表单控件可能含审阅痕迹。', 'Highlights, markup or widgets may contain review marks.'),
        fix: auto
          ? t('勾选「删除 PDF 便签和弹窗」自动移除。', 'Select “Delete sticky notes and popups”.')
          : blockedReason === 'replies'
            ? t('含回复关系，请在 PDF 编辑器中删除全部注释。', 'Contains reply threads — delete in a PDF editor.')
            : t('如需彻底清除请在 PDF 编辑器中扁平化或删除注释。', 'Delete or flatten annotations in a PDF editor if unwanted.'),
      }
    case 'form':
      return {
        mode: 'manual',
        risk: t('可填表单字段可能保留测试填写值或未锁定的编辑权限。', 'Interactive form fields may retain draft entries or remain editable.'),
        fix: t('确认字段值正确；如需定稿，请在 PDF 编辑器中扁平化表单。', 'Check field values or flatten the form in a PDF editor.'),
      }
    case 'media':
      return {
        mode: auto ? 'auto' : 'info',
        risk:
          f.level === 'review'
            ? t('图片体积超过 200 KB，会拖慢打开与传输。', 'Image exceeds 200 KB and inflates file size.')
            : t('常规内嵌图片资源。', 'Embedded media asset.'),
        fix: auto
          ? t('勾选「压缩 JPEG / PNG」并选分辨率，仅替换变小的图片。', 'Select “Compress JPEG / PNG” (only smaller re-encodes replace originals).')
          : t('如需缩小此类格式（如 GIF/SVG/WebP/EMF），请在原应用替换。', 'Unsupported for auto-shrink — optimize in the original app if needed.'),
      }
    case 'paper':
      return {
        mode: f.level === 'review' ? 'manual' : 'info',
        risk:
          f.level === 'review'
            ? t('混合纸张或非标尺寸容易导致打印截断、分页错位。', 'Mixed or non-standard page sizes can clip prints or break layout.')
            : t('页面尺寸统一。', 'Consistent page size.'),
        fix:
          f.level === 'review'
            ? t('在原应用统一纸张大小/方向，或打印预览确认无裁切。', 'Standardize page size/orientation or check print preview.')
            : t('无需调整。', 'No action needed.'),
      }
    case 'font':
      return {
        mode: f.level === 'review' ? 'manual' : 'info',
        risk:
          f.level === 'review'
            ? t('非常见系统字体在他人电脑上可能被替换，导致换行与页码偏移。', 'Uncommon fonts may substitute on other computers and shift layout.')
            : t('常见跨平台字体，兼容性较好。', 'Common system font.'),
        fix:
          f.level === 'review'
            ? t('发送给外部固定版式可优先导出 PDF 或嵌入字体。', 'Embed fonts or export a final PDF when layout matters.')
            : t('无需调整。', 'No action needed.'),
      }
    case 'todo':
      return {
        mode: 'manual',
        risk: t('正文疑似留有 TODO / TBD / [待填] 等未完成草稿标记。', 'Draft placeholder marker left in body text.'),
        fix: t('在原应用搜索并替换为正式内容。', 'Search and replace with final text in the original app.'),
      }
    case 'spaces':
      return {
        mode: 'manual',
        risk: t('连续空格可能是误敲或对齐残影，影响排版美观。', 'Repeated spaces can look messy or shift alignment.'),
        fix: t('在原应用搜索双空格检查替换（代码或表格对齐除外）。', 'Review double spaces in the original app (ignore intentional spacing).'),
      }
    case 'punct':
      return {
        mode: 'manual',
        risk: t('疑似中英文标点混用，影响正式稿件观感。', 'Mixed CJK/Latin punctuation may reduce polish.'),
        fix: t('在原应用核对并统一标点风格。', 'Standardize punctuation style in the original app.'),
      }
    case 'defined':
      return {
        mode: 'manual',
        risk: t('Excel 定义名称有时残留旧表名、路径或错误引用。', 'Defined names can retain old sheet names, paths or broken refs.'),
        fix: t('在 Excel「公式 → 名称管理器」清理无用或报错名称。', 'Review in Excel Formulas → Name Manager.'),
      }
    case 'header':
    case 'bookmark':
    case 'pages':
    case 'slides':
    case 'ratio':
      return {
        mode: 'info',
        risk:
          f.level === 'review'
            ? t('存在异常或缺失，建议目视核对。', 'Unusual value — worth double-checking.')
            : t('供快速核对的文档结构信息。', 'Structural reference info.'),
        fix:
          f.key === 'header'
            ? t('确认页眉页脚不含草稿字样、旧日期或内部水印。', 'Verify headers/footers have no draft labels or old dates.')
            : t('如无异常无需处理。', 'No action needed unless unexpected.'),
      }
    case 'signed':
    case 'broken':
    case 'encrypted':
      return {
        mode: 'manual',
        risk: t('该状态已触发安全锁定，工具禁止导出修改副本。', 'Safety lock active — copy export is disabled.'),
        fix:
          f.key === 'signed'
            ? t('切勿重写已签名文件，请核对原件。', 'Never rewrite signed files; review the original.')
            : f.key === 'encrypted'
              ? t('解密后重新上传体检。', 'Decrypt first, then scan again.')
              : t('用原应用打开修复并另存后重试。', 'Open, repair and re-save in the original app.'),
      }
    default:
      return {
        mode: auto ? 'auto' : f.level === 'detail' ? 'info' : 'manual',
        risk: t('建议结合具体位置与内容核对是否影响外发。', 'Review the location and excerpt before sending.'),
        fix: auto
          ? t('可在右侧勾选对应清理项。', 'Select the matching option on the right.')
          : t('请在原应用中按需处理。', 'Handle in the original application if needed.'),
      }
  }
}
