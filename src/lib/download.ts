export function download(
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
