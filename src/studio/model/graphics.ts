import { linearLine, type DimGeom } from './dimensions'
import { add2, dist2, mul2, norm2, perp2, sub2 } from './math'
import { formatAngle, formatLength } from './units'
import type { Annotation, DisplayUnit, V2 } from './types'

/** Paper sizes (model units) for annotation graphics at the current drawing scale. */
export interface Paper {
  text: number
  arrow: number
  gap: number
  over: number
}
export const paperAt = (scale: number, minText = 0): Paper => {
  const k = Math.max(1, scale)
  return { text: Math.max(2.5 * k, minText), arrow: Math.max(2.2 * k, minText * 0.85), gap: 1.5 * k, over: 2 * k }
}

export interface Graphic {
  lines: V2[][]
  arrows: { tip: V2; dir: V2 }[]
  ticks?: V2[][]
  texts: { at: V2; angle: number; text: string; size: number; anchor: 'start' | 'middle' | 'end'; baseline?: 'middle' | 'bottom' }[]
  circles?: { c: V2; r: number }[]
}

/** Readable text angle (never upside down), radians. */
const readable = (dir: V2) => {
  let a = Math.atan2(dir[1], dir[0])
  if (a > Math.PI / 2 + 1e-6) a -= Math.PI
  if (a < -Math.PI / 2 - 1e-6) a += Math.PI
  return a
}

export function dimGraphic(d: DimGeom, paper: Paper, units: DisplayUnit, decimals = 0): Graphic {
  const g: Graphic = { lines: [], arrows: [], texts: [] }
  if (d.kind === 'linear') {
    const { d1, d2, n } = linearLine(d)
    const sideSign = (p: V2, q: V2) => (Math.sign((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1]) || 1)
    for (const [p, q] of [[d.p1, d1], [d.p2, d2]] as [V2, V2][]) {
      if (dist2(p, q) < 1e-6) continue
      const s = sideSign(p, q)
      g.lines.push([add2(p, mul2(n, s * paper.gap)), add2(q, mul2(n, s * paper.over))])
    }
    g.lines.push([d1, d2])
    const len = dist2(d1, d2)
    const dir = len > 1e-9 ? norm2(sub2(d2, d1)) : d.dir
    g.arrows.push({ tip: d1, dir: mul2(dir, -1) }, { tip: d2, dir })
    const mid: V2 = [(d1[0] + d2[0]) / 2, (d1[1] + d2[1]) / 2]
    const angle = readable(dir)
    const up = perp2([Math.cos(angle), Math.sin(angle)])
    const text = units === 'mm' ? d.value.toFixed(decimals) : formatLength(d.value, units, { suffix: false, decimals: units === 'm' ? 3 : undefined })
    g.texts.push({ at: add2(mid, mul2(up, paper.text * 0.45)), angle, text, size: paper.text, anchor: 'middle', baseline: 'bottom' })
  } else if (d.kind === 'angular') {
    const steps = 24
    const pts: V2[] = []
    for (let i = 0; i <= steps; i++) {
      const a = d.a1 + ((d.a2 - d.a1) * i) / steps
      pts.push([d.c[0] + d.r * Math.cos(a), d.c[1] + d.r * Math.sin(a)])
    }
    g.lines.push(pts)
    g.lines.push([d.c, [d.c[0] + (d.r + paper.over) * Math.cos(d.a1), d.c[1] + (d.r + paper.over) * Math.sin(d.a1)]])
    g.lines.push([d.c, [d.c[0] + (d.r + paper.over) * Math.cos(d.a2), d.c[1] + (d.r + paper.over) * Math.sin(d.a2)]])
    g.arrows.push({ tip: pts[0]!, dir: [Math.sin(d.a1), -Math.cos(d.a1)] }, { tip: pts[pts.length - 1]!, dir: [-Math.sin(d.a2), Math.cos(d.a2)] })
    const am = (d.a1 + d.a2) / 2
    const at: V2 = [d.c[0] + (d.r + paper.text * 1.1) * Math.cos(am), d.c[1] + (d.r + paper.text * 1.1) * Math.sin(am)]
    g.texts.push({ at, angle: readable([-Math.sin(am), Math.cos(am)]), text: formatAngle(d.value, 1), size: paper.text, anchor: 'middle', baseline: 'middle' })
  } else {
    const dir: V2 = [Math.cos(d.angle), Math.sin(d.angle)]
    const edge = add2(d.c, mul2(dir, d.r))
    const start = d.mode === 'diameter' ? sub2(d.c, mul2(dir, d.r)) : d.c
    const tail = add2(edge, mul2(dir, paper.text * 3))
    g.lines.push([start, tail])
    g.arrows.push({ tip: edge, dir })
    if (d.mode === 'diameter') g.arrows.push({ tip: start, dir: mul2(dir, -1) })
    const value = units === 'mm' ? d.value.toFixed(decimals) : formatLength(d.value, units, { suffix: false })
    g.texts.push({ at: add2(tail, mul2(dir, paper.text * 0.3)), angle: 0, text: `${d.mode === 'diameter' ? 'Ø' : 'R'}${value}`, size: paper.text, anchor: dir[0] >= 0 ? 'start' : 'end', baseline: 'middle' })
  }
  return g
}

export function annotationGraphic(a: Annotation, paper: Paper): Graphic | null {
  const g: Graphic = { lines: [], arrows: [], texts: [], circles: [] }
  const size = 'size' in a ? Math.max(paper.text, (a.size / 2.5) * paper.text) : paper.text
  if (a.type === 'text') {
    g.texts.push({ at: a.at, angle: (a.rotation * Math.PI) / 180, text: a.text, size, anchor: 'start', baseline: 'bottom' })
    return g
  }
  if (a.type === 'leader') {
    const right = a.at[0] >= a.tip[0]
    const shelf: V2 = [a.at[0] + (right ? 1 : -1) * paper.text * 2, a.at[1]]
    g.lines.push([a.tip, a.at, shelf])
    g.arrows.push({ tip: a.tip, dir: norm2(sub2(a.tip, a.at)) })
    g.texts.push({ at: [shelf[0] + (right ? 1 : -1) * paper.text * 0.4, shelf[1]], angle: 0, text: a.text, size, anchor: right ? 'start' : 'end', baseline: 'middle' })
    return g
  }
  if (a.type === 'callout') {
    const r = paper.text * 1.6
    const dir = norm2(sub2(a.tip, a.at))
    g.circles!.push({ c: a.at, r })
    g.lines.push([add2(a.at, mul2(dir, r)), a.tip])
    g.arrows.push({ tip: a.tip, dir })
    g.texts.push({ at: a.at, angle: 0, text: a.label, size, anchor: 'middle', baseline: 'middle' })
    if (a.text) g.texts.push({ at: [a.at[0] + r * 1.4, a.at[1]], angle: 0, text: a.text, size: size * 0.9, anchor: 'start', baseline: 'middle' })
    return g
  }
  return null
}

/** Filled arrowhead triangle. */
export function arrowHead(tip: V2, dir: V2, size: number): V2[] {
  const back = sub2(tip, mul2(dir, size))
  const side = mul2(perp2(dir), size * 0.28)
  return [tip, add2(back, side), sub2(back, side)]
}
