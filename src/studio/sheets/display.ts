/**
 * Neutral 2D display list in paper millimetres (y down). Drawing sheets are built once as a
 * display list, then written to SVG (vector), PDF (vector, own writer) or PNG (rasterised SVG).
 * Watermarks are items in this list, so they are part of every generated file.
 */
export type PathCmd = ['M', number, number] | ['L', number, number] | ['C', number, number, number, number, number, number] | ['Z']
export type DItem =
  | { t: 'path'; d: PathCmd[]; stroke?: string; fill?: string; width?: number; dash?: number[]; opacity?: number; fillOpacity?: number; cap?: 'butt' | 'round' | 'square' }
  | { t: 'text'; x: number; y: number; size: number; text: string; anchor?: 'start' | 'middle' | 'end'; baseline?: 'alphabetic' | 'middle' | 'top' | 'bottom'; angle?: number; bold?: boolean; fill?: string; opacity?: number }
  | { t: 'image'; x: number; y: number; w: number; h: number; href: string; px?: [number, number] }
  | { t: 'group'; clip?: [number, number, number, number]; items: DItem[] }
export interface Drawing {
  w: number
  h: number
  items: DItem[]
  title?: string
}

/* ---------------------------------------------------------- Builders */
export const line = (pts: [number, number][], o: Omit<Extract<DItem, { t: 'path' }>, 't' | 'd'> = {}): DItem => ({ t: 'path', d: pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]] as PathCmd), ...o })
export const poly = (pts: [number, number][], o: Omit<Extract<DItem, { t: 'path' }>, 't' | 'd'> = {}): DItem => ({ t: 'path', d: [...pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]] as PathCmd), ['Z']], ...o })
export const rect = (x: number, y: number, w: number, h: number, o: Omit<Extract<DItem, { t: 'path' }>, 't' | 'd'> = {}): DItem => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o)
export function circle(cx: number, cy: number, r: number, o: Omit<Extract<DItem, { t: 'path' }>, 't' | 'd'> = {}): DItem {
  const k = 0.5522847498 * r
  return { t: 'path', d: [['M', cx + r, cy], ['C', cx + r, cy + k, cx + k, cy + r, cx, cy + r], ['C', cx - k, cy + r, cx - r, cy + k, cx - r, cy], ['C', cx - r, cy - k, cx - k, cy - r, cx, cy - r], ['C', cx + k, cy - r, cx + r, cy - k, cx + r, cy], ['Z']], ...o }
}
export const text = (x: number, y: number, size: number, value: string, o: Omit<Extract<DItem, { t: 'text' }>, 't' | 'x' | 'y' | 'size' | 'text'> = {}): DItem => ({ t: 'text', x, y, size, text: value, ...o })

/* ------------------------------------------------------- Font metrics */
// Helvetica and Helvetica-Bold advance widths (1/1000 em) for ASCII 32–126 (Adobe AFM).
const HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584]
const HELVB = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
/** Unicode -> WinAnsi code for the characters drawings use beyond ASCII. */
const WIN: Record<string, [number, number]> = { '×': [0xd7, 584], '°': [0xb0, 400], '–': [0x96, 556], '—': [0x97, 1000], 'Ø': [0xd8, 778], 'ø': [0xf8, 611], '²': [0xb2, 333], '³': [0xb3, 333], '·': [0xb7, 278], '±': [0xb1, 584], 'µ': [0xb5, 556], 'é': [0xe9, 556], '‘': [0x91, 222], '’': [0x92, 222], '“': [0x93, 333], '”': [0x94, 333], '•': [0x95, 350], '…': [0x85, 1000] }
const normalize = (s: string) => s.replace(/₹/g, 'Rs.').replace(/−/g, '-')

export function measureText(s: string, size: number, bold = false) {
  const table = bold ? HELVB : HELV
  let w = 0
  for (const ch of normalize(s)) {
    const c = ch.charCodeAt(0)
    w += c >= 32 && c <= 126 ? table[c - 32]! : (WIN[ch]?.[1] ?? 556)
  }
  return (w / 1000) * size
}
export function fitText(s: string, size: number, maxW: number, bold = false) {
  if (measureText(s, size, bold) <= maxW) return s
  let out = s
  while (out.length > 1 && measureText(`${out}…`, size, bold) > maxW) out = out.slice(0, -1)
  return `${out.trimEnd()}…`
}
/** Greedy word wrap to a width. */
export function wrapText(s: string, size: number, maxW: number, bold = false) {
  const words = s.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (measureText(next, size, bold) <= maxW || !cur) cur = next
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  return lines
}

/* ---------------------------------------------------------------- SVG */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const n = (v: number) => (Math.round(v * 1000) / 1000).toString()
const pathD = (d: PathCmd[]) => d.map((c) => (c[0] === 'Z' ? 'Z' : `${c[0]}${c.slice(1).map((v) => n(v as number)).join(' ')}`)).join('')
const baselineShift = (b: Extract<DItem, { t: 'text' }>['baseline'], size: number) => (b === 'middle' ? 0.35 * size : b === 'top' ? 0.75 * size : b === 'bottom' ? -0.22 * size : 0)

function svgItem(it: DItem, clipIds: { n: number }, defs: string[]): string {
  if (it.t === 'path') {
    const attrs = [`d="${pathD(it.d)}"`, `fill="${it.fill ?? 'none'}"`, it.stroke ? `stroke="${it.stroke}" stroke-width="${n(it.width ?? 0.25)}"` : '', it.dash ? `stroke-dasharray="${it.dash.map(n).join(' ')}"` : '', it.opacity !== undefined ? `opacity="${it.opacity}"` : '', it.fillOpacity !== undefined ? `fill-opacity="${it.fillOpacity}"` : '', it.cap ? `stroke-linecap="${it.cap}"` : '', 'stroke-linejoin="round"']
    return `<path ${attrs.filter(Boolean).join(' ')}/>`
  }
  if (it.t === 'text') {
    const dy = baselineShift(it.baseline, it.size)
    const a = it.angle ?? 0
    const tf = a ? ` transform="rotate(${n(-a)} ${n(it.x)} ${n(it.y)})"` : ''
    return `<text x="${n(it.x)}" y="${n(it.y + dy)}" font-size="${n(it.size)}" font-family="Helvetica, Arial, sans-serif"${it.bold ? ' font-weight="700"' : ''} text-anchor="${it.anchor ?? 'start'}" fill="${it.fill ?? '#17181a'}"${it.opacity !== undefined ? ` fill-opacity="${it.opacity}"` : ''}${tf}>${esc(it.text)}</text>`
  }
  if (it.t === 'image') return `<image x="${n(it.x)}" y="${n(it.y)}" width="${n(it.w)}" height="${n(it.h)}" href="${it.href}" preserveAspectRatio="xMidYMid meet"/>`
  let open = '<g>'
  if (it.clip) {
    const id = `c${clipIds.n++}`
    defs.push(`<clipPath id="${id}"><rect x="${n(it.clip[0])}" y="${n(it.clip[1])}" width="${n(it.clip[2])}" height="${n(it.clip[3])}"/></clipPath>`)
    open = `<g clip-path="url(#${id})">`
  }
  return `${open}${it.items.map((x) => svgItem(x, clipIds, defs)).join('')}</g>`
}

export function toSvg(d: Drawing) {
  const defs: string[] = []
  const body = d.items.map((it) => svgItem(it, { n: 0 }, defs)).join('')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${d.w}mm" height="${d.h}mm" viewBox="0 0 ${d.w} ${d.h}">${d.title ? `<title>${esc(d.title)}</title>` : ''}<defs>${defs.join('')}</defs><rect width="${d.w}" height="${d.h}" fill="#ffffff"/>${body}</svg>`
}

/** Rasterises the SVG to PNG at the given resolution (browser only). */
export async function toPng(d: Drawing, dpi = 200): Promise<Blob> {
  const svg = toSvg(d)
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise<void>((res, rej) => {
      img.onload = () => res()
      img.onerror = () => rej(new Error('The drawing could not be rasterised'))
      img.src = url
    })
    const w = Math.round((d.w / 25.4) * dpi)
    const h = Math.round((d.h / 25.4) * dpi)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is not available')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('PNG encoding failed'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

/* ---------------------------------------------------------------- PDF */
const enc = new TextEncoder()
function pdfString(s: string) {
  let out = '('
  for (const ch of normalize(s)) {
    let code = ch.charCodeAt(0)
    if (code > 126 || code < 32) code = WIN[ch]?.[0] ?? 63
    if (code === 40 || code === 41 || code === 92) out += `\\${String.fromCharCode(code)}`
    else if (code > 126 || code < 32) out += `\\${code.toString(8).padStart(3, '0')}`
    else out += String.fromCharCode(code)
  }
  return `${out})`
}
function rgb(c: string | undefined): [number, number, number] | null {
  if (!c || c === 'none') return null
  const h = c.replace('#', '')
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h
  const v = Number.parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(v)) return [0, 0, 0]
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
}
const f = (v: number) => (Math.round(v * 1000) / 1000).toString()

async function deflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const cs = new CompressionStream('deflate')
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(cs)
    return new Uint8Array(await new Response(stream).arrayBuffer())
  } catch {
    return null
  }
}

function base64ToBytes(b64: string) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** Writes a multi-page vector PDF. Text uses the standard Helvetica fonts (WinAnsi). */
export async function toPdf(pages: Drawing[], meta: { title: string; author: string; subject?: string }): Promise<Blob> {
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (data: string | Uint8Array) => {
    const b = typeof data === 'string' ? enc.encode(data) : data
    chunks.push(b)
    length += b.length
  }
  const objects: (string | { dict: string; stream: Uint8Array })[] = []
  const add = (o: string | { dict: string; stream: Uint8Array }) => {
    objects.push(o)
    return objects.length
  }
  const catalog = add('')
  const pagesObj = add('')
  const font1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const font2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  const gstates = new Map<number, string>()
  const gs = (a: number) => {
    const key = Math.round(a * 100) / 100
    if (!gstates.has(key)) gstates.set(key, `GS${gstates.size}`)
    return gstates.get(key)!
  }
  const pageIds: number[] = []
  const pageImages: { name: string; id: number }[][] = []
  const contents: string[] = []
  for (const page of pages) {
    const k = 72 / 25.4
    const ops: string[] = [`${f(k)} 0 0 ${f(-k)} 0 ${f(page.h * k)} cm`]
    const images: { name: string; id: number }[] = []
    const emit = (it: DItem) => {
      if (it.t === 'group') {
        ops.push('q')
        if (it.clip) ops.push(`${f(it.clip[0])} ${f(it.clip[1])} ${f(it.clip[2])} ${f(it.clip[3])} re W n`)
        it.items.forEach(emit)
        ops.push('Q')
        return
      }
      if (it.t === 'path') {
        const stroke = rgb(it.stroke)
        const fill = rgb(it.fill)
        if (!stroke && !fill) return
        ops.push('q')
        if (it.opacity !== undefined && it.opacity < 1) ops.push(`/${gs(it.opacity)} gs`)
        else if (it.fillOpacity !== undefined && it.fillOpacity < 1) ops.push(`/${gs(it.fillOpacity)} gs`)
        if (stroke) ops.push(`${stroke.map(f).join(' ')} RG ${f(it.width ?? 0.25)} w`, it.dash ? `[${it.dash.map(f).join(' ')}] 0 d` : '[] 0 d', it.cap === 'round' ? '1 J' : it.cap === 'square' ? '2 J' : '0 J', '1 j')
        if (fill) ops.push(`${fill.map(f).join(' ')} rg`)
        ops.push(it.d.map((c) => (c[0] === 'Z' ? 'h' : c[0] === 'M' ? `${f(c[1])} ${f(c[2])} m` : c[0] === 'L' ? `${f(c[1])} ${f(c[2])} l` : `${f(c[1])} ${f(c[2])} ${f(c[3])} ${f(c[4])} ${f(c[5])} ${f(c[6])} c`)).join(' '))
        ops.push(fill && stroke ? 'B' : fill ? 'f' : 'S', 'Q')
        return
      }
      if (it.t === 'text') {
        const col = rgb(it.fill ?? '#17181a') ?? [0, 0, 0]
        const a = ((it.angle ?? 0) * Math.PI) / 180
        const cos = Math.cos(a)
        const sin = Math.sin(a)
        const w = measureText(it.text, it.size, it.bold)
        const dx = it.anchor === 'middle' ? -w / 2 : it.anchor === 'end' ? -w : 0
        const dy = baselineShift(it.baseline, it.size)
        const x = it.x + dx * cos - dy * -sin
        const y = it.y - dx * sin + dy * cos
        ops.push('q')
        if (it.opacity !== undefined && it.opacity < 1) ops.push(`/${gs(it.opacity)} gs`)
        ops.push(`BT /${it.bold ? 'F2' : 'F1'} ${f(it.size)} Tf ${col.map(f).join(' ')} rg ${f(cos)} ${f(-sin)} ${f(-sin)} ${f(-cos)} ${f(x)} ${f(y)} Tm ${pdfString(it.text)} Tj ET`, 'Q')
        return
      }
      if (it.t === 'image') {
        const m = it.href.match(/^data:image\/jpeg;base64,(.+)$/)
        if (!m || !it.px) return
        const bytes = base64ToBytes(m[1]!)
        const id = add({ dict: `<< /Type /XObject /Subtype /Image /Width ${it.px[0]} /Height ${it.px[1]} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`, stream: bytes })
        const name = `Im${images.length + 1}`
        images.push({ name, id })
        ops.push(`q ${f(it.w)} 0 0 ${f(-it.h)} ${f(it.x)} ${f(it.y + it.h)} cm /${name} Do Q`)
      }
    }
    page.items.forEach(emit)
    contents.push(ops.filter(Boolean).join('\n'))
    pageImages.push(images)
  }
  const gsDict = () => `<< ${[...gstates.entries()].map(([a, name]) => `/${name} << /Type /ExtGState /ca ${a} /CA ${a} >>`).join(' ')} >>`
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]!
    const raw = enc.encode(contents[i]!)
    const z = await deflate(raw)
    const content = add({ dict: `<< /Length ${(z ?? raw).length}${z ? ' /Filter /FlateDecode' : ''} >>`, stream: z ?? raw })
    const xo = pageImages[i]!.length ? ` /XObject << ${pageImages[i]!.map((im) => `/${im.name} ${im.id} 0 R`).join(' ')} >>` : ''
    const id = add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${f((page.w * 72) / 25.4)} ${f((page.h * 72) / 25.4)}] /Contents ${content} 0 R /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> /ExtGState ${gsDict()}${xo} >> >>`)
    pageIds.push(id)
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`
  objects[pagesObj - 1] = `<< /Type /Pages /Kids [${pageIds.map((p) => `${p} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  const d = new Date()
  const stamp = `D:${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}${String(d.getUTCSeconds()).padStart(2, '0')}Z`
  const info = add(`<< /Title ${pdfString(meta.title)} /Author ${pdfString(meta.author)} /Subject ${pdfString(meta.subject ?? '')} /Creator (Design Studio) /Producer (Design Studio vector PDF writer) /CreationDate (${stamp}) >>`)
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')
  objects.forEach((o, i) => {
    offsets[i] = length
    if (typeof o === 'string') push(`${i + 1} 0 obj\n${o}\nendobj\n`)
    else {
      push(`${i + 1} 0 obj\n${o.dict}\nstream\n`)
      push(o.stream)
      push('\nendstream\nendobj\n')
    }
  })
  const xref = length
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`)
  push(`trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}
