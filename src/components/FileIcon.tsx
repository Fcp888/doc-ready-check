import type { Format } from '../lib/model'

const icons: Record<Format, string> = {
  docx: 'W',
  pptx: 'P',
  xlsx: 'X',
  pdf: 'PDF',
}

export function FileIcon({ type }: { type: Format }) {
  return (
    <span className={'paper ' + type} aria-hidden="true">
      <i />
      <b>{icons[type]}</b>
      <em />
    </span>
  )
}
