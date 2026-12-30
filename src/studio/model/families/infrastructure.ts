/** Lattice towers, truss bridges and gantries, ground-mounted solar structures. */
import { MAT } from '../constants'
import { add, mul, toRad } from '../math'
import type { V2, V3 } from '../types'
import { basePlate, circle, ladder, PR, railingRun, stairFlight, stations, truss, trussShape, type RailingOpts, type Sink, type TrussType } from './blocks'
import { bool, ch, cnt, ang, INDICATIVE, len, mat, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue } from './types'

const rail: RailingOpts = { height: 1100, postSpacing: 1500, midRails: 1, infill: 'rails', barSpacing: 120, toePlate: true, top: PR.chs(42.4, 3.2), post: PR.chs(42.4, 3.2), rail: PR.chs(33.7, 3.2) }
const loop = (pts: V3[]) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]!] as [V3, V3])

/* --------------------------------------------------------- Lattice tower */
export const LATTICE_TOWER: FamilyDef = {
  id: 'lattice-tower',
  version: 1,
  label: 'Lattice tower',
  description: 'Square or triangular tapered lattice towers with X or K bracing, rest platforms, a ladder and a top platform, tank or cross-arms.',
  structureType: 'tower',
  category: 'column',
  features: ['bracing', 'ladder', 'cage', 'platforms', 'base-plates'],
  notes: [INDICATIVE, 'Wind, ice and equipment loads are not assessed. Antennas, conductors, insulators and earthing are not modelled.'],
  schema: [
    cnt('sides', 'Faces', 'Shape', 3, 4),
    len('height', 'Height', 'Shape', 3000, 150000),
    len('baseWidth', 'Base width', 'Shape', 500, 20000),
    len('topWidth', 'Top width', 'Shape', 300, 10000),
    cnt('panels', 'Panels', 'Shape', 2, 60),
    ch('bracing', 'Bracing', 'Shape', [['x', 'X bracing'], ['k', 'K (chevron) bracing']]),
    prof('leg', 'Leg section', 'Members'),
    prof('brace', 'Brace section', 'Members'),
    cnt('platforms', 'Rest platforms', 'Access', 0, 10),
    bool('ladder', 'Ladder with cage', 'Access'),
    ch('top', 'Top', 'Top', [['platform', 'Platform'], ['tank', 'Water tank'], ['crossarms', 'Cross-arms'], ['none', 'None']]),
    len('tankDiameter', 'Tank diameter', 'Top', 1000, 15000, { when: { key: 'top', is: ['tank'] } }),
    len('tankHeight', 'Tank height', 'Top', 1000, 12000, { when: { key: 'top', is: ['tank'] } }),
    len('armLength', 'Cross-arm length (each side)', 'Top', 500, 15000, { when: { key: 'top', is: ['crossarms'] } }),
    cnt('arms', 'Cross-arm levels', 'Top', 1, 4, { when: { key: 'top', is: ['crossarms'] } }),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { sides: 4, height: 30000, baseWidth: 4000, topWidth: 1500, panels: 12, bracing: 'x', leg: PR.ang(100, 8), brace: PR.ang(65, 6), platforms: 2, ladder: true, top: 'platform', tankDiameter: 4000, tankHeight: 3000, armLength: 4000, arms: 3, material: MAT.galv },
  problem: (r) => (r.n('height') > 0 && r.n('baseWidth') > 0 && r.n('topWidth') > 0 && r.i('panels') >= 2 ? null : 'Height, widths and panels must be set'),
  build(r, s): FamilyOutput {
    const H = r.n('height')
    const n = Math.max(2, r.i('panels'))
    const sides = r.i('sides') === 3 ? 3 : 4
    const wAt = (z: number) => r.n('baseWidth') + ((r.n('topWidth') - r.n('baseWidth')) * z) / H
    const corner = (i: number, z: number): V3 => {
      const w = wAt(z)
      if (sides === 4) {
        const c: V2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
        return [(c[i]![0] * w) / 2, (c[i]![1] * w) / 2, z]
      }
      const rr = w / Math.sqrt(3)
      const a = toRad(90 + i * 120)
      return [rr * Math.cos(a), rr * Math.sin(a), z]
    }
    const zs = Array.from({ length: n + 1 }, (_, k) => (H * k) / n)
    const leg = r.prof('leg')
    const br = r.prof('brace')
    let members = 0
    const m = (id: string, label: string, a: V3, b: V3, p: import('../types').Profile, cat: 'column' | 'bracing' = 'bracing') => {
      s.member(id, label, a, b, p, { cat })
      members++
    }
    for (let i = 0; i < sides; i++) {
      for (let k = 0; k < n; k++) m(`leg${i}:${k}`, `leg ${i + 1}`, corner(i, zs[k]! + (k === 0 ? 20 : 0)), corner(i, zs[k + 1]!), leg, 'column')
      const c = corner(i, 0)
      basePlate(s, `leg${i}:`, [c[0], c[1], 0], 400, 400, 25, { d: 24, len: 700 })
    }
    for (let k = 0; k < n; k++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        const a0 = corner(i, zs[k]!)
        const b0 = corner(j, zs[k]!)
        const a1 = corner(i, zs[k + 1]!)
        const b1 = corner(j, zs[k + 1]!)
        if (k > 0) m(`h${i}:${k}`, 'horizontal', a0, b0, br)
        if (r.s('bracing') === 'k') {
          const mid = mul(add(a1, b1), 0.5)
          m(`d${i}:${k}:a`, 'brace', a0, mid, br)
          m(`d${i}:${k}:b`, 'brace', b0, mid, br)
        } else {
          m(`d${i}:${k}:a`, 'brace', a0, b1, br)
          m(`d${i}:${k}:b`, 'brace', b0, a1, br)
        }
      }
    const deck = (id: string, z: number, grow = 0) => {
      const w = wAt(z) + grow
      s.box(`${id}deck`, 'platform deck', [0, 0, z + 4], [w, w, 8], { cat: 'platform', mat: MAT.grating })
      const h = w / 2
      loop([[-h, -h, z], [h, -h, z], [h, h, z], [-h, h, z]] as V3[]).forEach(([a, b], i) => railingRun(s, `${id}r${i}:`, a, b, { ...rail, skipStart: i > 0 }))
    }
    const np = r.i('platforms')
    for (let k = 1; k <= np; k++) deck(`rest${k}:`, Math.round((H * k) / (np + 1) / 100) * 100)
    if (r.b('ladder')) ladder(s, 'lad:', [0, -(wAt(0) / 2) - 250, 0], [0, -1, 0], { height: H, width: 450, rungSpacing: 300, extension: 1100, cage: true, cageStart: 2200, hoopSpacing: 900, cageDepth: 700, stile: PR.flat(65, 12), rung: PR.rod(20), hoop: PR.flat(50, 6) })
    const top = r.s('top')
    let height = H
    if (top === 'platform') deck('top:', H, 600)
    if (top === 'tank') {
      const D = r.n('tankDiameter')
      const th = r.n('tankHeight')
      s.box('tank:base', 'tank base frame', [0, 0, H + 100], [Math.max(D, wAt(H)) + 200, Math.max(D, wAt(H)) + 200, 200], { cat: 'beam' })
      s.cyl('tank:bottom', 'tank bottom', [0, 0, H + 200], [0, 0, H + 210], D / 2 + 20, { cat: 'plate' })
      s.member('tank:shell', 'tank shell', [0, 0, H + 210], [0, 0, H + 210 + th], PR.chs(D, 6), { cat: 'shell' })
      const hr = (D / 2) * Math.tan(toRad(15))
      s.loft('tank:roof', 'tank roof', [0, 0, H + 210 + th], circle(D / 2 + 20, 40), circle(80, 40), hr, { cat: 'shell', wall: 6, open: true })
      height = H + 210 + th + hr
    }
    if (top === 'crossarms') {
      const A = r.n('armLength')
      const na = Math.max(1, r.i('arms'))
      for (let k = 0; k < na; k++) {
        const z = H - k * Math.max(2500, H * 0.06)
        const w = wAt(z) / 2
        for (const sg of [-1, 1]) {
          m(`arm${k}:${sg}:a`, 'cross-arm', [sg * w, -w, z], [sg * (w + A), 0, z], br)
          m(`arm${k}:${sg}:b`, 'cross-arm', [sg * w, w, z], [sg * (w + A), 0, z], br)
          m(`arm${k}:${sg}:c`, 'cross-arm tie', [sg * w, 0, z + Math.min(1500, A * 0.4)], [sg * (w + A), 0, z], br)
        }
      }
    }
    return { metrics: { height, members, panels: n, baseWidth: r.n('baseWidth') }, dims: [{ a: [-r.n('baseWidth') / 2, -r.n('baseWidth') / 2, 0], b: [r.n('baseWidth') / 2, -r.n('baseWidth') / 2, 0], side: -1 }, { a: [r.n('baseWidth') / 2, -r.n('baseWidth') / 2, 0], b: [r.n('baseWidth') / 2, -r.n('baseWidth') / 2, H], side: 1 }] }
  },
  checks(r) {
    const ratio = r.n('height') / r.n('baseWidth')
    return ratio > 12 ? [{ id: 'slender', severity: 'warning', message: `Height is ${Math.round(ratio)} times the base width`, hint: 'Very slender towers are uncommon; not assessed here.' }] : []
  },
}

/* ----------------------------------------------------------- Truss bridge */
function stairTower(s: Sink, pre: string, x0: number, dir: 1 | -1, width: number, h: number, mat: string) {
  // Dog-leg stair beyond the bridge end: up away from the bridge, half landing, back to the arrival landing.
  const half = Math.max(2, Math.ceil(h / 2 / 175 - 1e-9))
  const riser = h / (2 * half)
  const g = 260
  const run = (half - 1) * g
  const w = width / 2 - 75
  const Ld = Math.max(1500, width)
  const xa = x0 + dir * 0
  const xLand = xa + dir * Ld
  const flight = { width: w, going: g, stringer: PR.chan(200, 75, 6, 9), tread: 8, treadMat: mat, rails: { left: false, right: true, opts: { ...rail, height: 1000, toePlate: false } } }
  stairFlight(s, `${pre}f1:`, [xLand, width * 0.25, 0], [dir, 0, 0], { ...flight, risers: half, riser })
  const xh = xLand + dir * run
  s.box(`${pre}half`, 'half landing', [xh + (dir * Ld) / 2, width / 2, h / 2 - 4], [Ld, width, 8], { cat: 'platform', mat })
  stairFlight(s, `${pre}f2:`, [xh, width * 0.75, h / 2], [-dir, 0, 0], { ...flight, risers: half, riser })
  s.box(`${pre}arr`, 'arrival landing', [xa + (dir * Ld) / 2, width / 2, h - 4], [Ld, width, 8], { cat: 'platform', mat })
  const xs = [xa, xLand, xh, xh + dir * Ld]
  for (const [i, x] of xs.entries()) for (const y of [0, width]) {
    const top = i < 2 ? h - 200 : h / 2 - 200
    s.member(`${pre}col${i}${y ? 'b' : 'a'}`, 'stair tower column', [x, y, 20], [x, y, top], PR.shs(150, 6), { cat: 'column' })
    basePlate(s, `${pre}col${i}${y ? 'b' : 'a'}:`, [x, y, 0], 300, 300, 20, { d: 20, len: 500 })
  }
  railingRun(s, `${pre}hr1:`, [xh + dir * Ld, 0, h / 2], [xh + dir * Ld, width, h / 2], rail)
}
export const TRUSS_BRIDGE: FamilyDef = {
  id: 'truss-bridge',
  version: 1,
  label: 'Truss bridge or gantry',
  description: 'Two planar trusses with cross girders, deck and bracing: foot-over bridges with stair towers, pipe bridges, conveyor galleries and sign gantries.',
  structureType: 'bridge',
  category: 'truss',
  features: ['stairs', 'handrails', 'decking', 'roof', 'bracing', 'base-plates'],
  notes: [INDICATIVE, 'Bridge loads, deflection, vibration and bearings are not assessed. Conveyors, pipes and signs are not modelled beyond simple panels.'],
  schema: [
    ch('type', 'Type', 'Type', [['footbridge', 'Foot-over bridge'], ['pipe-bridge', 'Pipe bridge'], ['gallery', 'Conveyor gallery'], ['gantry', 'Sign gantry']]),
    len('span', 'Span', 'Size', 4000, 80000),
    len('width', 'Width between trusses', 'Size', 800, 8000),
    len('depth', 'Truss depth', 'Size', 600, 8000),
    len('deckLevel', 'Clear height (bottom chord)', 'Size', 1000, 30000),
    ch('trussType', 'Web pattern', 'Truss', [['warren', 'Warren'], ['warren-v', 'Warren with verticals'], ['pratt', 'Pratt'], ['howe', 'Howe']]),
    ch('outline', 'Outline', 'Truss', [['parallel', 'Parallel chords'], ['bowstring', 'Bowstring (arched)']]),
    cnt('panels', 'Panels', 'Truss', 2, 60),
    prof('chord', 'Chord section', 'Members'),
    prof('web', 'Web section', 'Members'),
    ch('deck', 'Deck', 'Deck', [['chequer', 'Chequer plate'], ['grating', 'Grating'], ['none', 'None']]),
    ch('supports', 'Supports', 'Supports', [['stair-towers', 'Stair towers'], ['columns', 'Columns'], ['none', 'None']]),
    bool('roof', 'Roof cover', 'Cover'),
    ch('sides', 'Side cladding', 'Cover', [['none', 'None'], ['mesh', 'Mesh'], ['sheet', 'Sheet']]),
    len('signHeight', 'Sign panel height', 'Gantry', 500, 5000, { when: { key: 'type', is: ['gantry'] } }),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { type: 'footbridge', span: 20000, width: 2500, depth: 2500, deckLevel: 6000, trussType: 'warren-v', outline: 'parallel', panels: 8, chord: PR.shs(150, 6), web: PR.shs(100, 5), deck: 'chequer', supports: 'stair-towers', roof: true, sides: 'mesh', signHeight: 2000, material: MAT.steel },
  problem: (r) => (r.n('span') > 0 && r.n('width') > 0 && r.n('depth') > 0 && r.n('deckLevel') > 0 ? null : 'Span, width, depth and clear height must be greater than zero'),
  build(r, s): FamilyOutput {
    const L = r.n('span')
    const W = r.n('width')
    const d = r.n('depth')
    const z0 = r.n('deckLevel')
    const type = r.s('type')
    const bow = r.s('outline') === 'bowstring'
    const shape = trussShape(bow ? 'bowstring' : 'pratt', L, d, 0)
    const n = Math.max(2, Math.round(r.i('panels') / 2) * 2)
    let members = 0
    for (const [k, y] of [['A', 0], ['B', W]] as const) members += truss(s, `${k}:`, [0, y, z0], [1, 0, 0], { type: r.s('trussType') as TrussType, span: L, panels: n, top: bow ? shape.top : () => d, bottom: () => 0, chord: r.prof('chord'), web: r.prof('web'), endPosts: !bow }).members
    const xs = Array.from({ length: n + 1 }, (_, k) => (L * k) / n)
    const cg = PR.ib(200, 100, 5.5, 8)
    for (const [k, x] of xs.entries()) {
      s.member(`cg${k}`, `cross girder ${k + 1}`, [x, 0, z0], [x, W, z0], cg, { cat: 'beam' })
      if (!bow || (shape.top(x) > d * 0.85 && k > 0 && k < n)) s.member(`tt${k}`, 'top tie', [x, 0, z0 + (bow ? shape.top(x) : d)], [x, W, z0 + (bow ? shape.top(x) : d)], PR.shs(100, 5), { cat: 'bracing' })
    }
    for (let k = 0; k < n; k++) {
      s.member(`lb${k}a`, 'bottom bracing', [xs[k]!, 0, z0], [xs[k + 1]!, W, z0], PR.ang(75, 6), { cat: 'bracing' })
      s.member(`lb${k}b`, 'bottom bracing', [xs[k]!, W, z0], [xs[k + 1]!, 0, z0], PR.ang(75, 6), { cat: 'bracing' })
    }
    const deckMat = r.s('deck') === 'grating' ? MAT.grating : MAT.checker
    if (r.s('deck') !== 'none' && type !== 'pipe-bridge') s.box('deck', 'deck', [L / 2, W / 2, z0 + cg.d / 2 + 4], [L, W - 100, 8], { cat: 'walkway', mat: deckMat })
    if (type === 'footbridge') for (const [k, y] of [['A', 150], ['B', W - 150]] as const) railingRun(s, `hr${k}:`, [0, y, z0 + cg.d / 2 + 8], [L, y, z0 + cg.d / 2 + 8], { ...rail, height: 1000, toePlate: false })
    if (r.b('roof') && type !== 'gantry') s.box('roof', 'roof cover', [L / 2, W / 2, z0 + (bow ? shape.top(L / 2) : d) + 300], [L + 600, W + 800, 4], { cat: 'roof-sheet', mat: MAT.roof })
    const sides = r.s('sides')
    if (sides !== 'none' && type !== 'gantry') for (const [k, y] of [['A', -60], ['B', W + 60]] as const) s.box(`side${k}`, `${sides} side`, [L / 2, y, z0 + d / 2], [L, 3, d - 200], { cat: 'infill', mat: sides === 'mesh' ? MAT.mesh : MAT.wall })
    if (type === 'gantry') s.box('sign', 'sign panel', [L / 2, -250, z0 + d / 2], [Math.min(L * 0.6, 12000), 100, Math.min(r.n('signHeight'), d + 1000)], { cat: 'infill', mat: MAT.alu })
    const sup = r.s('supports')
    if (sup === 'columns') for (const [k, x] of [['A', 0], ['B', L]] as const) {
      for (const y of [0, W]) {
        s.member(`col${k}${y ? 2 : 1}`, `column ${k}${y ? 2 : 1}`, [x, y, 20], [x, y, z0 - cg.d / 2], PR.ib(300, 300, 10, 15), { cat: 'column' })
        basePlate(s, `col${k}${y ? 2 : 1}:`, [x, y, 0], 500, 500, 25, { d: 24, len: 600 })
      }
      s.member(`portal${k}a`, 'end bracing', [x, 0, 300], [x, W, z0 - cg.d], PR.ang(90, 8), { cat: 'bracing' })
      s.member(`portal${k}b`, 'end bracing', [x, W, 300], [x, 0, z0 - cg.d], PR.ang(90, 8), { cat: 'bracing' })
    }
    if (sup === 'stair-towers') {
      stairTower(s, 'twA:', 0, -1, W, z0 + cg.d / 2 + 8, deckMat)
      stairTower(s, 'twB:', L, 1, W, z0 + cg.d / 2 + 8, deckMat)
    }
    return { metrics: { span: L, width: W, clearHeight: z0, members }, dims: [{ a: [0, 0, z0], b: [L, 0, z0], side: 1 }, { a: [0, 0, 0], b: [0, 0, z0], side: -1 }] }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    if (r.n('span') / r.n('depth') > 15) issues.push({ id: 'shallow', severity: 'warning', message: `Span to depth ratio is ${Math.round(r.n('span') / r.n('depth'))}`, hint: 'Truss bridges are usually deeper; not assessed here.' })
    if (r.s('type') === 'footbridge' && r.n('width') < 1500) issues.push({ id: 'narrow', severity: 'info', message: 'Walkway width under 1.5 m' })
    return issues
  },
}

/* ---------------------------------------------------------------- Solar */
export const SOLAR_MOUNT: FamilyDef = {
  id: 'solar-mount',
  version: 1,
  label: 'Solar mounting structure',
  description: 'Ground-mounted module tables in rows: posts, rafters, rails and module panels at a set tilt and clearance.',
  structureType: 'solar',
  category: 'column',
  features: ['tilt', 'bracing'],
  notes: [INDICATIVE, 'Modules are shown as panels of the size entered; their electrical data and the array output are not computed. Wind and pile design are not assessed.'],
  schema: [
    cnt('rows', 'Rows', 'Layout', 1, 50),
    cnt('tables', 'Tables per row', 'Layout', 1, 50),
    cnt('modulesAcross', 'Modules across a table', 'Layout', 1, 60),
    cnt('modulesUp', 'Modules up the slope', 'Layout', 1, 6),
    ch('orientation', 'Module orientation', 'Modules', [['portrait', 'Portrait'], ['landscape', 'Landscape']]),
    len('moduleLength', 'Module length', 'Modules', 800, 3000),
    len('moduleWidth', 'Module width', 'Modules', 500, 1500),
    ang('tilt', 'Tilt', 'Layout', 0, 45),
    len('clearance', 'Lowest edge above ground', 'Layout', 200, 4000),
    len('rowPitch', 'Row pitch', 'Layout', 2000, 20000),
    ch('postType', 'Posts', 'Structure', [['single', 'Single post'], ['double', 'Front and rear posts']]),
    len('postSpacing', 'Post spacing', 'Structure', 1000, 6000),
    prof('post', 'Post section', 'Structure'),
    prof('rafter', 'Rafter section', 'Structure'),
    prof('rail', 'Rail section', 'Structure'),
    mat('material', 'Structure material', 'Finish'),
    mat('moduleMaterial', 'Module material', 'Finish'),
  ],
  defaults: { rows: 2, tables: 2, modulesAcross: 10, modulesUp: 2, orientation: 'portrait', moduleLength: 2278, moduleWidth: 1134, tilt: 20, clearance: 800, rowPitch: 7000, postType: 'double', postSpacing: 3500, post: PR.chan(100, 50, 3), rafter: PR.chan(100, 50, 3), rail: PR.chan(60, 40, 2), material: MAT.galv, moduleMaterial: MAT.solar },
  problem: (r) => (r.i('rows') >= 1 && r.i('tables') >= 1 && r.i('modulesAcross') >= 1 && r.i('modulesUp') >= 1 && r.n('moduleLength') > 0 && r.n('moduleWidth') > 0 ? null : 'Rows, tables and module counts must be at least one'),
  build(r, s): FamilyOutput {
    const portrait = r.s('orientation') === 'portrait'
    const a = portrait ? r.n('moduleWidth') : r.n('moduleLength')
    const b = portrait ? r.n('moduleLength') : r.n('moduleWidth')
    const gap = 20
    const nx = r.i('modulesAcross')
    const ny = r.i('modulesUp')
    const Lt = nx * (a + gap)
    const Ls = ny * (b + gap)
    const th = toRad(r.n('tilt'))
    const c = Math.cos(th)
    const sn = Math.sin(th)
    const z0 = r.n('clearance')
    const raf = r.prof('rafter')
    const rl = r.prof('rail')
    const post = r.prof('post')
    let modules = 0
    for (let row = 0; row < r.i('rows'); row++)
      for (let t = 0; t < r.i('tables'); t++) {
        const pre = `R${row + 1}T${t + 1}:`
        const x0 = t * (Lt + 600)
        const y0 = row * r.n('rowPitch')
        const at = (u: number, off = 0): V3 => [0, y0 + u * c - off * sn, z0 + u * sn + off * c]
        for (const [k, x] of stations(Lt, r.n('postSpacing')).entries()) {
          const X = x0 + x
          const offR = -(rl.d + raf.d / 2)
          const p0 = at(0, offR)
          const p1 = at(Ls, offR)
          s.member(`${pre}raf${k}`, 'rafter', [X, p0[1], p0[2]], [X, p1[1], p1[2]], raf, { cat: 'rafter' })
          const ups = r.s('postType') === 'double' ? [0.15, 0.85] : [0.5]
          for (const [j, f] of ups.entries()) {
            const q = at(Ls * f, offR - raf.d / 2)
            s.member(`${pre}post${k}${j}`, 'post', [X, q[1], -800], [X, q[1], q[2]], post, { cat: 'column' })
          }
          if (ups.length === 2) {
            const qa = at(Ls * 0.15, offR - raf.d / 2)
            const qb = at(Ls * 0.85, offR - raf.d / 2)
            s.member(`${pre}brace${k}`, 'rear brace', [X, qb[1], 300], [X, qa[1], qa[2] - 100], PR.chan(60, 40, 2), { cat: 'bracing' })
          }
        }
        for (let j = 0; j < ny; j++)
          for (const f of [0.25, 0.75]) {
            const u = j * (b + gap) + f * b
            const p = at(u, -rl.d / 2)
            s.member(`${pre}rail${j}${f === 0.25 ? 'a' : 'b'}`, 'rail', [x0 - 50, p[1], p[2]], [x0 + Lt + 50, p[1], p[2]], rl, { cat: 'purlin', roll: r.n('tilt') })
          }
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < ny; j++) {
            const p = at(j * (b + gap) + b / 2, 20)
            s.box(`${pre}m${i}.${j}`, 'module', [x0 + i * (a + gap) + a / 2, p[1], p[2]], [a, b, 35], { cat: 'skylight', mat: r.s('moduleMaterial') || MAT.solar, rot: [r.n('tilt'), 0, 0] })
            modules++
          }
      }
    return { metrics: { modules, tables: r.i('rows') * r.i('tables'), tilt: r.n('tilt'), tableLength: Lt }, dims: [{ a: [0, 0, 0], b: [Lt, 0, 0], side: -1 }, { a: [0, 0, 0], b: [0, Ls * c, 0], side: -1 }] }
  },
  checks(r) {
    const portrait = r.s('orientation') === 'portrait'
    const slope = r.i('modulesUp') * (portrait ? r.n('moduleLength') : r.n('moduleWidth'))
    const shade = slope * Math.cos(toRad(r.n('tilt'))) + slope * Math.sin(toRad(r.n('tilt'))) * 1.5
    return r.n('rowPitch') < shade ? [{ id: 'pitch', severity: 'info', message: 'Rows are close together for the tilt', hint: 'Rows may shade each other; spacing is not optimised here.' }] : []
  },
}
