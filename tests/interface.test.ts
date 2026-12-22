import { test, expect, vi } from 'vitest'
import { demo } from '../src/lib/demo'
import { standalone } from '../src/lib/report'
import { inspect } from '../src/lib'

test('Chinese default, language switch, file review, preview and return to original', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  document.body.innerHTML = '<div id="root"></div>'
  await import('../src/main')
  const button = (selector: string) =>
    document.querySelector<HTMLButtonElement>(selector)!
  await vi.waitFor(() => expect(button('h1').textContent).toContain('交稿前'))
  button('.lang button:last-child').click()
  await vi.waitFor(() => expect(document.documentElement.lang).toBe('en'))
  const data = await demo('docx', new Uint8Array([0, 1]))
  const input = document.querySelector('input[type=file]')!
  Object.defineProperty(input, 'files', {
    value: [
      {
        name: 'test.docx',
        size: data.length,
        arrayBuffer: async () => data.buffer,
      },
    ],
  })
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await vi.waitFor(() =>
    expect(button('.filebar h2').textContent).toBe('test.docx'),
  )
  expect(document.querySelectorAll('.option input:checked')).toHaveLength(1)
  button('.settings .primary').click()
  await vi.waitFor(() =>
    expect(button('.filebar h2').textContent).toBe('test.clean.docx'),
  )
  expect(button('.log').textContent).toContain('lastModifiedBy')
  button('.settings .text').click()
  await vi.waitFor(() =>
    expect(button('.filebar h2').textContent).toBe('test.docx'),
  )
  button('.filebar button').click()
  await vi.waitFor(() =>
    expect(document.querySelectorAll('.sample')).toHaveLength(3),
  )
})

test('report is self-contained and escapes markup in paths, names and values', async () => {
  const { report } = await inspect(
    await demo('docx', new Uint8Array([0])),
    '<script>.docx',
  )
  report.findings.push({
    key: 'meta',
    level: 'risk',
    value: '<img src=x>',
    location: '<iframe>',
  })
  const html = standalone(report, (zh) => zh)
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  expect(parsed.querySelector('script,img,iframe,link')).toBeNull()
  expect(parsed.querySelectorAll('tbody input')).toHaveLength(
    report.findings.length,
  )
})
