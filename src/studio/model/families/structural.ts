/** Trusses, beam-column frames (grids, portals, pipe racks, T-posts), space frames and domes. */
import { MAT } from '../constants'
import { add, cross, dist, dot, m3ToEuler, mul, norm, sub, toRad } from '../math'
import type { M3 } from '../math'
import type { V2, V3 } from '../types'
import { basePlate, PR, truss, trussShape, type Sink, type TrussType } from './blocks'
import { bool, ch, cnt, ang, INDICATIVE, len, mat, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue } from './types'

/* ----------------------------------------------------------------- Truss */
export const TRUSS: FamilyDef = {
  id: 'truss',
  version: 1,
  label: 'Truss',
  description: 'Parallel-chord girders (Pratt, Howe, Warren) and pitched roof trusses (Fink, Howe, Pratt, scissor, bowstring), single or in a row with purlins and columns.',
  structureType: 'truss',
  category: 'truss',
  features: ['bracing', 'base-plates'],
  sheetViews: ['front', 'top', 'left', 'section'],
  notes: [INDICATIVE, 'Gusset plates and joint eccentricities are not modelled; members meet at centreline nodes.'],
  schema: [
    ch('outline', 'Outline', 'Shape', [['parallel', 'Parallel chords'], ['pitched', 'Pitched (triangular)'], ['scissor', 'Scissor'], ['bowstring', 'Bowstring']]),
    ch('type', 'Web pattern', 'Shape', [['pratt', 'Pratt'], ['howe', 'Howe'], ['warren', 'Warren'], ['warren-v', 'Warren with verticals'], ['fink', 'Fink (pitched only)']]),
    len('span', 'Span', 'Size', 2000, 80000),
    len('depth', 'Depth / rise', 'Size', 200, 10000, { when: { key: 'outline', is: ['parallel', 'bowstring'] } }),
    ang('pitch', 'Pitch', 'Size', 5, 45, { when: { key: 'outline', is: ['pitched', 'scissor'] } }),
    cnt('panels', 'Panels', 'Shape', 2, 40),
    prof('chord', 'Chord section', 'Members'),
    prof('web', 'Web section', 'Members'),
    cnt('count', 'Trusses in a row', 'Row', 1, 30),
    len('spacing', 'Truss spacing', 'Row', 1000, 12000, { when: { key: 'count', is: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30] } }),
    bool('purlins', 'Purlins on the top chord', 'Row'),
    ch('supports', 'Supports', 'Supports', [['none', 'None (truss only)'], ['columns', 'Columns']]),
    len('columnHeight', 'Column height', 'Supports', 1000, 20000, { when: { key: 'supports', is: ['columns'] } }),
    prof('column', 'Column section', 'Supports', { when: { key: 'supports', is: ['columns'] } }),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { outline: 'parallel', type: 'pratt', span: 12000, depth: 1200, pitch: 15, panels: 8, chord: PR.chan(150, 75, 5, 7), web: PR.ang(50, 5), count: 1, spacing: 4000, purlins: true, supports: 'none', columnHeight: 4000, column: PR.ib(250, 125, 6, 9), material: MAT.steel },
  problem(r) {
    if (!(r.n('span') > 0)) return 'Span must be greater than zero'
    if ((r.s('outline') === 'parallel' || r.s('outline') === 'bowstring') && !(r.n('depth') > 0)) return 'Depth must be greater than zero'
    if (r.s('type') === 'fink' && r.s('outline') !== 'pitched') return 'The Fink pattern needs the pitched outline'
    return null
  },
  build(r, s): FamilyOutput {
    const outline = r.s('outline')
    const type = (r.s('type') === 'fink' ? 'fink' : r.s('type')) as TrussType
    const span = r.n('span')
    const shapeKind: TrussType = outline === 'pitched' ? 'fink' : outline === 'scissor' ? 'scissor' : outline === 'bowstring' ? 'bowstring' : 'pratt'
    const shape = trussShape(shapeKind, span, r.n('depth'), r.n('pitch'))
    const top = outline === 'parallel' ? () => r.n('depth') : shape.top
    const bottom = outline === 'scissor' ? shape.bottom : () => 0
    const cols = r.s('supports') === 'columns'
    const z0 = cols ? r.n('columnHeight') : 0
    const count = Math.max(1, r.i('count'))
    const sp = r.n('spacing')
    let members = 0
    for (let j = 0; j < count; j++) {
      const y = j * sp
      const res = truss(s, count > 1 ? `T${j + 1}:` : '', [0, y, z0], [1, 0, 0], { type: type === 'fink' && outline !== 'pitched' ? 'pratt' : type, span, panels: r.i('panels'), top, bottom, chord: r.prof('chord'), web: r.prof('web'), endPosts: outline === 'parallel' })
      members += res.members
      if (cols) for (const [k, x] of [['A', 0], ['B', span]] as const) {
        s.member(`col:${j}:${k}`, `column ${k}${j + 1}`, [x, y, 20], [x, y, z0 + bottom(x)], r.prof('column'), { cat: 'column' })
        basePlate(s, `col:${j}:${k}:`, [x, y, 0], 400, 300, 20, { d: 20, len: 500 })
      }
    }
    if (count > 1 && r.b('purlins')) {
      const n = Math.max(2, Math.round(r.i('panels') / 2) * 2)
      const pur: import('../types').Profile = { shape: 'C', d: 150, b: 65, t: 2, lip: 20 }
      for (let k = 0; k <= n; k++) {
        const x = (span * k) / n
        const z = z0 + top(x) + r.prof('chord').d / 2 + 75
        s.member(`pur:${k}`, `purlin ${k + 1}`, [x, 0, z], [x, (count - 1) * sp, z], pur, { cat: 'purlin', mat: MAT.galv })
      }
    }
    const rise = top(span / 2) - bottom(span / 2)
    return { metrics: { span, rise, panels: r.i('panels'), members, count }, dims: [{ a: [0, 0, z0], b: [span, 0, z0], side: -1 }, { a: [span / 2, 0, z0 + bottom(span / 2)], b: [span / 2, 0, z0 + top(span / 2)], side: 1 }] }
  },
  checks(r, out) {
    const issues: FamilyIssue[] = []
    const ratio = r.n('span') / Math.max(1, out.metrics.rise!)
    if (r.s('outline') === 'parallel' && ratio > 20) issues.push({ id: 'shallow', severity: 'warning', message: `Span to depth ratio is ${Math.round(ratio)}`, hint: 'Parallel-chord trusses are usually deeper; check with the engineer.' })
    return issues
  },
}

/* ----------------------------------------------------------------- Frame */
const twistPt = (x: number, y: number, cx: number, cy: number, a: number): V2 => {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]
}
export const FRAME: FamilyDef = {
  id: 'frame',
  version: 1,
  label: 'Beam-column frame',
  description: 'Multi-bay, multi-storey braced or unbraced frames, bare portal frames, pipe racks, T-post supports and trestles.',
  structureType: 'frame',
  category: 'beam',
  features: ['bracing', 'levels', 'base-plates', 'cantilever'],
  notes: [INDICATIVE, 'Connections, floor systems and foundations are not designed. Floors are shown as plain slabs or plates.'],
  schema: [
    ch('topology', 'Type', 'Type', [['grid', 'Grid frame (storeys)'], ['portal', 'Portal frames'], ['pipe-rack', 'Pipe rack'], ['tee', 'T-post supports']]),
    cnt('baysX', 'Bays along X', 'Grid', 1, 20, { when: { key: 'topology', is: ['grid'] } }),
    len('bayX', 'Bay along X', 'Grid', 1500, 15000, { when: { key: 'topology', is: ['grid'] } }),
    cnt('baysY', 'Bays along Y', 'Grid', 1, 20, { when: { key: 'topology', is: ['grid'] } }),
    len('bayY', 'Bay along Y', 'Grid', 1500, 15000, { when: { key: 'topology', is: ['grid'] } }),
    cnt('storeys', 'Storeys', 'Grid', 1, 30, { when: { key: 'topology', is: ['grid'] } }),
    len('storeyHeight', 'Storey height', 'Grid', 2000, 8000, { when: { key: 'topology', is: ['grid'] } }),
    len('groundStorey', 'Ground storey height', 'Grid', 2000, 10000, { when: { key: 'topology', is: ['grid'] } }),
    ang('twist', 'Twist per storey', 'Grid', 0, 15, { when: { key: 'topology', is: ['grid'] } }),
    ch('bracing', 'Bracing', 'Bracing', [['none', 'None (moment frame)'], ['x', 'X bracing'], ['chevron', 'Chevron']], { when: { key: 'topology', is: ['grid', 'pipe-rack'] } }),
    bool('floors', 'Floor slabs', 'Grid', { when: { key: 'topology', is: ['grid'] } }),
    len('span', 'Span', 'Portal', 3000, 40000, { when: { key: 'topology', is: ['portal'] } }),
    len('eave', 'Eave height', 'Portal', 2000, 15000, { when: { key: 'topology', is: ['portal'] } }),
    ang('pitch', 'Roof pitch', 'Portal', 0, 30, { when: { key: 'topology', is: ['portal'] } }),
    cnt('frames', 'Frames / bents / posts', 'Length', 1, 40, { when: { key: 'topology', is: ['portal', 'pipe-rack', 'tee'] } }),
    len('frameSpacing', 'Spacing', 'Length', 1500, 15000, { when: { key: 'topology', is: ['portal', 'pipe-rack', 'tee'] } }),
    len('width', 'Bent width', 'Pipe rack', 1000, 15000, { when: { key: 'topology', is: ['pipe-rack'] } }),
    cnt('tiers', 'Tiers', 'Pipe rack', 1, 6, { when: { key: 'topology', is: ['pipe-rack'] } }),
    len('firstTier', 'First tier level', 'Pipe rack', 1500, 15000, { when: { key: 'topology', is: ['pipe-rack', 'tee'] } }),
    len('tierSpacing', 'Tier spacing', 'Pipe rack', 800, 5000, { when: { key: 'topology', is: ['pipe-rack'] } }),
    len('cantilever', 'Cantilever arms', 'Pipe rack', 0, 3000, { when: { key: 'topology', is: ['pipe-rack', 'tee'] } }),
    prof('column', 'Column section', 'Members'),
    prof('beam', 'Beam section', 'Members'),
    prof('beamY', 'Secondary beam section', 'Members', { when: { key: 'topology', is: ['grid', 'pipe-rack'] } }),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { topology: 'grid', baysX: 3, bayX: 6000, baysY: 2, bayY: 5000, storeys: 3, storeyHeight: 3500, groundStorey: 4500, twist: 0, bracing: 'x', floors: true, span: 12000, eave: 5000, pitch: 10, frames: 3, frameSpacing: 6000, width: 6000, tiers: 2, firstTier: 5000, tierSpacing: 2000, cantilever: 0, column: PR.ib(300, 150, 7, 10), beam: PR.ib(300, 150, 7, 10), beamY: PR.ib(250, 125, 6, 9), material: MAT.steel },
  problem(r) {
    const t = r.s('topology')
    if (t === 'grid' && (r.i('baysX') < 1 || r.i('baysY') < 1 || r.i('storeys') < 1)) return 'At least one bay and one storey'
    if (t === 'grid' && !(r.n('bayX') > 0 && r.n('bayY') > 0 && r.n('storeyHeight') > 0 && r.n('groundStorey') > 0)) return 'Bay sizes and storey heights must be greater than zero'
    if (t === 'pipe-rack' && !(r.n('width') > 0 && r.n('firstTier') > 0 && r.n('tierSpacing') > 0)) return 'Width and tier levels must be greater than zero'
    if (t === 'tee' && !(r.n('firstTier') > 0)) return 'Post height must be greater than zero'
    if (t !== 'grid' && r.i('frames') > 1 && !(r.n('frameSpacing') > 0)) return 'Spacing must be greater than zero'
    if (t === 'portal' && !(r.n('span') > 0 && r.n('eave') > 0)) return 'Span and eave height must be greater than zero'
    if ((t === 'pipe-rack' || t === 'tee' || t === 'portal') && r.i('frames') < 1) return 'At least one frame'
    return null
  },
  build(r, s): FamilyOutput {
    const t = r.s('topology')
    const col = r.prof('column')
    const bm = r.prof('beam')
    const by = r.prof('beamY')
    const base = (id: string, x: number, y: number) => basePlate(s, `${id}:`, [x, y, 0], col.b + 150, col.d + 150, 20, { d: 20, len: 500 })
    if (t === 'grid') {
      const nx = r.i('baysX')
      const ny = r.i('baysY')
      const ns = r.i('storeys')
      const L = nx * r.n('bayX')
      const W = ny * r.n('bayY')
      const levels = Array.from({ length: ns + 1 }, (_, k) => (k === 0 ? 0 : r.n('groundStorey') + (k - 1) * r.n('storeyHeight')))
      const tw = toRad(r.n('twist'))
      const node = (i: number, j: number, k: number): V3 => {
        const [x, y] = twistPt((L * i) / nx, (W * j) / ny, L / 2, W / 2, tw * k)
        return [x, y, levels[k]!]
      }
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
        for (let k = 0; k < ns; k++) s.member(`col:${i}:${j}:${k}`, `column ${String.fromCharCode(65 + j)}${i + 1} storey ${k + 1}`, k === 0 ? add(node(i, j, 0), [0, 0, 20]) : node(i, j, k), node(i, j, k + 1), col, { cat: 'column' })
        base(`col:${i}:${j}`, (L * i) / nx, (W * j) / ny)
      }
      for (let k = 1; k <= ns; k++) {
        for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) s.member(`bx:${i}:${j}:${k}`, `beam level ${k}`, node(i, j, k), node(i + 1, j, k), bm, { cat: 'beam' })
        for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) s.member(`by:${i}:${j}:${k}`, `beam level ${k}`, node(i, j, k), node(i, j + 1, k), by, { cat: 'beam' })
        if (r.b('floors')) {
          const outline: V2[] = [node(0, 0, k), node(nx, 0, k), node(nx, ny, k), node(0, ny, k)].map((p) => [p[0], p[1]])
          s.prism(`floor:${k}`, k === ns ? 'roof slab' : `floor slab ${k}`, [0, 0, levels[k]! + bm.d / 2], outline, 150, { cat: 'platform', mat: MAT.concrete })
        }
      }
      const br = r.s('bracing')
      if (br !== 'none') {
        const faces: [string, (u: number, k: number) => V3, number][] = [['S', (u, k) => node(u, 0, k), nx], ['N', (u, k) => node(u, ny, k), nx], ['W', (u, k) => node(0, u, k), ny], ['E', (u, k) => node(nx, u, k), ny]]
        for (const [f, at, n] of faces) {
          const bays = n >= 3 ? [0, n - 1] : [0]
          for (const b of bays) for (let k = 0; k < ns; k++) {
            const a0 = at(b, k)
            const a1 = at(b + 1, k)
            const t0 = at(b, k + 1)
            const t1 = at(b + 1, k + 1)
            if (br === 'x') {
              s.member(`br:${f}:${b}:${k}:a`, 'bracing', a0, t1, PR.chs(114.3, 5), { cat: 'bracing' })
              s.member(`br:${f}:${b}:${k}:b`, 'bracing', a1, t0, PR.chs(114.3, 5), { cat: 'bracing' })
            } else {
              const m = mul(add(t0, t1), 0.5)
              s.member(`br:${f}:${b}:${k}:a`, 'bracing', a0, m, PR.chs(114.3, 5), { cat: 'bracing' })
              s.member(`br:${f}:${b}:${k}:b`, 'bracing', a1, m, PR.chs(114.3, 5), { cat: 'bracing' })
            }
          }
        }
      }
      return {
        metrics: { columns: (nx + 1) * (ny + 1), storeys: ns, height: levels[ns]!, length: L, width: W },
        grids: { x: Array.from({ length: nx + 1 }, (_, i) => ({ label: String(i + 1), pos: (L * i) / nx })), y: Array.from({ length: ny + 1 }, (_, j) => ({ label: String.fromCharCode(65 + j), pos: (W * j) / ny })) },
        dims: [...levels.slice(1).map((z, k) => ({ a: [L, 0, 0] as V3, b: [L, 0, z] as V3, side: 1 as const, level: k }))],
        views: { sectionY: W / 2 },
      }
    }
    const n = Math.max(1, r.i('frames'))
    const sp = r.n('frameSpacing')
    const ys = Array.from({ length: n }, (_, j) => j * sp)
    const Lg = ys[n - 1]!
    if (t === 'portal') {
      const W = r.n('span')
      const H = r.n('eave')
      const ridge = H + (W / 2) * Math.tan(toRad(r.n('pitch')))
      for (const [j, y] of ys.entries()) {
        for (const [k, x] of [['A', 0], ['B', W]] as const) {
          s.member(`col:${j}:${k}`, `column ${k}${j + 1}`, [x, y, 20], [x, y, H], col, { cat: 'column' })
          base(`col:${j}:${k}`, x, y)
        }
        s.member(`raf:${j}:1`, `rafter ${j + 1}.1`, [0, y, H], [W / 2, y, ridge], bm, { cat: 'rafter' })
        s.member(`raf:${j}:2`, `rafter ${j + 1}.2`, [W / 2, y, ridge], [W, y, H], bm, { cat: 'rafter' })
      }
      if (n > 1) {
        for (const [k, x, z] of [['A', 0, H], ['B', W, H], ['R', W / 2, ridge]] as const) s.member(`tie:${k}`, k === 'R' ? 'ridge tie' : 'eave tie', [x, 0, z], [x, Lg, z], PR.chs(114.3, 4), { cat: 'eave-strut' })
      }
      return { metrics: { frames: n, span: W, eave: H, ridge }, grids: { x: [{ label: 'A', pos: 0 }, { label: 'B', pos: W }], y: ys.map((y, j) => ({ label: String(j + 1), pos: y })) }, dims: [{ a: [0, 0, 0], b: [W, 0, 0], side: -1 }, { a: [0, 0, 0], b: [0, 0, H], side: 1 }, { a: [W, 0, 0], b: [W / 2, 0, ridge], side: -1 }] }
    }
    if (t === 'tee') {
      const H = r.n('firstTier')
      const a = Math.max(300, r.n('cantilever') || 1200)
      for (const [j, y] of ys.entries()) {
        s.member(`post:${j}`, `post ${j + 1}`, [0, y, 20], [0, y, H], col, { cat: 'column' })
        base(`post:${j}`, 0, y)
        s.member(`arm:${j}`, `cross arm ${j + 1}`, [-a, y, H + bm.d / 2], [a, y, H + bm.d / 2], bm, { cat: 'beam' })
      }
      return { metrics: { posts: n, height: H, arm: 2 * a }, dims: [{ a: [-a, 0, H], b: [a, 0, H], side: 1 }, { a: [0, 0, 0], b: [0, 0, H], side: -1 }] }
    }
    const W = r.n('width')
    const tiers = Array.from({ length: Math.max(1, r.i('tiers')) }, (_, k) => r.n('firstTier') + k * r.n('tierSpacing'))
    const top = tiers[tiers.length - 1]!
    const c = r.n('cantilever')
    for (const [j, y] of ys.entries()) {
      for (const [k, x] of [['A', 0], ['B', W]] as const) {
        s.member(`col:${j}:${k}`, `column ${k}${j + 1}`, [x, y, 20], [x, y, top], col, { cat: 'column' })
        base(`col:${j}:${k}`, x, y)
      }
      tiers.forEach((z, k) => {
        s.member(`tb:${j}:${k}`, `tier ${k + 1} beam`, [c > 0 ? -c : 0, y, z], [c > 0 ? W + c : W, y, z], bm, { cat: 'beam' })
      })
    }
    if (n > 1) tiers.forEach((z, k) => {
      for (const [m, x] of [['A', 0], ['B', W]] as const) s.member(`lg:${m}:${k}`, `longitudinal ${m} tier ${k + 1}`, [x, 0, z], [x, Lg, z], by, { cat: 'beam' })
    })
    if (n > 1 && r.s('bracing') !== 'none') for (const [m, x] of [['A', 0], ['B', W]] as const) {
      const bays = n - 1 >= 3 ? [0, n - 2] : [0]
      for (const b of bays) {
        s.member(`br:${m}:${b}:a`, 'bracing', [x, ys[b]!, 300], [x, ys[b + 1]!, tiers[0]!], PR.ang(75, 6), { cat: 'bracing' })
        s.member(`br:${m}:${b}:b`, 'bracing', [x, ys[b + 1]!, 300], [x, ys[b]!, tiers[0]!], PR.ang(75, 6), { cat: 'bracing' })
      }
    }
    return { metrics: { bents: n, tiers: tiers.length, width: W, height: top, length: Lg }, grids: { x: [{ label: 'A', pos: 0 }, { label: 'B', pos: W }], y: ys.map((y, j) => ({ label: String(j + 1), pos: y })) }, dims: tiers.map((z, k) => ({ a: [W, 0, 0] as V3, b: [W, 0, z] as V3, side: 1 as const, level: k })) }
  },
}

/* ----------------------------------------------------------- Space frame */
export const SPACE_FRAME: FamilyDef = {
  id: 'space-frame',
  version: 1,
  label: 'Space frame',
  description: 'Square-on-square offset double-layer grid on columns, with optional roof panels.',
  structureType: 'space-frame',
  category: 'truss',
  features: ['roof', 'bracing'],
  notes: [INDICATIVE, 'Nodes are shown as simple cylinders; node systems and bolt connections are not modelled.'],
  schema: [
    len('lengthX', 'Length (X)', 'Size', 3000, 120000),
    len('lengthY', 'Width (Y)', 'Size', 3000, 120000),
    len('module', 'Grid module', 'Grid', 1000, 6000),
    len('depth', 'Depth between layers', 'Grid', 500, 5000),
    len('height', 'Bottom layer level', 'Supports', 2000, 30000),
    ch('supports', 'Supports', 'Supports', [['corners', 'Four corners'], ['perimeter', 'Around the edge'], ['grid', 'Internal grid']]),
    cnt('supportEvery', 'Support every n modules', 'Supports', 1, 10, { when: { key: 'supports', is: ['perimeter', 'grid'] } }),
    prof('chord', 'Chord section', 'Members'),
    prof('diagonal', 'Diagonal section', 'Members'),
    prof('column', 'Column section', 'Supports'),
    bool('nodes', 'Show nodes', 'Members'),
    bool('roof', 'Roof panels', 'Roof'),
    mat('material', 'Material', 'Finish'),
    mat('roofMaterial', 'Roof material', 'Finish', { when: { key: 'roof', is: [true] } }),
  ],
  defaults: { lengthX: 24000, lengthY: 18000, module: 3000, depth: 2100, height: 6000, supports: 'perimeter', supportEvery: 2, chord: PR.chs(76.1, 3.2), diagonal: PR.chs(60.3, 3.2), column: PR.chs(323.9, 8), nodes: true, roof: true, material: MAT.galv, roofMaterial: MAT.roof },
  problem: (r) => (r.n('lengthX') >= r.n('module') && r.n('lengthY') >= r.n('module') && r.n('depth') > 0 ? null : 'Length and width must be at least one module'),
  build(r, s): FamilyOutput {
    const m = r.n('module')
    const nx = Math.max(1, Math.round(r.n('lengthX') / m))
    const ny = Math.max(1, Math.round(r.n('lengthY') / m))
    const zb = r.n('height')
    const zt = zb + r.n('depth')
    const ch = r.prof('chord')
    const dg = r.prof('diagonal')
    const T = (i: number, j: number): V3 => [i * m, j * m, zt]
    const B = (i: number, j: number): V3 => [(i + 0.5) * m, (j + 0.5) * m, zb]
    let members = 0
    const mem = (id: string, label: string, a: V3, b: V3, p: import('../types').Profile) => {
      s.member(id, label, a, b, p, { cat: 'truss' })
      members++
    }
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      if (i < nx) mem(`tx:${i}:${j}`, 'top chord', T(i, j), T(i + 1, j), ch)
      if (j < ny) mem(`ty:${i}:${j}`, 'top chord', T(i, j), T(i, j + 1), ch)
      if (r.b('nodes')) s.cyl(`tn:${i}:${j}`, 'top node', add(T(i, j), [0, 0, -50]), add(T(i, j), [0, 0, 50]), 60, { cat: 'connection-plate' })
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      if (i < nx - 1) mem(`bx:${i}:${j}`, 'bottom chord', B(i, j), B(i + 1, j), ch)
      if (j < ny - 1) mem(`by:${i}:${j}`, 'bottom chord', B(i, j), B(i, j + 1), ch)
      for (const [k, [a, b]] of ([[0, 0], [1, 0], [1, 1], [0, 1]] as V2[]).entries()) mem(`d:${i}:${j}:${k}`, 'diagonal', B(i, j), T(i + a, j + b), dg)
      if (r.b('nodes')) s.cyl(`bn:${i}:${j}`, 'bottom node', add(B(i, j), [0, 0, -50]), add(B(i, j), [0, 0, 50]), 60, { cat: 'connection-plate' })
    }
    const sup = r.s('supports')
    const every = Math.max(1, r.i('supportEvery'))
    const cells: [number, number][] = []
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const edge = i === 0 || j === 0 || i === nx - 1 || j === ny - 1
      const corner = (i === 0 || i === nx - 1) && (j === 0 || j === ny - 1)
      if (sup === 'corners' ? corner : sup === 'perimeter' ? edge && (corner || (i % every === 0 && (j === 0 || j === ny - 1)) || (j % every === 0 && (i === 0 || i === nx - 1))) : i % every === 0 && j % every === 0) cells.push([i, j])
    }
    for (const [i, j] of cells) {
      const p = B(i, j)
      s.member(`col:${i}:${j}`, 'column', [p[0], p[1], 20], [p[0], p[1], zb - 60], r.prof('column'), { cat: 'column' })
      basePlate(s, `col:${i}:${j}:`, [p[0], p[1], 0], 600, 600, 25, { d: 24, len: 600 })
    }
    if (r.b('roof')) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s.box(`roof:${i}:${j}`, 'roof panel', [(i + 0.5) * m, (j + 0.5) * m, zt + ch.d / 2 + 60], [m - 10, m - 10, 40], { cat: 'roof-sheet', mat: r.s('roofMaterial') || MAT.roof })
    return {
      metrics: { modulesX: nx, modulesY: ny, members, supports: cells.length, height: zt },
      grids: { x: Array.from({ length: nx + 1 }, (_, i) => ({ label: String(i + 1), pos: i * m })), y: Array.from({ length: ny + 1 }, (_, j) => ({ label: String.fromCharCode(65 + (j % 26)), pos: j * m })) },
      dims: [{ a: [0, 0, zt], b: [nx * m, 0, zt], side: 1 }, { a: [0, 0, 0], b: [0, 0, zb], side: -1 }],
    }
  },
}

/* ------------------------------------------------------------------ Dome */
function icosphere(freq: number) {
  const phi = (1 + Math.sqrt(5)) / 2
  let v: V3[] = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]]
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  // Put vertex 5 (0, 1, φ) on the +Z axis.
  const th = Math.atan2(1, phi)
  v = v.map(([x, y, z]) => [x, y * Math.cos(th) - z * Math.sin(th), y * Math.sin(th) + z * Math.cos(th)] as V3)
  const pts: V3[] = []
  const index = new Map<string, number>()
  const key = (p: V3) => p.map((c) => Math.round(c * 1e6)).join(',')
  const add1 = (p: V3) => {
    const q = norm(p)
    const k = key(q)
    const hit = index.get(k)
    if (hit !== undefined) return hit
    index.set(k, pts.length)
    pts.push(q)
    return pts.length - 1
  }
  const tris: [number, number, number][] = []
  for (const [a, b, c] of f) {
    const A = v[a]!
    const B = v[b]!
    const C = v[c]!
    const grid: number[][] = []
    for (let i = 0; i <= freq; i++) {
      grid.push([])
      for (let j = 0; j <= freq - i; j++) {
        const p = add(add(mul(A, (freq - i - j) / freq), mul(B, i / freq)), mul(C, j / freq))
        grid[i]!.push(add1(p))
      }
    }
    for (let i = 0; i < freq; i++)
      for (let j = 0; j < freq - i; j++) {
        tris.push([grid[i]![j]!, grid[i + 1]![j]!, grid[i]![j + 1]!])
        if (j < freq - i - 1) tris.push([grid[i + 1]![j]!, grid[i + 1]![j + 1]!, grid[i]![j + 1]!])
      }
  }
  return { pts, tris }
}
function plate(s: Sink, id: string, a: V3, b: V3, c: V3, t: number, mat: string) {
  const e1 = norm(sub(b, a))
  const n = norm(cross(sub(b, a), sub(c, a)))
  const e2 = cross(n, e1)
  const M: M3 = [e1[0], e2[0], n[0], e1[1], e2[1], n[1], e1[2], e2[2], n[2]]
  const rot = m3ToEuler(M)
  const outline: V2[] = [[0, 0], [dist(a, b), 0], [dot(sub(c, a), e1), dot(sub(c, a), e2)]]
  s.prism(id, 'cladding panel', add(a, mul(n, 40)), outline, t, { cat: 'roof-sheet', mat, rot })
}
export const DOME: FamilyDef = {
  id: 'dome',
  version: 1,
  label: 'Dome',
  description: 'Geodesic domes from a subdivided icosahedron, and ribbed domes with meridian ribs and rings.',
  structureType: 'dome',
  category: 'truss',
  features: ['rotation', 'roof'],
  notes: [INDICATIVE, 'Hubs are schematic. Odd geodesic frequencies give an uneven base; the dome is cut at the equator.'],
  schema: [
    ch('type', 'Type', 'Type', [['geodesic', 'Geodesic'], ['ribbed', 'Ribbed']]),
    len('diameter', 'Diameter', 'Size', 2000, 80000),
    cnt('frequency', 'Frequency', 'Geodesic', 1, 5, { when: { key: 'type', is: ['geodesic'] } }),
    cnt('ribs', 'Ribs', 'Ribbed', 4, 48, { when: { key: 'type', is: ['ribbed'] } }),
    cnt('rings', 'Rings', 'Ribbed', 1, 20, { when: { key: 'type', is: ['ribbed'] } }),
    len('rise', 'Rise', 'Ribbed', 500, 40000, { when: { key: 'type', is: ['ribbed'] } }),
    len('baseHeight', 'Base wall height', 'Size', 0, 6000),
    prof('strut', 'Strut section', 'Members'),
    bool('hubs', 'Show hubs', 'Members'),
    bool('cladding', 'Cladding panels', 'Cladding', { when: { key: 'type', is: ['geodesic'] } }),
    mat('material', 'Material', 'Finish'),
    mat('claddingMaterial', 'Cladding material', 'Finish', { when: { key: 'cladding', is: [true] } }),
  ],
  defaults: { type: 'geodesic', diameter: 12000, frequency: 3, ribs: 16, rings: 5, rise: 6000, baseHeight: 0, strut: PR.chs(60.3, 3.2), hubs: true, cladding: false, material: MAT.galv, claddingMaterial: MAT.skylight },
  problem: (r) => (r.n('diameter') > 0 ? null : 'Diameter must be greater than zero'),
  build(r, s): FamilyOutput {
    const R = r.n('diameter') / 2
    const strut = r.prof('strut')
    const lengths = new Set<number>()
    let struts = 0
    const member = (id: string, a: V3, b: V3) => {
      s.member(id, 'strut', a, b, strut, { cat: 'truss' })
      lengths.add(Math.round(dist(a, b)))
      struts++
    }
    let nodes: V3[] = []
    if (r.s('type') === 'geodesic') {
      const { pts, tris } = icosphere(Math.max(1, Math.min(5, r.i('frequency'))))
      const kept = tris.filter((t) => (pts[t[0]]![2] + pts[t[1]]![2] + pts[t[2]]![2]) / 3 >= -0.02)
      const used = new Set(kept.flat())
      const zmin = Math.min(...[...used].map((i) => pts[i]![2]))
      const P = (i: number): V3 => [pts[i]![0] * R, pts[i]![1] * R, (pts[i]![2] - zmin) * R + r.n('baseHeight')]
      const edges = new Set<string>()
      for (const [a, b, c] of kept)
        for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
          const k = p < q ? `${p}-${q}` : `${q}-${p}`
          if (edges.has(k)) continue
          edges.add(k)
          member(`e:${k}`, P(p), P(q))
        }
      nodes = [...used].map(P)
      if (r.b('cladding')) kept.forEach(([a, b, c], i) => plate(s, `clad:${i}`, P(a), P(b), P(c), 4, r.s('claddingMaterial') || MAT.skylight))
    } else {
      const m = Math.max(4, r.i('ribs'))
      const k = Math.max(1, r.i('rings'))
      const h = Math.min(r.n('rise'), R * 2)
      const Rs = (R * R + h * h) / (2 * h)
      const zc = h - Rs + r.n('baseHeight')
      const phiB = Math.asin(Math.min(1, R / Rs))
      const crown = Math.max(R * 0.08, 300)
      const phiC = Math.asin(Math.min(1, crown / Rs))
      const ring = (j: number) => phiB + ((phiC - phiB) * j) / k
      const P = (i: number, j: number): V3 => {
        const ph = ring(j)
        const th = (i / m) * Math.PI * 2
        const rr = Rs * Math.sin(ph)
        return [rr * Math.cos(th), rr * Math.sin(th), zc + Rs * Math.cos(ph)]
      }
      for (let i = 0; i < m; i++)
        for (let j = 0; j <= k; j++) {
          if (j < k) member(`rib:${i}:${j}`, P(i, j), P(i, j + 1))
          member(`ring:${i}:${j}`, P(i, j), P((i + 1) % m, j))
          nodes.push(P(i, j))
        }
    }
    if (r.b('hubs')) nodes.forEach((p, i) => s.cyl(`hub:${i}`, 'hub', add(p, [0, 0, -40]), add(p, [0, 0, 40]), Math.max(40, strut.d), { cat: 'connection-plate' }))
    if (r.n('baseHeight') > 0) s.member('stem', 'base wall', [0, 0, 0], [0, 0, r.n('baseHeight')], PR.chs(2 * R + 200, 150), { cat: 'wall-panel', mat: MAT.concrete })
    const top = Math.max(...nodes.map((p) => p[2]))
    return { metrics: { struts, nodes: nodes.length, strutLengths: lengths.size, diameter: 2 * R, height: top }, dims: [{ a: [-R, 0, 0], b: [R, 0, 0], side: -1 }, { a: [R, 0, 0], b: [R, 0, top], side: 1 }] }
  },
}

