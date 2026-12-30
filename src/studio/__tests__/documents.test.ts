import { describe, expect, it } from 'vitest'
import { companySeed } from '@/data/seed/company'
import { defaultStructure, newModel } from '../model/defaults'
import { generate } from '../model/generate'
import { toPdf, toSvg } from '../sheets/display'
import { parseDxf, viewToDxf } from '../sheets/dxf'
import { buildSheets, type SheetInput } from '../sheets/layout'
import { zip } from '../sheets/zip'
import { seedSettings } from '../store/seed'
import type { WatermarkMode } from '../types'

const company = companySeed
const model = newModel(defaultStructure())
const gen = generate(model)
const input = (watermark: WatermarkMode): SheetInput => ({
  model,
  gen,
  project: { number: 'QF/DR/26-27/0001', title: 'Test shed', customerNotes: 'Roller shutter on the front gable.' },
  clientName: 'Test Client Pvt. Ltd.',
  company,
  settings: seedSettings(company),
  revision: { label: 'A', date: '29 Dec 2026', approved: watermark !== 'preview', status: 'Approved' },
  revisions: [{ label: 'A', date: '29 Dec 2026', description: 'First issue', status: 'Approved' }],
  preparedBy: 'Vikram Solanki',
  reviewedBy: 'Sameer Khan',
  watermark,
  materials: new Map(),
  issuedOn: '29 Dec 2026',
})

// Web APIs only (no node: modules), so the file type-checks with the app tsconfig.
const latin1 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return s
}
const inflate = async (b: Uint8Array) => new Uint8Array(await new Response(new Blob([b.slice()]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())

async function pdfInfo(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const latin = latin1(bytes)
  const startxref = Number(latin.match(/startxref\s+(\d+)/)![1])
  const xref = latin.slice(startxref, startxref + 20)
  const table = latin.slice(startxref).split('\n').slice(2).filter((l) => / n $/.test(l)).map((l) => Number(l.slice(0, 10)))
  const objectsOk = table.every((off, i) => latin.startsWith(`${i + 1} 0 obj`, off))
  const pages = [...latin.matchAll(/\/Type \/Page \/Parent/g)].length
  const boxes = [...latin.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Number(m[1]), Number(m[2])])
  let text = ''
  const re = /stream\n/g
  let m: RegExpExecArray | null
  while ((m = re.exec(latin))) {
    const start = m.index + m[0].length
    const end = latin.indexOf('\nendstream', start)
    const chunk = bytes.slice(start, end)
    try {
      text += latin1(await inflate(chunk))
    } catch {
      text += latin1(chunk)
    }
  }
  return { header: latin.slice(0, 8), xref, objectsOk, pages, boxes, text }
}

describe('drawing sheets', () => {
  it('build one vector sheet per sheet definition with a title block from the company profile', () => {
    const sheets = buildSheets(input('clean'))
    expect(sheets).toHaveLength(model.sheets.length)
    const svg = toSvg(sheets[0]!)
    expect(svg).toContain(company.name.toUpperCase())
    expect(svg).toContain('QF/DR/26-27/0001')
    expect(svg).toContain('Test Client Pvt. Ltd.')
    expect(svg).toContain('INTERNALLY APPROVED')
    expect(svg).not.toContain('CONCEPT PREVIEW')
  })
  it('bakes the watermark into the drawing content for previews', () => {
    const svg = toSvg(buildSheets(input('preview'))[1]!)
    expect(svg).toContain('CONCEPT PREVIEW')
    expect(svg).toContain('NOT FOR CONSTRUCTION')
    expect(svg).toContain('CONCEPTUAL — NOT FOR CONSTRUCTION')
  })
  it('writes a structurally valid multi-page PDF with A3 pages and the watermark in the page content', async () => {
    const pdf = await pdfInfo(await toPdf(buildSheets(input('preview')), { title: 'Test', author: 'QF' }))
    expect(pdf.header).toBe('%PDF-1.4')
    expect(pdf.xref.startsWith('xref')).toBe(true)
    expect(pdf.objectsOk).toBe(true)
    expect(pdf.pages).toBe(model.sheets.length)
    expect(pdf.boxes[0]![0]).toBeCloseTo((420 * 72) / 25.4, 2)
    expect(pdf.boxes[0]![1]).toBeCloseTo((297 * 72) / 25.4, 2)
    expect(pdf.text).toContain('(CONCEPT PREVIEW)')
    const clean = await pdfInfo(await toPdf(buildSheets(input('clean')), { title: 'Test', author: 'QF' }))
    expect(clean.text).not.toContain('(CONCEPT PREVIEW)')
  })
  it('supports A2 and A4 portrait sheets', async () => {
    const m = { ...model, sheets: [{ ...model.sheets[1]!, size: 'A2' as const }, { ...model.sheets[2]!, size: 'A4' as const, orientation: 'portrait' as const }] }
    const pdf = await pdfInfo(await toPdf(buildSheets({ ...input('clean'), model: m }), { title: 'T', author: 'QF' }))
    expect(pdf.boxes.map(([w, h]) => [Math.round((w! * 25.4) / 72), Math.round((h! * 25.4) / 72)])).toEqual([[594, 420], [210, 297]])
  })
})

describe('interchange', () => {
  it('exports DXF R12 that reads back', () => {
    const dxf = viewToDxf(model, gen, 'front')
    expect(dxf).toContain('AC1009')
    expect(dxf).toContain('S-PRIMARY')
    const back = parseDxf(dxf)
    expect(back.lines.length).toBeGreaterThan(50)
    expect(back.texts.some((t) => t.text === '15000')).toBe(true)
    expect(back.unitsToMm).toBe(1)
  })
  it('rejects binary or broken DXF with a message', () => {
    expect(() => parseDxf('AutoCAD Binary DXF\r\n\u001a\u0000')).toThrow(/ASCII DXF/)
  })
  it('packs files into a ZIP with a central directory', async () => {
    const z = new Uint8Array(await (await zip([{ name: 'a.txt', data: 'hello' }, { name: 'b/c.txt', data: 'world' }])).arrayBuffer())
    const view = new DataView(z.buffer)
    expect(view.getUint32(0, true)).toBe(0x04034b50)
    const end = z.length - 22
    expect(view.getUint32(end, true)).toBe(0x06054b50)
    expect(view.getUint16(end + 10, true)).toBe(2)
  })
})
