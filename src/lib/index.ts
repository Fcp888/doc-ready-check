import type { Session, Format } from './model'
import { inspectPDF } from './inspectors/pdf'
import { inspectOffice } from './inspectors/office'
import { cleanPDF } from './cleaners/pdf'
import { cleanOffice } from './cleaners/office'
export async function inspect(
  input: Uint8Array,
  name: string,
): Promise<Session> {
  const ext = name.split('.').pop()?.toLowerCase() as Format
  if (['doc', 'xls', 'ppt'].includes(ext)) throw Error('legacy')
  if (['docm', 'pptm', 'xlsm'].includes(ext)) throw Error('macroUnsupported')
  if (!['docx', 'xlsx', 'pptx', 'pdf'].includes(ext)) throw Error('unsupported')
  if (input.length > 100 * 1024 * 1024) throw Error('limit')
  if (ext === 'pdf') {
    const report = await inspectPDF(input, name)
    return { report, clean: (opts) => cleanPDF(input, report, opts) }
  }
  if (input[0] === 208 && input[1] === 207) throw Error('encrypted')

  const report = await inspectOffice(input, name, ext)
  return { report, clean: (opts) => cleanOffice(input, report, opts) }
}
