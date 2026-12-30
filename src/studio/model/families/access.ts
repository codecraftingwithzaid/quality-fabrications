/** Stairs, ramps, spiral stairs, ladders, railings and platforms. */
import { MAT } from '../constants'
import { add, mul, toDeg } from '../math'
import type { V2, V3 } from '../types'
import { basePlate, ladder, PR, railingRun, runRot, stairFlight, stations, type Infill, type RailingOpts, type Sink } from './blocks'
import { bool, ch, cnt, ang, INDICATIVE, len, mat, NOT_CODE, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue, Reader } from './types'

const treadMat = (r: Reader) => r.s('treadMaterial') || MAT.checker
const railOpts = (r: Reader, height = r.n('railHeight')): RailingOpts => ({
  height,
  postSpacing: 1500,
  midRails: r.i('midRails') || 1,
  infill: (r.s('infill') || 'rails') as Infill,
  barSpacing: 120,
  toePlate: false,
  top: PR.chs(42.4, 3.2),
  post: PR.chs(42.4, 3.2),
  rail: PR.chs(33.7, 3.2),
})
const sides = (r: Reader) => {
  const h = r.s('handrails')
  return { left: h === 'both' || h === 'left', right: h === 'both' || h === 'right' }
}

/* ----------------------------------------------------------------- Stair */
function landing(s: Sink, pre: string, x0: number, x1: number, y0: number, y1: number, z: number, t: number, mat: string, frame = PR.chan(150, 75, 5, 7)) {
  s.box(`${pre}deck`, 'landing deck', [(x0 + x1) / 2, (y0 + y1) / 2, z - t / 2], [x1 - x0, y1 - y0, t], { cat: 'platform', mat })
  const zf = z - t - frame.d / 2
  s.member(`${pre}fa`, 'landing frame', [x0, y0, zf], [x1, y0, zf], frame, { cat: 'platform' })
  s.member(`${pre}fb`, 'landing frame', [x0, y1, zf], [x1, y1, zf], frame, { cat: 'platform' })
  s.member(`${pre}fc`, 'landing frame', [x0, y0, zf], [x0, y1, zf], frame, { cat: 'platform' })
  s.member(`${pre}fd`, 'landing frame', [x1, y0, zf], [x1, y1, zf], frame, { cat: 'platform' })
}
function post(s: Sink, r: Reader, id: string, x: number, y: number, top: number) {
  const col = r.prof('column')
  s.member(`${id}`, 'landing post', [x, y, r.b('basePlates') ? 12 : 0], [x, y, top], col, { cat: 'column' })
  if (r.b('basePlates')) basePlate(s, `${id}:`, [x, y, 0], col.b + 100, col.d + 100, 12)
}

export const STAIR: FamilyDef = {
  id: 'stair',
  version: 1,
  label: 'Steel stair or ramp',
  description: 'Straight, L-shaped, dog-leg and switchback stairs, ship ladders and ramps with stringers, treads, landings and handrails.',
  structureType: 'stair',
  category: 'stair',
  features: ['stairs', 'landings', 'handrails', 'base-plates'],
  hostable: false,
  notes: [INDICATIVE, NOT_CODE, 'Treads are shown as plates; nosings, fixings and anti-slip details are not modelled.'],
  schema: [
    ch('layout', 'Layout', 'Layout', [['straight', 'Straight'], ['l', 'L-shaped (quarter landing)'], ['u', 'Dog-leg (half landing)'], ['switchback', 'Switchback, several storeys'], ['ship', 'Ship ladder'], ['ramp', 'Ramp']]),
    len('width', 'Clear width', 'Size', 450, 3000),
    len('rise', 'Total rise (per storey)', 'Size', 300, 12000),
    cnt('levels', 'Storeys', 'Size', 1, 12, { when: { key: 'layout', is: ['switchback'] } }),
    len('going', 'Going', 'Steps', 100, 400, { when: { key: 'layout', is: ['straight', 'l', 'u', 'switchback', 'ship'] } }),
    len('maxRiser', 'Maximum riser', 'Steps', 100, 300, { when: { key: 'layout', is: ['straight', 'l', 'u', 'switchback', 'ship'] } }),
    len('length', 'Ramp length (plan)', 'Size', 1000, 60000, { when: { key: 'layout', is: ['ramp'] } }),
    len('landing', 'Landing depth', 'Layout', 600, 4000, { when: { key: 'layout', is: ['l', 'u', 'switchback'] } }),
    len('gap', 'Gap between flights', 'Layout', 0, 2000, { when: { key: 'layout', is: ['u', 'switchback'] } }),
    prof('stringer', 'Stringer section', 'Members'),
    prof('column', 'Landing post section', 'Members'),
    len('treadThickness', 'Tread / deck thickness', 'Members', 3, 60),
    ch('handrails', 'Handrails', 'Handrails', [['both', 'Both sides'], ['left', 'Left'], ['right', 'Right'], ['none', 'None']]),
    len('railHeight', 'Handrail height', 'Handrails', 600, 1500),
    ch('infill', 'Infill', 'Handrails', [['rails', 'Mid rails'], ['bars', 'Vertical bars']]),
    bool('basePlates', 'Base plates', 'Members'),
    mat('material', 'Frame material', 'Finish'),
    mat('treadMaterial', 'Tread material', 'Finish'),
  ],
  defaults: { layout: 'straight', width: 1000, rise: 3000, levels: 2, going: 250, maxRiser: 180, length: 9000, landing: 1100, gap: 150, stringer: PR.chan(200, 75, 6, 9), column: PR.shs(100, 5), treadThickness: 8, handrails: 'both', railHeight: 1000, infill: 'rails', midRails: 1, basePlates: true, material: MAT.steel, treadMaterial: MAT.checker },
  problem(r) {
    if (!(r.n('width') > 0) || !(r.n('rise') > 0)) return 'Width and rise must be greater than zero'
    if (r.s('layout') === 'ramp') return r.n('length') > 0 ? null : 'Ramp length must be greater than zero'
    if (!(r.n('going') > 0) || !(r.n('maxRiser') > 0)) return 'Going and maximum riser must be greater than zero'
    if (r.n('rise') / r.n('maxRiser') > 80) return 'Too many risers for one stair'
    return null
  },
  build(r, s): FamilyOutput {
    const layout = r.s('layout')
    const w = r.n('width')
    const rise = r.n('rise')
    const t = r.n('treadThickness')
    const tm = treadMat(r)
    const rails = { ...sides(r), opts: railOpts(r) }
    if (layout === 'ramp') {
      const L = r.n('length')
      const d: V3 = [L, 0, rise]
      const rot = runRot(d)
      const sl = Math.hypot(L, rise)
      s.box('deck', 'ramp deck', [L / 2, 0, rise / 2 - t / 2], [sl, w, t], { cat: 'walkway', mat: tm, rot })
      const st = r.prof('stringer')
      for (const [k, y] of [['L', w / 2 + st.b / 2], ['R', -w / 2 - st.b / 2]] as const) s.member(`edge${k}`, `edge channel ${k === 'L' ? 'left' : 'right'}`, [0, y, -st.d / 2], [L, y, rise - st.d / 2], st, { cat: 'walkway' })
      for (const [i, x] of stations(L, 3000).entries()) {
        if (x < 500) continue
        const z = (rise * x) / L - t - st.d
        if (z < 150) continue
        for (const [k, y] of [['L', w / 2 + st.b / 2], ['R', -w / 2 - st.b / 2]] as const) post(s, r, `post${i}${k}`, x, y, z)
      }
      const side = rails
      const ro = { ...rails.opts, infill: 'rails' as Infill }
      if (side.left) railingRun(s, 'hrL', [0, w / 2 + st.b + 40, 0], [L, w / 2 + st.b + 40, rise], ro)
      if (side.right) railingRun(s, 'hrR', [0, -w / 2 - st.b - 40, 0], [L, -w / 2 - st.b - 40, rise], ro)
      return { metrics: { length: L, rise, width: w, slope: L / rise, angle: toDeg(Math.atan2(rise, L)) }, dims: [{ a: [0, -w / 2, 0], b: [L, -w / 2, 0], side: -1 }, { a: [L, -w / 2, 0], b: [L, -w / 2, rise], side: 1 }] }
    }
    const steps = (h: number, even = false) => {
      let n = Math.max(1, Math.ceil(h / r.n('maxRiser') - 1e-9))
      if (even && n % 2) n++
      return n
    }
    const g = r.n('going')
    const base = { width: w, going: g, stringer: r.prof('stringer'), tread: t, treadMat: tm, rails }
    const Ld = Math.max(w, r.n('landing'))
    const gap = r.n('gap')
    let n = steps(rise)
    let riser = rise / n
    let flights = 1
    let landings = 0
    if (layout === 'straight' || layout === 'ship') {
      stairFlight(s, 'f1:', [0, 0, 0], [1, 0, 0], { ...base, risers: n, riser })
    } else if (layout === 'l') {
      const n1 = Math.max(1, Math.ceil(n / 2))
      const n2 = Math.max(1, n - n1)
      n = n1 + n2
      riser = rise / n
      const f1 = stairFlight(s, 'f1:', [0, 0, 0], [1, 0, 0], { ...base, risers: n1, riser, rails: { ...rails, left: false } })
      const x1 = f1.run
      const h1 = n1 * riser
      landing(s, 'l1:', x1, x1 + w, -w / 2, w / 2, h1, t, tm)
      stairFlight(s, 'f2:', [x1 + w / 2, w / 2, h1], [0, 1, 0], { ...base, risers: n2, riser, rails: { ...rails, left: false } })
      const zp = h1 - t - 150
      for (const [k, [x, y]] of ([[x1, -w / 2], [x1 + w, -w / 2], [x1 + w, w / 2]] as V2[]).entries()) post(s, r, `lp${k}`, x, y, zp)
      const ro = railOpts(r)
      railingRun(s, 'lr1', [x1, -w / 2 - 60, h1], [x1 + w + 60, -w / 2 - 60, h1], ro)
      railingRun(s, 'lr2', [x1 + w + 60, -w / 2 - 60, h1], [x1 + w + 60, w / 2, h1], { ...ro, skipStart: true })
      flights = 2
      landings = 1
    } else {
      const storeys = layout === 'switchback' ? Math.max(1, r.i('levels')) : 1
      n = steps(rise, true)
      riser = rise / n
      const half = n / 2
      const run = (half - 1) * g
      const yA = -(w / 2 + gap / 2)
      const yB = w / 2 + gap / 2
      const yo = w + gap / 2
      for (let k = 0; k < storeys; k++) {
        const z0 = k * rise
        stairFlight(s, `s${k}a:`, [0, yA, z0], [1, 0, 0], { ...base, risers: half, riser, rails: { left: rails.left && gap > 0, right: rails.right, opts: rails.opts } })
        landing(s, `s${k}h:`, run, run + Ld, -yo, yo, z0 + rise / 2, t, tm)
        stairFlight(s, `s${k}b:`, [run, yB, z0 + rise / 2], [-1, 0, 0], { ...base, risers: half, riser, rails: { left: rails.left && gap > 0, right: rails.right, opts: rails.opts } })
        const ro = railOpts(r)
        railingRun(s, `s${k}hr1`, [run, -yo - 60, z0 + rise / 2], [run + Ld + 60, -yo - 60, z0 + rise / 2], ro)
        railingRun(s, `s${k}hr2`, [run + Ld + 60, -yo - 60, z0 + rise / 2], [run + Ld + 60, yo + 60, z0 + rise / 2], { ...ro, skipStart: true })
        railingRun(s, `s${k}hr3`, [run + Ld + 60, yo + 60, z0 + rise / 2], [run, yo + 60, z0 + rise / 2], { ...ro, skipStart: true })
        if (layout === 'switchback') {
          landing(s, `s${k}f:`, -Ld, 0, -yo, yo, z0 + rise, t, tm)
          railingRun(s, `s${k}fr1`, [0, -yo - 60, z0 + rise], [-Ld, -yo - 60, z0 + rise], ro)
          railingRun(s, `s${k}fr2`, [-Ld, yo + 60, z0 + rise], [0, yo + 60, z0 + rise], ro)
        }
      }
      const topZ = storeys * rise
      const corners: V2[] = layout === 'switchback' ? [[-Ld, -yo], [-Ld, yo], [run + Ld, -yo], [run + Ld, yo]] : [[run, -yo], [run, yo], [run + Ld, -yo], [run + Ld, yo]]
      corners.forEach(([x, y], k) => post(s, r, `tp${k}`, x, y, layout === 'switchback' ? topZ - t - 150 : rise / 2 - t - 150))
      flights = 2 * storeys
      landings = layout === 'switchback' ? 2 * storeys : 1
    }
    const metrics = { risers: n * (layout === 'switchback' ? Math.max(1, r.i('levels')) : 1), riser, going: g, angle: toDeg(Math.atan2(riser, g)), rule: 2 * riser + g, flights, landings, width: w, rise }
    return { metrics, dims: [{ a: [0, -w / 2, 0], b: [g, -w / 2, 0], side: -1, level: 0 }, { a: [g, -w / 2, riser], b: [g, -w / 2, 2 * riser], side: 1, level: 0 }] }
  },
  checks(r, out) {
    const m = out.metrics
    const issues: FamilyIssue[] = []
    const layout = r.s('layout')
    if (layout === 'ramp') {
      if (m.slope! < 12) issues.push({ id: 'slope', severity: 'warning', message: `Ramp slope is 1:${Math.round(m.slope! * 10) / 10}, steeper than 1:12, a common guidance value for access ramps`, hint: 'Check the slope against the rules that apply to this ramp.' })
      return issues
    }
    if (layout !== 'ship' && m.angle! > 42) issues.push({ id: 'pitch', severity: 'warning', message: `Stair pitch is ${Math.round(m.angle!)}°, steep for a stair`, hint: 'A ship-ladder layout, a longer going or more risers may suit better.' })
    if (layout === 'ship' && m.angle! < 50) issues.push({ id: 'ship', severity: 'info', message: `Pitch ${Math.round(m.angle!)}° is shallow for a ship ladder`, hint: 'A normal stair layout may suit better.' })
    if (layout !== 'ship' && (m.rule! < 550 || m.rule! > 700)) issues.push({ id: 'rule', severity: 'info', message: `2 × riser + going is ${Math.round(m.rule!)} mm; comfortable stairs are often 550–700 mm`, hint: 'Guidance only. Check the rules that apply to this stair.' })
    if (layout !== 'ship' && r.n('going') < 220) issues.push({ id: 'going', severity: 'warning', message: `Going of ${Math.round(r.n('going'))} mm is short for a stair` })
    if ((layout === 'l' || layout === 'u' || layout === 'switchback') && r.n('landing') < r.n('width')) issues.push({ id: 'landing', severity: 'warning', message: 'Landing is shorter than the stair width', hint: 'The landing was drawn at the stair width.' })
    return issues
  },
}

/* ---------------------------------------------------------- Spiral stair */
const sector = (r0: number, r1: number, a0: number, a1: number, n = 4): V2[] => {
  const pts: V2[] = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    pts.push([r1 * Math.cos(a), r1 * Math.sin(a)])
  }
  pts.push([r0 * Math.cos(a1), r0 * Math.sin(a1)], [r0 * Math.cos(a0), r0 * Math.sin(a0)])
  return pts
}
export const SPIRAL_STAIR: FamilyDef = {
  id: 'spiral-stair',
  version: 1,
  label: 'Spiral stair',
  description: 'Spiral stair around a central column with sector treads, a top landing and a handrail.',
  structureType: 'stair',
  category: 'stair',
  features: ['stairs', 'handrails', 'rotation', 'landings'],
  notes: [INDICATIVE, NOT_CODE, 'The helical handrail is drawn as straight segments between treads.'],
  schema: [
    len('rise', 'Total rise', 'Size', 600, 8000),
    len('diameter', 'Overall diameter', 'Size', 1000, 4000),
    ang('treadAngle', 'Angle per tread', 'Steps', 15, 45),
    len('maxRiser', 'Maximum riser', 'Steps', 120, 260),
    ch('direction', 'Rotation (going up)', 'Layout', [['ccw', 'Anticlockwise'], ['cw', 'Clockwise']]),
    ang('landingAngle', 'Top landing angle', 'Layout', 45, 180),
    prof('column', 'Centre column', 'Members'),
    len('treadThickness', 'Tread thickness', 'Members', 4, 40),
    bool('handrail', 'Handrail', 'Handrails'),
    len('railHeight', 'Handrail height', 'Handrails', 600, 1300),
    mat('material', 'Frame material', 'Finish'),
    mat('treadMaterial', 'Tread material', 'Finish'),
  ],
  defaults: { rise: 3000, diameter: 1600, treadAngle: 30, maxRiser: 200, direction: 'ccw', landingAngle: 90, column: PR.chs(168.3, 6.3), treadThickness: 8, handrail: true, railHeight: 900, material: MAT.steel, treadMaterial: MAT.checker },
  problem(r) {
    if (!(r.n('rise') > 0) || !(r.n('diameter') > 0) || !(r.n('maxRiser') > 0) || !(r.n('treadAngle') > 0)) return 'Rise, diameter, riser and tread angle must be greater than zero'
    if (r.prof('column').d >= r.n('diameter') - 300) return 'The centre column is too large for the diameter'
    return null
  },
  build(r, s): FamilyOutput {
    const n = Math.max(2, Math.ceil(r.n('rise') / r.n('maxRiser') - 1e-9))
    const riser = r.n('rise') / n
    const R = r.n('diameter') / 2
    const rc = r.prof('column').d / 2 + 5
    const sign = r.s('direction') === 'cw' ? -1 : 1
    const a = (sign * r.n('treadAngle') * Math.PI) / 180
    const t = r.n('treadThickness')
    const tm = treadMat(r)
    const h = r.n('railHeight')
    s.member('col', 'centre column', [0, 0, 0], [0, 0, r.n('rise') + h], r.prof('column'), { cat: 'column' })
    const railPts: V3[] = []
    for (let k = 1; k < n; k++) {
      const a0 = (k - 1) * a
      const a1 = k * a
      const out = sign > 0 ? sector(rc, R, a0, a1) : sector(rc, R, a1, a0)
      s.prism(`t${k}`, `tread ${k}`, [0, 0, k * riser - t], out, t, { mat: tm })
      const am = (k - 0.5) * a
      const p: V3 = [(R - 40) * Math.cos(am), (R - 40) * Math.sin(am), k * riser]
      if (r.b('handrail')) s.member(`bal${k}`, `baluster ${k}`, p, [p[0], p[1], p[2] + h], PR.shs(20, 2), { cat: 'handrail' })
      railPts.push([p[0], p[1], p[2] + h])
    }
    const la0 = (n - 1) * a
    const la1 = la0 + (sign * r.n('landingAngle') * Math.PI) / 180
    s.prism('landing', 'top landing', [0, 0, r.n('rise') - t], sign > 0 ? sector(rc, R, la0, la1, 8) : sector(rc, R, la1, la0, 8), t, { cat: 'platform', mat: tm })
    if (r.b('handrail')) {
      for (let i = 0; i < railPts.length - 1; i++) s.member(`hr${i}`, `handrail ${i + 1}`, railPts[i]!, railPts[i + 1]!, PR.chs(42.4, 3.2), { cat: 'handrail' })
      const z = r.n('rise') + h
      const arc: V3[] = Array.from({ length: 7 }, (_, i) => {
        const aa = la0 + ((la1 - la0) * i) / 6
        return [(R - 40) * Math.cos(aa), (R - 40) * Math.sin(aa), z]
      })
      for (let i = 0; i < arc.length - 1; i++) s.member(`lr${i}`, `landing rail ${i + 1}`, arc[i]!, arc[i + 1]!, PR.chs(42.4, 3.2), { cat: 'handrail' })
      arc.forEach((p, i) => i % 3 === 0 && s.member(`lp${i}`, 'landing post', [p[0], p[1], r.n('rise')], p, PR.chs(42.4, 3.2), { cat: 'handrail' }))
    }
    const walk = rc + ((R - rc) * 2) / 3
    return { metrics: { treads: n - 1, riser, rotation: Math.abs(toDeg(la1)), going: walk * Math.abs(a), diameter: 2 * R }, dims: [{ a: [-R, 0, 0], b: [R, 0, 0], side: -1 }, { a: [R, 0, 0], b: [R, 0, r.n('rise')], side: 1 }] }
  },
  checks(_r, out) {
    const issues: FamilyIssue[] = []
    if (out.metrics.going! < 190) issues.push({ id: 'walkline', severity: 'warning', message: `Going on the walking line is ${Math.round(out.metrics.going!)} mm`, hint: 'Increase the diameter or the angle per tread for a more comfortable stair.' })
    if (out.metrics.riser! > 220) issues.push({ id: 'riser', severity: 'warning', message: `Riser of ${Math.round(out.metrics.riser!)} mm is steep` })
    return issues
  },
}

/* ---------------------------------------------------------------- Ladder */
export const LADDER: FamilyDef = {
  id: 'ladder',
  version: 1,
  label: 'Fixed ladder',
  description: 'Fixed steel ladder with optional safety cage, wall brackets, rest platforms and a top exit platform.',
  structureType: 'ladder',
  category: 'ladder',
  features: ['ladder', 'cage', 'platforms'],
  hostable: true,
  notes: [INDICATIVE, NOT_CODE, 'Fixings to the supporting structure are shown as brackets only.'],
  schema: [
    len('height', 'Climb height', 'Size', 1000, 30000),
    len('width', 'Width between stiles', 'Size', 300, 900),
    len('rungSpacing', 'Rung spacing', 'Size', 200, 400),
    len('extension', 'Stile extension above top', 'Size', 0, 1500),
    len('standoff', 'Distance to wall', 'Size', 100, 600),
    bool('cage', 'Safety cage', 'Cage'),
    len('cageStart', 'Cage starts at', 'Cage', 1500, 4000, { when: { key: 'cage', is: [true] } }),
    len('hoopSpacing', 'Hoop spacing', 'Cage', 500, 1500, { when: { key: 'cage', is: [true] } }),
    len('cageDepth', 'Cage depth', 'Cage', 500, 900, { when: { key: 'cage', is: [true] } }),
    len('restEvery', 'Rest platform every (0 = none)', 'Platforms', 0, 12000),
    bool('topPlatform', 'Top exit platform', 'Platforms'),
    prof('stile', 'Stile section', 'Members'),
    prof('rung', 'Rung section', 'Members'),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { height: 6000, width: 450, rungSpacing: 300, extension: 1100, standoff: 200, cage: true, cageStart: 2200, hoopSpacing: 900, cageDepth: 700, restEvery: 0, topPlatform: true, stile: PR.flat(65, 12), rung: PR.rod(20), material: MAT.steel },
  problem: (r) => (r.n('height') > 0 && r.n('width') > 0 && r.n('rungSpacing') > 0 ? null : 'Height, width and rung spacing must be greater than zero'),
  build(r, s): FamilyOutput {
    const H = r.n('height')
    const w = r.n('width')
    const res = ladder(s, '', [0, 0, 0], [1, 0, 0], { height: H, width: w, rungSpacing: r.n('rungSpacing'), extension: r.n('extension'), cage: r.b('cage'), cageStart: r.n('cageStart'), hoopSpacing: r.n('hoopSpacing'), cageDepth: r.n('cageDepth'), stile: r.prof('stile'), rung: r.prof('rung'), hoop: PR.flat(50, 6) })
    const so = r.n('standoff')
    for (const [i, z] of stations(H + r.n('extension') - 300, 1800).entries()) {
      if (z < 300) continue
      for (const y of [-w / 2, w / 2]) s.member(`br${i}${y > 0 ? 'L' : 'R'}`, `wall bracket ${i}`, [-so, y, z], [0, y, z], PR.flat(65, 10), { cat: 'ladder' })
    }
    let platforms = 0
    const deck = (id: string, z: number) => {
      platforms++
      s.box(`${id}deck`, 'platform deck', [450, 0, z - 4], [900, w + 400, 8], { cat: 'platform', mat: MAT.grating })
      const ro: RailingOpts = { height: 1100, postSpacing: 1200, midRails: 1, infill: 'rails', barSpacing: 120, toePlate: true, top: PR.chs(42.4, 3.2), post: PR.chs(42.4, 3.2), rail: PR.chs(33.7, 3.2) }
      railingRun(s, `${id}r1`, [0, w / 2 + 200, z], [900, w / 2 + 200, z], ro)
      railingRun(s, `${id}r2`, [900, w / 2 + 200, z], [900, -w / 2 - 200, z], { ...ro, skipStart: true })
      railingRun(s, `${id}r3`, [900, -w / 2 - 200, z], [0, -w / 2 - 200, z], { ...ro, skipStart: true })
    }
    const every = r.n('restEvery')
    if (every > 0) for (let z = every, k = 1; z < H - 1500; z += every, k++) deck(`rest${k}`, z)
    if (r.b('topPlatform')) deck('top', H)
    return { metrics: { rungs: res.rungs, hoops: res.hoops, height: H, platforms }, attached: true, dims: [{ a: [0, w / 2, 0], b: [0, w / 2, H], side: 1 }] }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    const sp = r.n('rungSpacing')
    if (sp < 225 || sp > 300) issues.push({ id: 'rungs', severity: 'info', message: `Rung spacing is ${Math.round(sp)} mm; fixed ladders often use 225–300 mm`, hint: 'Guidance only. Check the rules that apply to this ladder.' })
    if (!r.b('cage') && r.n('height') > 3000) issues.push({ id: 'cage', severity: 'warning', message: 'Ladder over 3 m without a safety cage or fall arrest system', hint: 'Add a cage or plan another fall protection system.' })
    return issues
  },
}

/* --------------------------------------------------------------- Railing */
export const RAILING: FamilyDef = {
  id: 'railing',
  version: 1,
  label: 'Railing or balustrade',
  description: 'Guardrail, balcony railing or glass balustrade in straight, L and U runs with posts, rails and infill.',
  structureType: 'railing',
  category: 'handrail',
  features: ['handrails', 'infill', 'base-plates'],
  notes: [INDICATIVE, NOT_CODE, 'Glass panels and mesh are shown as plain panels; clamps and fixings are not modelled.'],
  schema: [
    ch('layout', 'Layout', 'Layout', [['straight', 'Straight'], ['l', 'L (one return)'], ['u', 'U (two returns)']]),
    len('length', 'Main run length', 'Size', 300, 100000),
    len('return1', 'First return', 'Size', 300, 50000, { when: { key: 'layout', is: ['l', 'u'] } }),
    len('return2', 'Second return', 'Size', 300, 50000, { when: { key: 'layout', is: ['u'] } }),
    len('height', 'Height', 'Size', 600, 1500),
    len('postSpacing', 'Post spacing', 'Size', 300, 3000),
    ch('infill', 'Infill', 'Infill', [['rails', 'Mid rails'], ['bars', 'Vertical bars'], ['mesh', 'Mesh panels'], ['glass', 'Glass panels'], ['sheet', 'Perforated sheet'], ['none', 'None']]),
    cnt('midRails', 'Mid rails', 'Infill', 0, 4, { when: { key: 'infill', is: ['rails'] } }),
    len('barSpacing', 'Bar spacing', 'Infill', 60, 300, { when: { key: 'infill', is: ['bars'] } }),
    bool('toePlate', 'Toe plate', 'Infill'),
    ch('mount', 'Fixing', 'Members', [['base', 'Base plates on the floor'], ['side', 'Side fixed to the slab edge']]),
    prof('post', 'Post section', 'Members'),
    prof('top', 'Top rail section', 'Members'),
    mat('material', 'Material', 'Finish'),
    mat('infillMaterial', 'Infill material', 'Finish', { when: { key: 'infill', is: ['mesh', 'glass', 'sheet'] } }),
  ],
  defaults: { layout: 'straight', length: 6000, return1: 3000, return2: 3000, height: 1100, postSpacing: 1500, infill: 'rails', midRails: 1, barSpacing: 120, toePlate: true, mount: 'base', post: PR.chs(48.3, 3.2), top: PR.chs(48.3, 3.2), material: MAT.steel, infillMaterial: MAT.glass },
  problem: (r) => (r.n('length') > 0 && r.n('height') > 0 && r.n('postSpacing') > 0 ? null : 'Length, height and post spacing must be greater than zero'),
  build(r, s): FamilyOutput {
    const L = r.n('length')
    const pts: V3[] = [[0, 0, 0], [L, 0, 0]]
    const layout = r.s('layout')
    // L: a return at the right end. U: returns at both ends (balconies, landings).
    if (layout === 'l' || layout === 'u') pts.push([L, r.n('return1'), 0])
    if (layout === 'u') pts.unshift([0, r.n('return2'), 0])
    const side = r.s('mount') === 'side'
    const infill = r.s('infill') as Infill
    const o: RailingOpts = { height: r.n('height'), postSpacing: r.n('postSpacing'), midRails: r.i('midRails'), infill, barSpacing: r.n('barSpacing'), toePlate: r.b('toePlate') && !side, top: r.prof('top'), post: r.prof('post'), rail: PR.chs(33.7, 3.2), bar: PR.shs(12, 12), baseMount: !side, infillMat: r.s('infillMaterial') || (infill === 'mesh' ? MAT.mesh : infill === 'sheet' ? MAT.perforated : MAT.glass) }
    let total = 0
    for (let i = 0; i < pts.length - 1; i++) {
      const a = side ? add(pts[i]!, [0, 0, -120]) : pts[i]!
      const b = side ? add(pts[i + 1]!, [0, 0, -120]) : pts[i + 1]!
      railingRun(s, `r${i + 1}:`, a, b, { ...o, height: o.height + (side ? 120 : 0), skipStart: i > 0 })
      total += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1])
    }
    const posts = s.parts.filter((p) => p.label.startsWith('post')).length
    return { metrics: { length: total, posts, height: r.n('height') }, attached: side, dims: [{ a: [0, 0, 0], b: [L, 0, 0], side: -1 }, { a: [0, 0, 0], b: [0, 0, r.n('height')], side: 1 }] }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    if (r.n('height') < 1000) issues.push({ id: 'height', severity: 'info', message: `Railing height ${Math.round(r.n('height'))} mm is lower than typical guardrails (often 1000–1100 mm)`, hint: 'Guidance only. Check the rules that apply to this railing.' })
    if (r.n('postSpacing') > 2000) issues.push({ id: 'posts', severity: 'warning', message: `Post spacing of ${Math.round(r.n('postSpacing'))} mm is wide for a railing` })
    return issues
  },
}

/* -------------------------------------------------------------- Platform */
type Side = 'n' | 's' | 'e' | 'w'
export const PLATFORM: FamilyDef = {
  id: 'platform',
  version: 1,
  label: 'Platform or mezzanine',
  description: 'Mezzanine floors, work and access platforms, catwalks and crossovers: column grid, beams, joists, deck, edge railings and stair or ladder access.',
  structureType: 'platform',
  category: 'platform',
  features: ['decking', 'handrails', 'stairs', 'ladder', 'levels', 'bracing', 'base-plates'],
  notes: [INDICATIVE, NOT_CODE, 'Deck loads are not assessed; the deck type only changes the material shown.'],
  schema: [
    len('length', 'Length (X)', 'Size', 600, 60000),
    len('width', 'Width (Y)', 'Size', 600, 30000),
    len('height', 'Deck level', 'Size', 300, 12000),
    cnt('levels', 'Levels', 'Size', 1, 4),
    len('levelHeight', 'Height between levels', 'Size', 2000, 6000, { when: { key: 'levels', is: [2, 3, 4] } }),
    cnt('baysX', 'Bays along X', 'Grid', 1, 20),
    cnt('baysY', 'Bays along Y', 'Grid', 1, 10),
    len('joistSpacing', 'Joist spacing', 'Grid', 300, 2000),
    prof('column', 'Column section', 'Members'),
    prof('mainBeam', 'Main beam section', 'Members'),
    prof('joist', 'Joist section', 'Members'),
    len('deckThickness', 'Deck thickness', 'Deck', 3, 200),
    ch('deck', 'Deck type', 'Deck', [['chequer', 'Chequer plate'], ['grating', 'Grating'], ['plate', 'Plain plate']]),
    ch('access', 'Access', 'Access', [['stair', 'Stair'], ['ladder', 'Ladder'], ['two-stairs', 'Stairs at both ends'], ['none', 'None']]),
    ch('accessSide', 'Access side', 'Access', [['s', 'Front (−Y)'], ['n', 'Back (+Y)'], ['e', 'Right (+X)'], ['w', 'Left (−X)']]),
    len('stairWidth', 'Stair width', 'Access', 600, 2000, { when: { key: 'access', is: ['stair', 'two-stairs'] } }),
    bool('railN', 'Railing on back edge', 'Railings'),
    bool('railS', 'Railing on front edge', 'Railings'),
    bool('railE', 'Railing on right edge', 'Railings'),
    bool('railW', 'Railing on left edge', 'Railings'),
    len('railHeight', 'Railing height', 'Railings', 900, 1500),
    bool('bracing', 'Cross bracing in end bays', 'Members'),
    bool('basePlates', 'Base plates', 'Members'),
    mat('material', 'Frame material', 'Finish'),
    mat('deckMaterial', 'Deck material', 'Finish'),
  ],
  defaults: { length: 6000, width: 4000, height: 3000, levels: 1, levelHeight: 3000, baysX: 2, baysY: 1, joistSpacing: 600, column: PR.shs(150, 6), mainBeam: PR.ib(250, 125, 6, 9), joist: PR.chan(150, 75, 5, 7), deckThickness: 6, deck: 'chequer', access: 'stair', accessSide: 's', stairWidth: 900, railN: true, railS: true, railE: true, railW: true, railHeight: 1100, bracing: true, basePlates: true, material: MAT.steel, deckMaterial: MAT.checker },
  problem(r) {
    if (!(r.n('length') > 0 && r.n('width') > 0 && r.n('height') > 0)) return 'Length, width and deck level must be greater than zero'
    if (r.i('baysX') < 1 || r.i('baysY') < 1) return 'At least one bay in each direction'
    if (r.n('height') < r.prof('mainBeam').d + r.n('deckThickness') + 100) return 'Deck level is lower than the floor build-up'
    return null
  },
  build(r, s): FamilyOutput {
    const L = r.n('length')
    const W = r.n('width')
    const nx = Math.max(1, r.i('baysX'))
    const ny = Math.max(1, r.i('baysY'))
    const levels = Math.max(1, Math.min(4, r.i('levels')))
    const lh = r.n('levelHeight')
    const t = r.n('deckThickness')
    const mb = r.prof('mainBeam')
    const jb = r.prof('joist')
    const col = r.prof('column')
    const deckMat = r.s('deckMaterial') || (r.s('deck') === 'grating' ? MAT.grating : MAT.checker)
    const xs = Array.from({ length: nx + 1 }, (_, i) => (L * i) / nx)
    const ys = Array.from({ length: ny + 1 }, (_, i) => (W * i) / ny)
    const top = r.n('height') + (levels - 1) * lh
    const bp = r.b('basePlates') ? 15 : 0
    for (const [i, x] of xs.entries())
      for (const [k, y] of ys.entries()) {
        s.member(`col:${i}:${k}`, `column ${i + 1}/${String.fromCharCode(65 + k)}`, [x, y, bp], [x, y, top - t - mb.d], col, { cat: 'column' })
        if (bp) basePlate(s, `col:${i}:${k}:`, [x, y, 0], col.b + 150, col.d + 150, 15, { d: 16, len: 300 })
      }
    const access = r.s('access')
    const side = r.s('accessSide') as Side
    const stairW = r.n('stairWidth')
    const gaps: Record<Side, [number, number][]> = { n: [], s: [], e: [], w: [] }
    const opp: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' }
    const accessSides: Side[] = access === 'two-stairs' ? [side === 'n' || side === 's' ? 'e' : side, side === 'n' || side === 's' ? 'w' : opp[side]] : access === 'none' ? [] : [side]
    let deckArea = 0
    for (let lv = 0; lv < levels; lv++) {
      const Z = r.n('height') + lv * lh
      const pre = levels > 1 ? `L${lv + 1}:` : ''
      for (const [k, y] of ys.entries()) for (let i = 0; i < nx; i++) s.member(`${pre}mb:${i}:${k}`, `main beam ${i + 1}/${String.fromCharCode(65 + k)}`, [xs[i]!, y, Z - t - mb.d / 2], [xs[i + 1]!, y, Z - t - mb.d / 2], mb, { cat: 'beam' })
      const js = stations(L, r.n('joistSpacing'))
      for (let k = 0; k < ny; k++) js.forEach((x, j) => s.member(`${pre}j:${k}:${j}`, `joist ${j + 1}`, [x, ys[k]!, Z - t - jb.d / 2], [x, ys[k + 1]!, Z - t - jb.d / 2], jb, { cat: 'beam' }))
      s.box(`${pre}deck`, 'deck', [L / 2, W / 2, Z - t / 2], [L, W, t], { cat: 'platform', mat: deckMat })
      deckArea += (L * W) / 1e6
      for (const sd of ['n', 's', 'e', 'w'] as Side[]) gaps[sd] = []
      const along = (sd: Side) => (sd === 'n' || sd === 's' ? L : W)
      accessSides.forEach((sd, ai) => {
        const pos = along(sd) * (accessSides.length > 1 ? 0.5 : levels > 1 && lv % 2 ? 0.25 : 0.75)
        const gw = access === 'ladder' ? 700 : stairW + 200
        gaps[sd].push([pos - gw / 2, pos + gw / 2])
        const z0 = lv === 0 ? 0 : Z - lh
        const rise = lv === 0 ? Z : lh
        const at = (u: number): { o: V3; d: V3 } => (sd === 's' ? { o: [u, 0, 0], d: [0, -1, 0] } : sd === 'n' ? { o: [u, W, 0], d: [0, 1, 0] } : sd === 'e' ? { o: [L, u, 0], d: [1, 0, 0] } : { o: [0, u, 0], d: [-1, 0, 0] })
        const { o, d } = at(pos)
        if (access === 'ladder') {
          ladder(s, `${pre}lad${ai}:`, [o[0] + d[0] * 150, o[1] + d[1] * 150, z0], d, { height: rise, width: 450, rungSpacing: 300, extension: 1100, cage: rise > 3000, cageStart: 2200, hoopSpacing: 900, cageDepth: 700, stile: PR.flat(65, 12), rung: PR.rod(20), hoop: PR.flat(50, 6) })
        } else {
          const n = Math.max(2, Math.ceil(rise / 190 - 1e-9))
          const g = 250
          const run = (n - 1) * g
          const start: V3 = [o[0] + d[0] * run, o[1] + d[1] * run, z0]
          stairFlight(s, `${pre}st${ai}:`, start, [-d[0], -d[1], 0], { width: stairW, risers: n, riser: rise / n, going: g, stringer: PR.chan(200, 75, 6, 9), tread: 8, treadMat: deckMat, rails: { left: true, right: true, opts: { height: 1000, postSpacing: 1500, midRails: 1, infill: 'rails', barSpacing: 120, toePlate: false, top: PR.chs(42.4, 3.2), post: PR.chs(42.4, 3.2), rail: PR.chs(33.7, 3.2) } } })
        }
      })
      const ro: RailingOpts = { height: r.n('railHeight'), postSpacing: 1500, midRails: 1, infill: 'rails', barSpacing: 120, toePlate: true, top: PR.chs(42.4, 3.2), post: PR.chs(42.4, 3.2), rail: PR.chs(33.7, 3.2) }
      const edges: [Side, V3, V3, boolean][] = [['s', [0, 0, Z], [L, 0, Z], r.b('railS')], ['e', [L, 0, Z], [L, W, Z], r.b('railE')], ['n', [L, W, Z], [0, W, Z], r.b('railN')], ['w', [0, W, Z], [0, 0, Z], r.b('railW')]]
      for (const [sd, a, b, on] of edges) {
        if (!on) continue
        const len = along(sd)
        const dir = sd === 'n' || sd === 'w' ? -1 : 1
        const cuts = gaps[sd].map(([g0, g1]) => (dir > 0 ? [g0, g1] : [len - g1, len - g0]) as [number, number]).sort((p, q) => p[0] - q[0])
        let from = 0
        const pieces: [number, number][] = []
        for (const [g0, g1] of cuts) {
          if (g0 > from + 100) pieces.push([from, g0])
          from = Math.max(from, g1)
        }
        if (len > from + 100) pieces.push([from, len])
        pieces.forEach(([p0, p1], pi) => railingRun(s, `${pre}rl${sd}${pi}:`, add(a, mul([(b[0] - a[0]) / len, (b[1] - a[1]) / len, 0], p0)), add(a, mul([(b[0] - a[0]) / len, (b[1] - a[1]) / len, 0], p1)), ro))
      }
    }
    if (r.b('bracing')) {
      const zt = r.n('height') - t - mb.d - 100
      const brace = PR.ang(50, 5)
      const faces: [Side, V3[]][] = [['s', xs.map((x) => [x, 0, 0] as V3)], ['n', xs.map((x) => [x, W, 0] as V3)], ['w', ys.map((y) => [0, y, 0] as V3)], ['e', ys.map((y) => [L, y, 0] as V3)]]
      for (const [sd, pts] of faces) {
        if (accessSides.includes(sd) || pts.length < 2) continue
        const bays = pts.length - 1 >= 3 ? [0, pts.length - 2] : [0]
        for (const bi of bays) {
          const a = pts[bi]!
          const b = pts[bi + 1]!
          s.member(`brc:${sd}:${bi}:a`, 'bracing', [a[0], a[1], 300], [b[0], b[1], zt], brace, { cat: 'bracing' })
          s.member(`brc:${sd}:${bi}:b`, 'bracing', [b[0], b[1], 300], [a[0], a[1], zt], brace, { cat: 'bracing' })
        }
      }
    }
    return {
      metrics: { deckArea, columns: xs.length * ys.length, levels, deckLevel: r.n('height') },
      grids: { x: xs.map((x, i) => ({ label: String(i + 1), pos: x })), y: ys.map((y, k) => ({ label: String.fromCharCode(65 + k), pos: y })) },
      dims: [...xs.slice(0, -1).map((x, i) => ({ a: [x, 0, 0] as V3, b: [xs[i + 1]!, 0, 0] as V3, side: -1 as const, level: 0 })), { a: [0, 0, 0], b: [0, 0, r.n('height')], side: 1, level: 0 }],
      views: { sectionY: W / 2, floorCut: Math.min(1200, r.n('height') / 2) },
    }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    if (r.n('joistSpacing') > 1200) issues.push({ id: 'joists', severity: 'warning', message: `Deck spans ${Math.round(r.n('joistSpacing'))} mm between joists`, hint: 'Long deck spans need a thicker deck or closer joists. This is a geometry note, not a design check.' })
    if (r.n('length') / Math.max(1, r.i('baysX')) > 9000 || r.n('width') / Math.max(1, r.i('baysY')) > 9000) issues.push({ id: 'bays', severity: 'warning', message: 'A column bay is wider than 9 m' })
    return issues
  },
}
