import { test, expect, vi } from 'vitest'
import { demo } from '../src/lib/demo'
import { standalone } from '../src/lib/report'
import { inspect } from '../src/lib'
import { formatSizeChange } from '../src/lib/model'

test.each([
  [10000, 10000, '0%'],
  [10000, 9996, '0%'],
  [10000, 10004, '0%'],
  [10000, 9995, '-0.1%'],
  [10000, 10005, '+0.1%'],
  [800, 700, '-12.5%'],
  [800, 880, '+10.0%'],
  [0, 0, '0%'],
  [0, 1, '—'],
])(
  'formats a size change from %i to %i bytes as %s',
  (before, after, label) => {
    expect(formatSizeChange(before, after)).toBe(label)
  },
)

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
  expect(document.querySelectorAll('.media-bar rect')).toHaveLength(1)
  expect(button('.media-item').textContent).toContain('100.0%')
  const writeText = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('denied'))
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  button('.copy-summary').click()
  await vi.waitFor(() =>
    expect(button('.copy-summary').textContent).toContain('Markdown copied'),
  )
  expect(writeText.mock.calls[0][0]).toContain('Finance Team')
  button('.settings .primary').click()
  await vi.waitFor(() =>
    expect(button('.filebar h2').textContent).toBe('test.clean.docx'),
  )
  expect(button('.log').textContent).toContain('lastModifiedBy')
  expect(document.querySelectorAll('.media-bar rect')).toHaveLength(2)
  button('.copy-summary').click()
  await vi.waitFor(() =>
    expect(document.querySelector('.reports textarea')).toBeTruthy(),
  )
  const manual =
    document.querySelector<HTMLTextAreaElement>('.reports textarea')!
  expect(manual.value).toEqual(writeText.mock.calls[1][0])
  expect(manual.value).toContain('test.clean.docx')
  expect(manual.value).not.toContain('Finance Team')
  expect(manual.selectionEnd - manual.selectionStart).toBe(manual.value.length)
  vi.unstubAllGlobals()
  button('.settings .text').click()
  await vi.waitFor(() =>
    expect(button('.filebar h2').textContent).toBe('test.docx'),
  )
  expect(document.querySelector('.reports textarea')).toBeNull()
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
  expect(parsed.querySelector('.checklist')).toBeTruthy()
  expect(parsed.querySelectorAll('.checklist input')).toHaveLength(4)
})

test('preset buttons select privacy removals and clear all checkboxes', async () => {
  vi.resetModules()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  document.body.innerHTML = '<div id="root"></div>'
  const { demo: makeDemo } = await import('../src/lib/demo')
  const data = await makeDemo('pptx', new Uint8Array([0, 1]))
  await import('../src/main')
  const wait = vi.waitFor
  await wait(() => expect(document.querySelector('.brand')).toBeTruthy())
  const fileInput = document.querySelector('input[type=file]')!
  Object.defineProperty(fileInput, 'files', {
    value: [{ name: 'deck.pptx', size: data.length, arrayBuffer: async () => data.buffer }],
  })
  fileInput.dispatchEvent(new Event('change', { bubbles: true }))
  await wait(() => expect(document.querySelector('.presets')).toBeTruthy())
  document.querySelector<HTMLButtonElement>('.preset-external')!.click()
  await wait(() =>
    expect(document.querySelectorAll('.option input:checked').length).toBeGreaterThanOrEqual(5),
  )
  document.querySelectorAll<HTMLButtonElement>('.presets button')[1].click()
  await wait(() => expect(document.querySelectorAll('.option input:checked')).toHaveLength(0))
})

test('KPI filtering, category chips, empty-filter reset, quick-toggle sync, and macro error hint', async () => {
  vi.resetModules()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  document.body.innerHTML = '<div id="root"></div>'
  const { demo: makeDemo } = await import('../src/lib/demo')
  const data = await makeDemo('pptx', new Uint8Array([0, 1]))
  await import('../src/main')
  const wait = vi.waitFor
  await wait(() => expect(document.querySelector('.brand')).toBeTruthy())

  const fileInput = document.querySelector('input[type=file]')!
  Object.defineProperty(fileInput, 'files', {
    configurable: true,
    value: [{ name: 'macro.xlsm', size: 16, arrayBuffer: async () => new Uint8Array(16).buffer }],
  })
  fileInput.dispatchEvent(new Event('change', { bubbles: true }))
  await wait(() =>
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('.xlsm'),
  )
  document.querySelector<HTMLButtonElement>('.warning-close')!.click()

  Object.defineProperty(fileInput, 'files', {
    configurable: true,
    value: [{ name: 'triage.pptx', size: data.length, arrayBuffer: async () => data.buffer }],
  })
  fileInput.dispatchEvent(new Event('change', { bubbles: true }))
  await wait(() => expect(document.querySelector('.summary-strip')).toBeTruthy())

  const riskCard = document.querySelector<HTMLButtonElement>('.kpi-card.risk')!
  riskCard.click()
  await wait(() => expect(riskCard.getAttribute('aria-pressed')).toBe('true'))
  expect(document.querySelectorAll('.finding .guidance').length).toBeGreaterThan(0)

  const initialChecked = document.querySelectorAll('.option input:checked').length
  const unselectedQuick = [...document.querySelectorAll<HTMLButtonElement>('.quick-toggle')].find(
    (b) => !b.classList.contains('active'),
  )!
  unselectedQuick.click()
  await wait(() =>
    expect(document.querySelectorAll('.option input:checked').length).toBeGreaterThan(initialChecked),
  )

  const searchInput = document.querySelector<HTMLInputElement>('.search input')!
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  nativeSetter.call(searchInput, 'no-such-token-xyz')
  searchInput.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(() => expect(document.querySelector('.reset-btn')).toBeTruthy())
  document.querySelector<HTMLButtonElement>('.reset-btn')!.click()
  await wait(() => expect(searchInput.value).toBe(''))
  expect(riskCard.getAttribute('aria-pressed')).toBe('false')
})
