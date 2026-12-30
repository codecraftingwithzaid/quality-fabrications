/** Small fabrication: tables, stands, trolleys and skids; enclosures and cabins; brackets; gates, grilles and panels. */
import { MAT } from '../constants'
import { toDeg } from '../math'
import type { V2, V3 } from '../types'
import { basePlate, PR, stations, type Sink } from './blocks'
import { bool, ch, cnt, INDICATIVE, len, mat, num, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue } from './types'

/* ----------------------------------------------------------- Table frame */
export const TABLE_FRAME: FamilyDef = {
  id: 'table-frame',
  version: 1,
  label: 'Table, stand, trolley or skid',
  description: 'Welded leg frames for work tables, benches, machine stands and trolleys, and base skids for equipment.',
  structureType: 'furniture',
  category: 'custom',
  features: ['legs', 'shelves', 'castors', 'bracing'],
  sheetViews: ['top', 'front', 'left', 'section'],
  notes: [INDICATIVE, 'Holes, slots, welds and fixings are not modelled. Castors and levelling feet are schematic, not selected products.'],
  schema: [
    len('length', 'Length', 'Size', 300, 12000),
    len('width', 'Width', 'Size', 300, 4000),
    len('height', 'Height to top', 'Size', 150, 3000),
    ch('legs', 'Legs', 'Frame', [['4', '4 legs'], ['6', '6 legs'], ['none', 'None (base skid)']]),
    prof('legProfile', 'Leg section', 'Frame', { when: { key: 'legs', is: ['4', '6'] } }),
    prof('frameProfile', 'Frame section', 'Frame'),
    prof('skidBeam', 'Skid beam section', 'Frame', { when: { key: 'legs', is: ['none'] } }),
    ch('top', 'Top', 'Top', [['plate', 'Steel plate'], ['grating', 'Grating'], ['timber', 'Timber'], ['none', 'Open frame']]),
    len('topThickness', 'Top thickness', 'Top', 2, 100, { when: { key: 'top', is: ['plate', 'grating', 'timber'] } }),
    cnt('shelves', 'Shelves', 'Shelves', 0, 6, { when: { key: 'legs', is: ['4', '6'] } }),
    len('shelfHeight', 'Lowest shelf height', 'Shelves', 100, 2000, { when: { key: 'legs', is: ['4', '6'] } }),
    ch('bracing', 'Bracing', 'Frame', [['none', 'None'], ['sides', 'End frames'], ['x', 'Cross bracing all round']], { when: { key: 'legs', is: ['4', '6'] } }),
    bool('castors', 'Castors', 'Options', { when: { key: 'legs', is: ['4', '6'] } }),
    len('castorDiameter', 'Castor wheel diameter', 'Options', 50, 300, { when: { key: 'castors', is: [true] } }),
    bool('handle', 'Push handle', 'Options', { when: { key: 'castors', is: [true] } }),
    bool('feet', 'Foot plates', 'Options', { when: { key: 'castors', is: [false] } }),
    bool('lugs', 'Lifting lugs', 'Options', { when: { key: 'legs', is: ['none'] } }),
    bool('dripTray', 'Drip tray rim', 'Options', { when: { key: 'legs', is: ['none'] } }),
    mat('material', 'Frame material', 'Finish'),
    mat('topMaterial', 'Top material', 'Finish'),
  ],
  defaults: { length: 1800, width: 900, height: 900, legs: '4', legProfile: PR.shs(50, 3), frameProfile: PR.rhs(25, 50, 3), skidBeam: PR.ib(150, 75, 5, 7), top: 'plate', topThickness: 10, shelves: 1, shelfHeight: 250, bracing: 'none', castors: false, castorDiameter: 125, handle: false, feet: true, lugs: true, dripTray: false, material: MAT.steel, topMaterial: MAT.steel },
  problem(r) {
    if (!(r.n('length') > 0 && r.n('width') > 0 && r.n('height') > 0)) return 'Length, width and height must be greater than zero'
    if (r.s('legs') !== 'none' && r.n('height') < r.prof('frameProfile').d + r.n('topThickness') + (r.b('castors') ? r.n('castorDiameter') + 60 : 0) + 50) return 'Height is too low for the frame, top and castors'
    return null
  },
  build(r, s): FamilyOutput {
    const L = r.n('length')
    const W = r.n('width')
    const H = r.n('height')
    const topT = r.s('top') === 'none' ? 0 : r.n('topThickness')
    const topMat = r.s('topMaterial') || (r.s('top') === 'grating' ? MAT.grating : r.s('top') === 'timber' ? MAT.timber : MAT.steel)
    const fr = r.prof('frameProfile')
    if (r.s('legs') === 'none') {
      const sb = r.prof('skidBeam')
      for (const [k, y] of [['A', -W / 2 + sb.b / 2], ['B', W / 2 - sb.b / 2]] as const) s.member(`beam${k}`, `skid beam ${k}`, [-L / 2, y, sb.d / 2], [L / 2, y, sb.d / 2], sb, { cat: 'beam' })
      stations(L - sb.b, 1000).forEach((x, i) => s.member(`cross${i}`, `cross member ${i + 1}`, [-L / 2 + sb.b / 2 + x, -W / 2 + sb.b, sb.d - fr.d / 2], [-L / 2 + sb.b / 2 + x, W / 2 - sb.b, sb.d - fr.d / 2], fr, { cat: 'beam' }))
      if (topT) s.box('deck', 'deck plate', [0, 0, sb.d + topT / 2], [L, W, topT], { cat: 'plate', mat: topMat })
      if (r.b('dripTray')) for (const [k, c, sz] of [['f', [0, -W / 2 + 3, sb.d + topT + 50], [L, 6, 100]], ['b', [0, W / 2 - 3, sb.d + topT + 50], [L, 6, 100]], ['l', [-L / 2 + 3, 0, sb.d + topT + 50], [6, W, 100]], ['r', [L / 2 - 3, 0, sb.d + topT + 50], [6, W, 100]]] as [string, V3, V3][]) s.box(`rim${k}`, 'drip tray rim', c, sz, { cat: 'plate' })
      if (r.b('lugs')) for (const [i, [x, y]] of ([[-L / 2 + 150, -W / 2], [L / 2 - 150, -W / 2], [-L / 2 + 150, W / 2], [L / 2 - 150, W / 2]] as V2[]).entries()) s.prism(`lug${i}`, `lifting lug ${i + 1}`, [x, y + (y < 0 ? 10 : -10), sb.d], [[-60, 0], [60, 0], [30, 90], [-30, 90]], 20, { cat: 'plate', rot: [90, 0, 0] })
      return { metrics: { length: L, width: W, height: sb.d + topT, area: (L * W) / 1e6 }, dims: [{ a: [-L / 2, -W / 2, 0], b: [L / 2, -W / 2, 0], side: -1 }] }
    }
    const lp = r.prof('legProfile')
    const castor = r.b('castors')
    const cd = r.n('castorDiameter')
    const footZ = castor ? cd + 40 : r.b('feet') ? 8 : 0
    const ex = L / 2 - lp.b / 2
    const ey = W / 2 - lp.d / 2
    const legXs = r.s('legs') === '6' ? [-ex, 0, ex] : [-ex, ex]
    const legTop = H - topT
    legXs.forEach((x, i) => [-ey, ey].forEach((y, j) => {
      const id = `leg${i}${j}`
      s.member(id, `leg ${i * 2 + j + 1}`, [x, y, footZ], [x, y, legTop], lp, { cat: 'column' })
      if (castor) {
        s.box(`${id}:cp`, 'castor plate', [x, y, footZ - 4], [lp.b + 40, lp.d + 40, 8], { cat: 'accessory' })
        s.box(`${id}:fork`, 'castor fork', [x, y, cd / 2 + 20], [cd * 0.6, 50, cd * 0.7], { cat: 'accessory' })
        s.cyl(`${id}:wheel`, 'castor wheel', [x, y - 18, cd / 2], [x, y + 18, cd / 2], cd / 2, { cat: 'accessory', mat: MAT.rubber })
      } else if (r.b('feet')) s.box(`${id}:foot`, 'foot plate', [x, y, 4], [lp.b + 40, lp.d + 40, 8], { cat: 'base-plate' })
    }))
    const ring = (pre: string, z: number, label: string) => {
      s.member(`${pre}f`, `${label} front`, [-ex, -ey, z], [ex, -ey, z], fr, { cat: 'beam' })
      s.member(`${pre}b`, `${label} back`, [-ex, ey, z], [ex, ey, z], fr, { cat: 'beam' })
      s.member(`${pre}l`, `${label} end`, [-ex, -ey, z], [-ex, ey, z], fr, { cat: 'beam' })
      s.member(`${pre}r`, `${label} end`, [ex, -ey, z], [ex, ey, z], fr, { cat: 'beam' })
      stations(2 * ex, 700).slice(1, -1).forEach((x, i) => s.member(`${pre}c${i}`, `${label} cross member`, [-ex + x, -ey, z], [-ex + x, ey, z], fr, { cat: 'beam' }))
    }
    ring('top:', legTop - fr.d / 2, 'top frame')
    if (topT) s.box('top', 'top', [0, 0, H - topT / 2], [L, W, topT], { cat: 'plate', mat: topMat })
    const n = r.i('shelves')
    const z0 = Math.max(footZ + fr.d, r.n('shelfHeight'))
    for (let k = 0; k < n; k++) {
      const z = n === 1 ? z0 : z0 + ((legTop - 300 - z0) * k) / Math.max(1, n - 1)
      if (z > legTop - 200) break
      ring(`sh${k}:`, z - fr.d / 2, `shelf ${k + 1} frame`)
      s.box(`sh${k}:plate`, `shelf ${k + 1}`, [0, 0, z + 2], [2 * ex, 2 * ey, 4], { cat: 'plate', mat: topMat })
    }
    const br = r.s('bracing')
    if (br !== 'none') {
      const zb = footZ + 80
      const zt = legTop - fr.d - 40
      for (const x of [-ex, ex]) {
        s.member(`brE${x < 0 ? 'l' : 'r'}a`, 'end bracing', [x, -ey, zb], [x, ey, zt], PR.flat(40, 6), { cat: 'bracing' })
        if (br === 'x') s.member(`brE${x < 0 ? 'l' : 'r'}b`, 'end bracing', [x, ey, zb], [x, -ey, zt], PR.flat(40, 6), { cat: 'bracing' })
      }
      if (br === 'x') for (const y of [-ey, ey]) {
        s.member(`brS${y < 0 ? 'f' : 'b'}a`, 'side bracing', [-ex, y, zb], [ex, y, zt], PR.flat(40, 6), { cat: 'bracing' })
        s.member(`brS${y < 0 ? 'f' : 'b'}b`, 'side bracing', [ex, y, zb], [-ex, y, zt], PR.flat(40, 6), { cat: 'bracing' })
      }
    }
    if (castor && r.b('handle')) {
      const hp = PR.chs(26.9, 2.6)
      for (const y of [-ey, ey]) s.member(`handle${y < 0 ? 'a' : 'b'}`, 'handle upright', [-ex, y, legTop], [-ex - 80, y, legTop + 850], hp, { cat: 'accessory' })
      s.member('handleBar', 'handle bar', [-ex - 80, -ey, legTop + 850], [-ex - 80, ey, legTop + 850], hp, { cat: 'accessory' })
    }
    return { metrics: { length: L, width: W, height: H, area: (L * W) / 1e6, legs: legXs.length * 2 }, dims: [{ a: [-L / 2, -W / 2, 0], b: [L / 2, -W / 2, 0], side: -1 }, { a: [L / 2, -W / 2, 0], b: [L / 2, -W / 2, H], side: 1 }] }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    const span = r.n('length') / (r.s('legs') === '6' ? 2 : 1)
    if (r.s('legs') !== 'none' && span > 2500) issues.push({ id: 'span', severity: 'warning', message: `The top frame spans ${Math.round(span)} mm between legs`, hint: 'Consider six legs or a deeper frame section.' })
    if (r.b('castors') && r.n('height') / Math.min(r.n('length'), r.n('width')) > 2.5) issues.push({ id: 'tall', severity: 'warning', message: 'A tall, narrow trolley may tip when pushed', hint: 'Widen the base or lower the height.' })
    return issues
  },
}

/* ------------------------------------------------------------- Enclosure */
export const ENCLOSURE: FamilyDef = {
  id: 'enclosure',
  version: 1,
  label: 'Enclosure, cabinet or cabin',
  description: 'Sheet-metal cabinets and panel enclosures, framed kiosks, cabins and container modules, with doors, windows, louvres and stacking.',
  structureType: 'enclosure',
  category: 'plate',
  features: ['doors', 'louvres', 'glazing', 'stacking'],
  notes: [INDICATIVE, 'Hinges, locks, seals, gland plates and internal fittings are not modelled.'],
  schema: [
    len('width', 'Width (X)', 'Size', 200, 15000),
    len('depth', 'Depth (Y)', 'Size', 100, 6000),
    len('height', 'Height', 'Size', 200, 4000),
    ch('construction', 'Construction', 'Construction', [['sheet', 'Folded sheet'], ['framed', 'Framed with panels']]),
    len('sheet', 'Panel thickness', 'Construction', 1, 100),
    prof('frame', 'Frame section', 'Construction', { when: { key: 'construction', is: ['framed'] } }),
    cnt('doors', 'Doors on the front', 'Openings', 0, 6),
    cnt('windows', 'Windows on each side', 'Openings', 0, 4),
    bool('louvres', 'Louvres on the sides', 'Openings'),
    len('plinth', 'Plinth height', 'Base', 0, 300),
    ch('roof', 'Roof', 'Roof', [['flat', 'Flat'], ['slope', 'Single slope'], ['none', 'None']]),
    len('overhang', 'Roof overhang', 'Roof', 0, 1000, { when: { key: 'roof', is: ['flat', 'slope'] } }),
    cnt('units', 'Modules side by side', 'Modules', 1, 10),
    cnt('levels', 'Levels', 'Modules', 1, 4),
    mat('material', 'Frame material', 'Finish'),
    mat('panelMaterial', 'Panel material', 'Finish'),
  ],
  defaults: { width: 1200, depth: 600, height: 2000, construction: 'sheet', sheet: 2, frame: PR.shs(40, 3), doors: 2, windows: 0, louvres: true, plinth: 100, roof: 'flat', overhang: 20, units: 1, levels: 1, material: MAT.steel, panelMaterial: MAT.steel },
  problem: (r) => (r.n('width') > 0 && r.n('depth') > 0 && r.n('height') > 0 && r.n('sheet') > 0 ? null : 'Width, depth, height and panel thickness must be greater than zero'),
  build(r, s): FamilyOutput {
    const Wd = r.n('width')
    const D = r.n('depth')
    const H = r.n('height')
    const t = r.n('sheet')
    const pm = r.s('panelMaterial') || MAT.steel
    const framed = r.s('construction') === 'framed'
    const fr = r.prof('frame')
    const plinth = r.n('plinth')
    const units = Math.max(1, r.i('units'))
    const levels = Math.max(1, r.i('levels'))
    const roofT = r.s('roof') === 'none' ? 0 : Math.max(t, 3)
    const modH = plinth + H + roofT
    let doors = 0
    for (let lv = 0; lv < levels; lv++)
      for (let u = 0; u < units; u++) {
        const pre = units * levels > 1 ? `m${lv + 1}.${u + 1}:` : ''
        const x0 = u * Wd
        const z0 = lv * modH + plinth
        const cx = x0 + Wd / 2
        if (plinth > 0 && lv === 0) s.box(`${pre}plinth`, 'plinth', [cx, D / 2, plinth / 2], [Wd - 40, D - 40, plinth], { cat: 'base-plate' })
        if (framed) {
          const c: V2[] = [[x0 + fr.b / 2, fr.d / 2], [x0 + Wd - fr.b / 2, fr.d / 2], [x0 + Wd - fr.b / 2, D - fr.d / 2], [x0 + fr.b / 2, D - fr.d / 2]]
          c.forEach(([x, y], i) => s.member(`${pre}post${i}`, `corner post ${i + 1}`, [x, y, z0], [x, y, z0 + H], fr, { cat: 'column' }))
          for (const [k, z] of [['b', z0 + fr.d / 2], ['t', z0 + H - fr.d / 2]] as const)
            c.forEach((p, i) => {
              const q = c[(i + 1) % 4]!
              s.member(`${pre}rail${k}${i}`, k === 'b' ? 'bottom rail' : 'top rail', [p[0], p[1], z], [q[0], q[1], z], fr, { cat: 'beam' })
            })
        }
        const inset = framed ? fr.d / 2 : 0
        const zc = z0 + H / 2
        const nd = Math.max(0, r.i('doors'))
        if (nd > 0) {
          const dw = (Wd - 2 * inset) / nd
          for (let k = 0; k < nd; k++) {
            s.box(`${pre}door${k}`, `door ${k + 1}`, [x0 + inset + (k + 0.5) * dw, inset - t / 2, zc], [dw - 4, t, H - 2 * inset - 4], { cat: 'door', mat: pm })
            s.box(`${pre}handle${k}`, `door handle ${k + 1}`, [x0 + inset + (k + 0.5) * dw + (k % 2 ? -1 : 1) * (dw / 2 - 60), inset - t - 15, zc], [20, 30, 140], { cat: 'accessory' })
            doors++
          }
        } else s.box(`${pre}front`, 'front panel', [cx, inset - t / 2, zc], [Wd - 2 * inset, t, H - 2 * inset], { cat: 'plate', mat: pm })
        s.box(`${pre}back`, 'back panel', [cx, D - inset + t / 2, zc], [Wd - 2 * inset, t, H - 2 * inset], { cat: 'plate', mat: pm })
        for (const [k, x] of [['l', x0 + inset - t / 2], ['r', x0 + Wd - inset + t / 2]] as const) {
          s.box(`${pre}side${k}`, 'side panel', [x, D / 2, zc], [t, D - 2 * inset, H - 2 * inset], { cat: 'plate', mat: pm })
          const nw = r.i('windows')
          for (let w = 0; w < nw; w++) s.box(`${pre}win${k}${w}`, `window ${w + 1}`, [x + (k === 'l' ? -t : t), (D * (w + 1)) / (nw + 1), z0 + H * 0.6], [8, Math.min(1200, (D / (nw + 1)) * 0.7), Math.min(900, H * 0.35)], { cat: 'window', mat: MAT.glass })
          if (r.b('louvres')) {
            const lh = Math.min(400, H * 0.25)
            for (let b = 0; b < 5; b++) s.box(`${pre}louv${k}${b}`, 'louvre blade', [x + (k === 'l' ? -t - 6 : t + 6), D / 2, z0 + 120 + (b * lh) / 5], [4, Math.min(600, D * 0.6), lh / 5], { cat: 'louver', rot: [k === 'l' ? 0 : 0, k === 'l' ? 35 : -35, 0] })
          }
        }
        if (roofT) {
          const ov = r.n('overhang')
          if (r.s('roof') === 'slope') {
            const ang = toDeg(Math.atan2(Math.min(300, D * 0.1), D))
            s.box(`${pre}roof`, 'roof', [cx, D / 2, z0 + H + roofT / 2 + Math.min(300, D * 0.1) / 2], [Wd + 2 * ov, Math.hypot(D, Math.min(300, D * 0.1)) + 2 * ov, roofT], { cat: 'roof-sheet', mat: pm, rot: [-ang, 0, 0] })
          } else s.box(`${pre}roof`, 'roof', [cx, D / 2, z0 + H + roofT / 2], [Wd + 2 * ov, D + 2 * ov, roofT], { cat: 'roof-sheet', mat: pm })
        }
      }
    return { metrics: { width: units * Wd, depth: D, height: levels * modH, volume: (units * levels * Wd * D * H) / 1e9, doors, modules: units * levels }, dims: [{ a: [0, 0, 0], b: [units * Wd, 0, 0], side: -1 }, { a: [units * Wd, 0, 0], b: [units * Wd, 0, levels * modH], side: 1 }] }
  },
}

/* --------------------------------------------------------------- Bracket */
export const BRACKET: FamilyDef = {
  id: 'bracket',
  version: 1,
  label: 'Bracket, stand or column base',
  description: 'Wall brackets with gussets, pipe support stands and columns with base plate, stiffeners and anchor bolts.',
  structureType: 'bracket',
  category: 'plate',
  features: ['base-plates'],
  sheetViews: ['front', 'left', 'top', 'section'],
  notes: [INDICATIVE, 'Bolt holes, welds and grout details are not modelled. Anchor bolt sizes are indicative.'],
  schema: [
    ch('type', 'Type', 'Type', [['wall-bracket', 'Wall bracket'], ['pipe-stand', 'Pipe support stand'], ['column-base', 'Column with base plate']]),
    len('arm', 'Arm projection', 'Size', 100, 2000, { when: { key: 'type', is: ['wall-bracket'] } }),
    len('height', 'Height', 'Size', 100, 12000),
    len('width', 'Plate width', 'Size', 50, 1000, { when: { key: 'type', is: ['wall-bracket'] } }),
    len('thickness', 'Plate thickness', 'Size', 4, 60),
    bool('gusset', 'Gusset or stiffeners', 'Size'),
    len('pipeDiameter', 'Pipe diameter supported', 'Size', 20, 1200, { when: { key: 'type', is: ['pipe-stand'] } }),
    prof('post', 'Post or column section', 'Members', { when: { key: 'type', is: ['pipe-stand', 'column-base'] } }),
    len('baseLength', 'Base plate length', 'Base', 100, 1500, { when: { key: 'type', is: ['pipe-stand', 'column-base'] } }),
    len('baseWidth', 'Base plate width', 'Base', 100, 1500, { when: { key: 'type', is: ['pipe-stand', 'column-base'] } }),
    len('boltDiameter', 'Anchor bolt diameter', 'Base', 10, 64, { when: { key: 'type', is: ['pipe-stand', 'column-base'] } }),
    len('boltLength', 'Anchor bolt length', 'Base', 100, 1500, { when: { key: 'type', is: ['pipe-stand', 'column-base'] } }),
    bool('capPlate', 'Cap plate', 'Members', { when: { key: 'type', is: ['column-base'] } }),
    len('grout', 'Grout thickness', 'Base', 0, 100, { when: { key: 'type', is: ['column-base'] } }),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { type: 'wall-bracket', arm: 450, height: 300, width: 100, thickness: 10, gusset: true, pipeDiameter: 150, post: PR.ib(300, 150, 7, 10), baseLength: 400, baseWidth: 300, boltDiameter: 20, boltLength: 500, capPlate: true, grout: 40, material: MAT.steel },
  problem(r) {
    if (!(r.n('height') > 0 && r.n('thickness') > 0)) return 'Height and thickness must be greater than zero'
    const t = r.s('type')
    if (t === 'wall-bracket' && !(r.n('arm') > 0 && r.n('width') > 0)) return 'Arm and plate width must be greater than zero'
    if (t !== 'wall-bracket' && !(r.n('baseLength') > 0 && r.n('baseWidth') > 0)) return 'Base plate size must be greater than zero'
    if (t === 'pipe-stand' && !(r.n('pipeDiameter') > 0)) return 'Pipe diameter must be greater than zero'
    return null
  },
  build(r, s: Sink): FamilyOutput {
    const t = r.n('thickness')
    const type = r.s('type')
    if (type === 'wall-bracket') {
      const a = r.n('arm')
      const h = r.n('height')
      const w = r.n('width')
      s.box('back', 'back plate', [t / 2, 0, h / 2], [t, w, h], {})
      s.box('arm', 'arm plate', [a / 2, 0, h - t / 2], [a, w, t], {})
      if (r.b('gusset')) s.prism('gusset', 'gusset', [0, t / 2, 0], [[t, h * 0.15], [t, h - t], [a * 0.85, h - t]], t, { rot: [90, 0, 0] })
      for (const z of [h * 0.2, h * 0.75]) s.cyl(`bolt${Math.round(z)}`, 'fixing bolt', [-60, 0, z], [t + 15, 0, z], 8, { cat: 'anchor-bolt', mat: MAT.galv })
      return { metrics: { arm: a, height: h }, attached: true, dims: [{ a: [0, -w / 2, h], b: [a, -w / 2, h], side: 1 }, { a: [0, -w / 2, 0], b: [0, -w / 2, h], side: -1 }] }
    }
    const post = r.prof('post')
    const bl = r.n('baseLength')
    const bw = r.n('baseWidth')
    const bolts = { d: r.n('boltDiameter'), len: r.n('boltLength') }
    if (type === 'pipe-stand') {
      const h = r.n('height')
      basePlate(s, '', [0, 0, 0], bl, bw, t, bolts)
      s.member('post', 'post', [0, 0, t], [0, 0, h - t], post, { cat: 'column' })
      const pd = r.n('pipeDiameter')
      s.box('saddle', 'saddle plate', [0, 0, h - t / 2], [Math.max(pd, post.b + 60), Math.max(150, post.d + 40), t], {})
      const pts: V3[] = Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI - (i / 8) * Math.PI
        return [(pd / 2 + 8) * Math.cos(a), 0, h + pd / 2 + (pd / 2 + 8) * Math.sin(a)]
      })
      for (let i = 0; i < 8; i++) s.member(`ubolt${i}`, 'U-bolt', pts[i]!, pts[i + 1]!, PR.rod(12), { cat: 'accessory', mat: MAT.galv })
      if (r.b('gusset')) for (const k of [0, 1, 2, 3]) {
        const a = (k * Math.PI) / 2
        s.prism(`stf${k}`, 'base stiffener', [Math.cos(a) * (post.d / 2), Math.sin(a) * (post.d / 2), t], [[0, 0], [Math.min(bl, bw) / 2 - post.d / 2 - 10, 0], [0, 120]], 8, { rot: [90, 0, (k * 90 + 90) % 360] })
      }
      return { metrics: { height: h, pipe: pd }, dims: [{ a: [bl / 2, 0, 0], b: [bl / 2, 0, h], side: 1 }] }
    }
    const h = r.n('height')
    const g = r.n('grout')
    if (g > 0) s.box('grout', 'grout (conceptual)', [0, 0, -g / 2], [bl + 50, bw + 50, g], { cat: 'foundation', mat: MAT.concrete })
    basePlate(s, '', [0, 0, 0], bl, bw, t, bolts)
    s.member('col', 'column', [0, 0, t], [0, 0, h], post, { cat: 'column' })
    if (r.b('capPlate')) s.box('cap', 'cap plate', [0, 0, h + 8], [post.b + 50, post.d + 50, 16], {})
    if (r.b('gusset')) for (const [k, y] of [['a', post.d / 2 - (post.tf ?? post.t) / 2], ['b', -(post.d / 2 - (post.tf ?? post.t) / 2)]] as const)
      for (const [j, sgn] of [['l', -1], ['r', 1]] as const) s.prism(`stf${k}${j}`, 'stiffener', [0, y + 6, t], [[sgn * (post.t / 2), 0], [sgn * (bl / 2 - 10), 0], [sgn * (post.t / 2), Math.min(300, h / 4)]], 12, { rot: [90, 0, 0] })
    return { metrics: { height: h, base: bl }, dims: [{ a: [-bl / 2, 0, 0], b: [bl / 2, 0, 0], side: -1 }, { a: [bl / 2, 0, 0], b: [bl / 2, 0, h], side: 1 }] }
  },
}

/* ------------------------------------------------------------------ Panel */
type PanelInfill = 'bars-v' | 'bars-h' | 'grid' | 'diagonal' | 'mesh' | 'sheet' | 'glass' | 'louvre' | 'none'
function infillCell(s: Sink, pre: string, x0: number, x1: number, z0: number, z1: number, kind: PanelInfill, spacing: number, bar: import('../types').Profile, mat?: string) {
  const w = x1 - x0
  const h = z1 - z0
  if (w < 20 || h < 20) return 0
  let n = 0
  const m = (id: string, a: V3, b: V3) => {
    s.member(`${pre}${id}`, 'infill bar', a, b, bar, { cat: 'infill' })
    n++
  }
  if (kind === 'bars-v' || kind === 'grid') for (let x = x0 + spacing; x < x1 - spacing / 3; x += spacing) m(`v${Math.round(x)}`, [x, 0, z0], [x, 0, z1])
  if (kind === 'bars-h' || kind === 'grid') for (let z = z0 + spacing; z < z1 - spacing / 3; z += spacing) m(`h${Math.round(z)}`, [x0, 0, z], [x1, 0, z])
  if (kind === 'diagonal') {
    const step = spacing * Math.SQRT2
    for (let c = -h + step / 2; c < w; c += step) {
      // Line z - z0 = (x - x0) - c, clipped to the cell.
      const xa = Math.max(x0, x0 + c)
      const xb = Math.min(x1, x0 + c + h)
      if (xb - xa > 10) m(`d${Math.round(c)}`, [xa, 0, z0 + (xa - x0 - c)], [xb, 0, z0 + (xb - x0 - c)])
    }
  }
  if (kind === 'mesh' || kind === 'sheet' || kind === 'glass') {
    s.box(`${pre}panel`, `${kind} panel`, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [w, kind === 'glass' ? 10 : 3, h], { cat: kind === 'glass' ? 'window' : 'infill', mat: mat ?? (kind === 'glass' ? MAT.glass : kind === 'mesh' ? MAT.mesh : MAT.perforated) })
    n++
  }
  if (kind === 'louvre') for (let z = z0 + spacing / 2, k = 0; z < z1; z += spacing, k++) {
    s.box(`${pre}bl${k}`, 'louvre blade', [(x0 + x1) / 2, 0, z], [w, 2, spacing * 0.9], { cat: 'louver', rot: [45, 0, 0] })
    n++
  }
  return n
}
export const PANEL: FamilyDef = {
  id: 'panel',
  version: 1,
  label: 'Gate, fence, grille or panel',
  description: 'Framed panels with infill: swing and sliding gates, fence runs, window grilles, machine guards, louvre screens, sign frames and glazing grids.',
  structureType: 'panel',
  category: 'custom',
  features: ['infill', 'louvres', 'glazing'],
  sheetViews: ['front', 'top', 'left', 'section'],
  notes: [INDICATIVE, 'Hinges, rollers, locks and glazing systems are shown schematically or not at all.'],
  schema: [
    ch('type', 'Type', 'Type', [['grille', 'Window grille'], ['fence', 'Fence run'], ['swing-gate', 'Swing gate'], ['sliding-gate', 'Sliding gate'], ['guard', 'Machine guard'], ['louvre', 'Louvre screen'], ['glazing', 'Glazing grid'], ['partition', 'Partition'], ['sign', 'Sign frame on posts']]),
    len('width', 'Panel width', 'Size', 200, 15000),
    len('height', 'Panel height', 'Size', 200, 6000),
    cnt('count', 'Panels in the run', 'Size', 1, 50, { when: { key: 'type', is: ['fence', 'guard', 'louvre', 'glazing', 'partition'] } }),
    cnt('leaves', 'Leaves', 'Gate', 1, 2, { when: { key: 'type', is: ['swing-gate'] } }),
    num('tail', 'Counterbalance tail (fraction of width)', 'Gate', 0, 0.6, { when: { key: 'type', is: ['sliding-gate'] }, step: 0.05 }),
    len('clearance', 'Gap at the bottom', 'Size', 0, 500),
    len('mountHeight', 'Bottom of panel above floor', 'Size', 0, 6000, { when: { key: 'type', is: ['grille', 'sign', 'glazing'] } }),
    cnt('divisionsX', 'Vertical divisions', 'Frame', 1, 12),
    cnt('divisionsY', 'Horizontal divisions', 'Frame', 1, 12),
    prof('frame', 'Frame section', 'Frame'),
    bool('posts', 'Posts', 'Frame'),
    prof('post', 'Post section', 'Frame', { when: { key: 'posts', is: [true] } }),
    ch('infill', 'Infill', 'Infill', [['bars-v', 'Vertical bars'], ['bars-h', 'Horizontal bars'], ['grid', 'Grid'], ['diagonal', 'Diagonal bars'], ['mesh', 'Mesh'], ['sheet', 'Sheet'], ['glass', 'Glass'], ['louvre', 'Louvre blades'], ['none', 'None']]),
    len('barSpacing', 'Bar or blade spacing', 'Infill', 40, 400),
    prof('bar', 'Bar section', 'Infill', { when: { key: 'infill', is: ['bars-v', 'bars-h', 'grid', 'diagonal'] } }),
    mat('material', 'Frame material', 'Finish'),
    mat('infillMaterial', 'Infill material', 'Finish', { when: { key: 'infill', is: ['mesh', 'sheet', 'glass'] } }),
  ],
  defaults: { type: 'grille', width: 1200, height: 1500, count: 1, leaves: 2, tail: 0.4, clearance: 0, mountHeight: 900, divisionsX: 1, divisionsY: 1, frame: PR.shs(40, 2), posts: false, post: PR.shs(100, 4), infill: 'bars-v', barSpacing: 120, bar: PR.flat(12, 12), material: MAT.steel, infillMaterial: '' },
  problem: (r) => (r.n('width') > 0 && r.n('height') > 0 ? null : 'Width and height must be greater than zero'),
  build(r, s): FamilyOutput {
    const type = r.s('type')
    const W = r.n('width')
    const H = r.n('height')
    const fr = r.prof('frame')
    const infill = r.s('infill') as PanelInfill
    const run = ['fence', 'guard', 'louvre', 'glazing', 'partition'].includes(type) ? Math.max(1, r.i('count')) : 1
    const z0 = r.n('clearance') + (['grille', 'sign', 'glazing'].includes(type) ? r.n('mountHeight') : 0)
    const postsOn = r.b('posts') || type === 'fence' || type === 'swing-gate' || type === 'sliding-gate' || type === 'sign'
    const pp = r.prof('post')
    const pw = postsOn ? pp.b : 0
    let bars = 0
    const leaf = (pre: string, x0: number, w: number) => {
      const zb = z0 + fr.d / 2
      const zt = z0 + H - fr.d / 2
      s.member(`${pre}fb`, 'frame bottom', [x0, 0, zb], [x0 + w, 0, zb], fr, { cat: 'beam' })
      s.member(`${pre}ft`, 'frame top', [x0, 0, zt], [x0 + w, 0, zt], fr, { cat: 'beam' })
      s.member(`${pre}fl`, 'frame side', [x0 + fr.b / 2, 0, z0], [x0 + fr.b / 2, 0, z0 + H], fr, { cat: 'column' })
      s.member(`${pre}fr`, 'frame side', [x0 + w - fr.b / 2, 0, z0], [x0 + w - fr.b / 2, 0, z0 + H], fr, { cat: 'column' })
      const nx = Math.max(1, r.i('divisionsX'))
      const nz = Math.max(1, r.i('divisionsY'))
      const xs = Array.from({ length: nx + 1 }, (_, i) => x0 + fr.b + ((w - 2 * fr.b) * i) / nx)
      const zs = Array.from({ length: nz + 1 }, (_, i) => z0 + fr.d + ((H - 2 * fr.d) * i) / nz)
      xs.slice(1, -1).forEach((x, i) => s.member(`${pre}mul${i}`, 'mullion', [x, 0, z0 + fr.d], [x, 0, z0 + H - fr.d], fr, { cat: 'column' }))
      zs.slice(1, -1).forEach((z, i) => s.member(`${pre}tr${i}`, 'transom', [x0 + fr.b, 0, z], [x0 + w - fr.b, 0, z], fr, { cat: 'beam' }))
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) bars += infillCell(s, `${pre}c${i}.${k}:`, xs[i]! + (i ? fr.b / 2 : 0), xs[i + 1]! - (i < nx - 1 ? fr.b / 2 : 0), zs[k]! + (k ? fr.d / 2 : 0), zs[k + 1]! - (k < nz - 1 ? fr.d / 2 : 0), infill, r.n('barSpacing'), r.prof('bar'), r.s('infillMaterial') || undefined)
    }
    const post = (id: string, x: number, top: number) => {
      s.member(id, 'post', [x, 0, 15], [x, 0, top], pp, { cat: 'column' })
      basePlate(s, `${id}:`, [x, 0, 0], pp.b + 100, pp.d + 100, 15)
    }
    let total = W
    if (type === 'swing-gate') {
      const nl = Math.max(1, Math.min(2, r.i('leaves')))
      post('postA', -pw / 2 - 20, z0 + H + 100)
      post('postB', W + pw / 2 + 20, z0 + H + 100)
      const lw = (W - (nl - 1) * 20) / nl
      for (let k = 0; k < nl; k++) leaf(`leaf${k + 1}:`, k * (lw + 20), lw)
      for (let k = 0; k < nl; k++) for (const z of [z0 + 200, z0 + H - 200]) s.cyl(`hinge${k}${Math.round(z)}`, 'hinge', [k === 0 ? -10 : W + 10, 0, z - 60], [k === 0 ? -10 : W + 10, 0, z + 60], 15, { cat: 'accessory' })
    } else if (type === 'sliding-gate') {
      const tail = W * Math.max(0, r.n('tail'))
      leaf('leaf:', -tail, W + tail)
      total = W + tail
      s.member('track', 'ground track', [-tail - 500, 0, 15], [W + 300, 0, 15], PR.rod(30), { cat: 'accessory' })
      for (const x of [-tail + 300, W - 300]) s.cyl(`wheel${Math.round(x)}`, 'roller', [x, -25, 60], [x, 25, 60], 60, { cat: 'accessory', mat: MAT.rubber })
      post('guide', -pw / 2 - 40, z0 + H + 150)
      post('catch', W + pw / 2 + 40, z0 + H + 100)
    } else {
      for (let i = 0; i < run; i++) {
        const x0 = i * (W + pw)
        if (postsOn) post(`post${i}`, x0 - pw / 2, type === 'sign' ? z0 + H : z0 + H + 50)
        leaf(run > 1 ? `p${i + 1}:` : '', x0 + (postsOn ? 10 : 0), W - (postsOn ? 20 : 0))
      }
      if (postsOn) post(`post${run}`, run * (W + pw) - pw / 2, type === 'sign' ? z0 + H : z0 + H + 50)
      total = run * W + (run - 1) * pw
    }
    return { metrics: { width: total, height: H, area: (total * H) / 1e6, bars, panels: run }, attached: type === 'grille' || type === 'glazing' || type === 'partition', dims: [{ a: [0, 0, z0], b: [W, 0, z0], side: -1 }, { a: [W, 0, z0], b: [W, 0, z0 + H], side: 1 }] }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    if (r.s('type') === 'swing-gate' && r.n('width') / Math.max(1, r.i('leaves')) > 3500) issues.push({ id: 'leaf', severity: 'warning', message: 'Each gate leaf is wider than 3.5 m', hint: 'Wide swing leaves sag; consider two leaves or a sliding gate.' })
    if (r.s('type') === 'sliding-gate' && r.n('width') > 12000) issues.push({ id: 'slide', severity: 'warning', message: 'Sliding gate wider than 12 m' })
    return issues
  },
}
