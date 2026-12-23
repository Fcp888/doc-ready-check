# Doc Ready Check · 交稿前文档体检

[![CI](https://github.com/Fcp888/doc-ready-check/actions/workflows/deploy-pages.yml/badge.svg?branch=main)](https://github.com/Fcp888/doc-ready-check/actions/workflows/deploy-pages.yml)
[![Live Demo](https://img.shields.io/badge/Live-Demo-087d72)](https://fcp888.github.io/doc-ready-check/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Word · PowerPoint · Excel · PDF** &nbsp; | &nbsp; 中文 / EN

在浏览器里找出提交前容易遗漏的批注、私密备注、本机路径、作者信息和大图。先看具体位置，再选择清理项目。生成副本后，重新检查结果，确认剩余风险再下载。

[在线体验 / Live Demo](https://fcp888.github.io/doc-ready-check/) · [English](#english) · [开发与部署 / Development](#development) · [文件结构 / Repository](#repository)

| 上传与示例入口 · Home | 体检结果与清理面板 · Inspection |
| --- | --- |
| ![Doc Ready Check home screen](docs/home.png) | ![Doc Ready Check inspection studio](docs/studio.png) |

## 用一分钟试试

1. 运行下方开发命令，打开终端给出的本地地址。点击「项目提案」生成带演讲者备注、隐藏页、本地文件链接和大图的 PPTX。也可以拖放自己的文件。
2. 按「敏感」「需复核」「信息」筛选，搜索路径或原文。展开清理项，核对涉及的属性和部件。
3. 勾选删除备注、隐藏页与压缩图片，选择最长边和 JPEG 质量，点「预览清理副本」。核对实际改动、前后体积和副本复检列表。未缩小的图片保留原样。
4. 另存 `*.clean.pptx`。注意示例中的本地链接仍在，需用原应用修改。清理面板支持 **对外发送推荐** / **清空勾选** 一键预设（默认不含可能影响排版的修订接受与图片压缩）。原件和副本都可下载 JSON / 单文件 HTML 报告（含可打印 **交稿前签收清单**），或点击 **复制 Markdown 检查摘要**（含敏感/需复核/信息计数、发现项与前后体积）。**媒体大小分布**柱状图会按体积排序列出前 5 大内嵌图片，预览副本时并排对比原件与副本大小。报告与剪贴板内容可能含姓名、路径、正文片段，分享前请检查。

## 交稿清单

| 格式 | 检查内容 | 可选清理 |
| --- | --- | --- |
| Office 通用 | 核心、扩展与自定义属性（含 `Template` / `TotalTime` 提示）、内嵌缩略图（`docProps/thumbnail.*`）、外部关系、宏、嵌入对象、媒体大小与 JPEG / PNG 尺寸 | 作者、最后修改者、公司、经理、文档时间、自定义属性、缩略图、大图 |
| Word | 批注与作者、插入删除、修订会话指纹（`w:rsids`）、隐藏字、页眉页脚、书签、分节纸张和方向、字体、连续空格、混用标点、占位符 | 批注及标记，满足限制的简单修订 |
| PowerPoint | 页数、隐藏页、按实际页序关联的备注、批注、主题与页面字体、全局画幅 | 备注页、传统批注、无复杂引用的隐藏页 |
| Excel | hidden 与 veryHidden 工作表（含原应用排查指引）、批注、定义名称、外部工作簿 | 传统批注及仅含批注的关联 VML 图形（隐藏表需在 Excel/WPS 确认公式引用后手动处理） |
| PDF | Info、文档级 XMP、页数、混合尺寸、注释、附件、表单、签名和加密线索 | 全部 Info、文档级 XMP、无回复的 Text 便签及弹窗 |

### 隐私与边界

- 生产页面启动时加载同源静态资源。文件读取、检查、重建和示例生成均在本机内存完成。无上传接口、统计脚本、外部字体或文档缓存。不会访问文档里的链接。静态站点仍会收到页面和资源请求。机密资料建议自行构建并在可信设备上运行。
- 发现签名或签名字段会阻止重写。签名检测可能遗漏特殊实现，已签文件请勿重新导出。加密文件需先解密。旧版 DOC、PPT、XLS 请在 Office 或 WPS 另存为现代格式。暂不接收 DOCM、PPTM、XLSM。
- 仅接受无批注、无移动等复杂结构的 Word 段落级简单文本插入与删除。接受插入，丢弃删除。不会关闭后续修订记录。分节、自定义放映、跨页引用可能阻止删页。删除页面会连带删除其专属备注、批注或媒体，并清理相关统计属性。
- 图片仅处理超过 200 KiB 的普通 JPEG 和静态 PNG。保持格式与路径，保留 PNG 透明通道。缩放、JPEG 重编码可能损失细节、色彩或元数据。仅在图片变小时替换，整个压缩包可能变大。超过 4000 万像素或单边 16384 像素、动画 PNG、SVG、WebP、EMF 等跳过。
- 输出会重新解析，并检查内部关系、显式引用和内容类型。此检查不能保证 Office、WPS、LibreOffice 或所有 PDF 阅读器显示一致。仍需手动查看字体、链接、打印范围、裁剪、批注与实际放映效果。
- 文件上限 100 MiB。Office 最多 12,000 个文件，标称解包后 300 MiB，XML 等合计 64 MiB。复杂文档可能占用大量内存或阻塞页面。请只打开可信文件。

## English

A local preflight desk for documents you are about to send. Open a file or generate a demo in memory. Filter and search the findings, inspect the **Media size breakdown** SVG bar chart (top 5 unpacked media items with before-vs-after bars during copy preview), expand the proposed actions, then preview a rebuilt copy. The preview lists actual edits, measured sizes and findings from a second scan. Download the copy separately, save an original or updated report as JSON or standalone HTML, or use **Copy Markdown Summary** (escaped tables + counts + privacy warning).

**Try the proposal demo.** Remove notes and the hidden slide. Select 1440 px and 75% JPEG quality. Check the media size and look for the surviving local workbook link. Fix that link in PowerPoint before sending.

| Format | Pre-submission checklist | Optional edits |
| --- | --- | --- |
| All Office | Core, extended and custom properties (incl. `Template` / `TotalTime` clues), embedded thumbnails (`docProps/thumbnail.*`), external relationships, macro indicators, embeddings and largest-first media | Clear identity, dates, custom properties or thumbnails. Re-encode eligible images |
| DOCX | Comments and authors, revisions, session IDs (`w:rsids`), hidden runs, headers, footers, bookmarks, section paper and orientation, fonts, repeated spaces, punctuation, placeholders | Delete comments and markers. Accept plain text edits when safe |
| PPTX | Slide count, hidden slides, speaker notes in presentation order, comments, fonts, global aspect ratio | Delete notes pages, traditional comments or eligible hidden slides |
| XLSX | Hidden and veryHidden sheets (with manual Excel/WPS/VBA inspection guidance), notes, defined names and workbook links | Delete classic comments and related note-only VML (hidden sheets remain untouched) |
| PDF | Info, document XMP, page sizes, annotations, forms, attachments, encryption and signature indicators | Clear Info, remove catalog XMP or delete Text notes with popups |

### Privacy and verification

Production loads static assets from the same origin up front. No uploads, telemetry, remote fonts or document storage. Files and demos are processed in browser memory. The production policy blocks network connections. The host still sees static asset requests. For confidential work, build locally on a trusted device. Reports include filenames, paths and excerpts. Treat them as sensitive.

- **Preserve the original.** Detected signatures and signature fields disable copy export. Detection is heuristic. Never resave signed files here. Decrypt protected files first. Use Save As for legacy DOC/PPT/XLS. Macro-enabled extensions are outside the supported input list.
- **Review scope.** The app parses conventional OOXML parts, checks internal targets, explicit references and content types, and rescans the rebuilt binary. No blanket compatibility guarantee across Office, WPS, LibreOffice or PDF readers. Open the result in the target application before distribution.
- **Conservative edits.** Word accepts only simple text runs inside paragraph-level insertions and deletions without comments, moves or complex markup. It keeps insertions and drops deletions. Track Changes settings stay intact. Slide sections, custom shows, inbound references, threaded comments or mixed drawing controls can block destructive edits. Slide removal includes private dependent parts and stale presentation statistics.
- **Compression can be lossy.** JPEG and static PNG over 200 KiB keep their paths and formats. The canvas preserves PNG alpha. Resizing and JPEG encoding can change pixels, color profiles or metadata. Only smaller image encodings replace the originals. The total archive may grow. APNG, SVG, WebP, EMF, images over 40 MP or over 16,384 px on one side are skipped. PDF images are untouched.
- **Manual checks remain.** Font warnings use a shortlist. PowerPoint uses one global page size. PDF sizes use rotated MediaBox dimensions. Text and link checks are heuristic. Review links, macros, embedded files, hidden sheets, Word `w:rsids` session fingerprints, form values, indirect metadata and visible content yourself. This tool does not provide forensic redaction, malware detection, OCR or layout rendering.
- **Resource bounds.** 100 MiB input, 12,000 Office files, 300 MiB declared expanded size and 64 MiB XML-related parts. Large documents can block the UI or exhaust memory. Use trusted files.

## Development

Node.js 24 + npm. Use a local HTTP server for module loading. The production build uses relative URLs.

```sh
npm ci
npm run dev
npx tsc --noEmit
npm test
npm run build
npm run preview
```

Vite + TypeScript + React, JSZip, pdf-lib and Lucide. Vitest uses jsdom and a native canvas for codec tests. The native canvas dependency stays out of the browser bundle.

**GitHub Pages** — 在仓库 Settings → Pages 中选择 GitHub Actions 作为来源。推送到 `main` 后，工作流测试、构建并发布 `dist/`。PR 仅做检查。

Choose GitHub Actions as the Pages source in repository settings. Pushes to `main` run tests and deploy `dist/`. Pull requests only run checks.

## Repository

```text
doc-ready-check/
├── .github/workflows/deploy-pages.yml
├── .gitignore
├── LICENSE
├── README.md
├── index.html
├── package-lock.json
├── package.json
├── public/mark.svg
├── src/
│   ├── App.tsx
│   ├── components/
│   │   ├── CleanPanel.tsx
│   │   ├── FileIcon.tsx
│   │   ├── FindingsList.tsx
│   │   ├── Landing.tsx
│   │   ├── MediaChart.tsx
│   │   ├── ReportToolbar.tsx
│   │   ├── Review.tsx
│   │   └── SummaryBar.tsx
│   ├── i18n.ts
│   ├── lib/
│   │   ├── cleaners/
│   │   │   ├── images.ts
│   │   │   ├── office.ts
│   │   │   └── pdf.ts
│   │   ├── demo.ts
│   │   ├── download.ts
│   │   ├── guidance.ts
│   │   ├── index.ts
│   │   ├── inspectors/
│   │   │   ├── media.ts
│   │   │   ├── office.ts
│   │   │   └── pdf.ts
│   │   ├── model.ts
│   │   ├── package.ts
│   │   └── report.ts
│   ├── main.tsx
│   └── styles/
│       ├── base.css
│       ├── landing.css
│       ├── layout.css
│       ├── responsive.css
│       ├── sidebar.css
│       └── workspace.css
├── tests/
│   ├── canvas.test.ts
│   ├── engine.test.ts
│   ├── guards.test.ts
│   ├── interface.test.ts
│   └── report.test.ts
├── tsconfig.json
└── vite.config.ts
```

[MIT](LICENSE) · Fcp888
