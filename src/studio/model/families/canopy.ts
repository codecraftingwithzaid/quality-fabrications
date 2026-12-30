/** Canopies: wall-mounted cantilevers, cantilever, T and Y posts, four-post frames, pergolas, gazebos and umbrellas. */
import { MAT } from '../constants'
import { add, cross, dist, dot, m3ToEuler, mul, norm, sub, toDeg, toRad } from '../math'
import type { M3 } from '../math'
import type { Profile, V2, V3 } from '../types'
import { basePlate, PR, stations, type Sink } from './blocks'
import { bool, ch, cnt, ang, INDICATIVE, len, mat, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue } from './types'

function triangle(s: Sink, id: string, label: string, a: V3, b: V3, c: V3, t: number, mat: string) {
  const e1 = norm(sub(b, a))
  let n = norm(cross(sub(b, a), sub(c, a)))
  if (n[2] < 0) n = mul(n, -1) as V3
  const e2 = cross(n, e1)
  const M: M3 = [e1[0], e2[0], n[0], e1[1], e2[1], n[1], e1[2], e2[2], n[2]]
  const outline: V2[] = [[0, 0], [dist(a, b), 0], [dot(sub(c, a), e1), dot(sub(c, a), e2)]]
  s.prism(id, label, a, outline, t, { cat: 'roof-sheet', mat, rot: m3ToEuler(M) })
}

export const CANOPY: FamilyDef = {
  id: 'canopy',
  version: 1,
  label: 'Canopy, shelter or pergola',
  description: 'Wall-mounted and post-supported cantilever canopies, T and Y-post car park canopies, four-post frames, walkway covers, bus shelters, pergolas, gazebos and umbrella canopies.',
  structureType: 'canopy',
  category: 'rafter',
  features: ['roof', 'cantilever', 'gutters', 'base-plates'],
  hostable: true,
  notes: [INDICATIVE, 'Roof sheets, glass and slats are shown as plain panels; fixings, flashings and drainage outlets are not modelled.'],
  schema: [
    ch('type', 'Support', 'Type', [['cantilever-wall', 'Wall-mounted cantilever'], ['cantilever-post', 'Cantilever on rear posts'], ['t-post', 'T-post'], ['y-post', 'Y-post (butterfly roof)'], ['four-post', 'Four posts per frame'], ['umbrella', 'Single post umbrella']]),
    len('length', 'Length (X)', 'Size', 1000, 200000),
    cnt('bays', 'Bays', 'Size', 1, 60, { when: { key: 'type', is: ['cantilever-wall', 'cantilever-post', 't-post', 'y-post', 'four-post'] } }),
    len('depth', 'Depth / projection (Y)', 'Size', 600, 30000),
    len('height', 'Clear height', 'Size', 1800, 15000),
    ang('slope', 'Roof slope', 'Roof', 0, 35),
    ch('roof', 'Roof', 'Roof', [['sheet', 'Profiled sheet'], ['polycarbonate', 'Polycarbonate'], ['glass', 'Glass'], ['slats', 'Slats (pergola)'], ['pyramid', 'Pyramid (gazebo)'], ['none', 'Frame only']]),
    len('slatSpacing', 'Slat spacing', 'Roof', 100, 800, { when: { key: 'roof', is: ['slats'] } }),
    len('purlinSpacing', 'Purlin spacing', 'Roof', 400, 2500, { when: { key: 'roof', is: ['sheet', 'polycarbonate', 'glass'] } }),
    len('postOffset', 'Post distance from the back', 'Frame', 0, 10000, { when: { key: 'type', is: ['cantilever-post'] } }),
    prof('post', 'Post section', 'Frame'),
    prof('arm', 'Arm / beam section', 'Frame'),
    prof('purlin', 'Purlin section', 'Frame'),
    bool('tieRods', 'Tie rods', 'Frame', { when: { key: 'type', is: ['cantilever-wall'] } }),
    bool('gutter', 'Gutter', 'Roof'),
    bool('backPanel', 'Back panel (shelter)', 'Shelter', { when: { key: 'type', is: ['cantilever-post', 'four-post'] } }),
    bool('seat', 'Bench seat', 'Shelter', { when: { key: 'type', is: ['cantilever-post', 'four-post'] } }),
    mat('material', 'Frame material', 'Finish'),
    mat('roofMaterial', 'Roof material', 'Finish'),
  ],
  defaults: { type: 't-post', length: 12000, bays: 2, depth: 5000, height: 2400, slope: 5, roof: 'sheet', slatSpacing: 300, purlinSpacing: 1000, postOffset: 600, post: PR.shs(150, 6), arm: PR.ib(200, 100, 5.5, 8), purlin: { shape: 'C', d: 100, b: 50, t: 2, lip: 15 }, tieRods: true, gutter: true, backPanel: false, seat: false, material: MAT.steel, roofMaterial: MAT.roof },
  problem(r) {
    if (!(r.n('length') > 0 && r.n('depth') > 0 && r.n('height') > 0)) return 'Length, depth and height must be greater than zero'
    if (r.s('type') === 'cantilever-post' && r.n('postOffset') >= r.n('depth')) return 'The post must be inside the canopy depth'
    return null
  },
  build(r, s): FamilyOutput {
    const type = r.s('type')
    const L = r.n('length')
    const D = r.n('depth')
    const H = r.n('height')
    const roof = r.s('roof')
    const slopeTan = Math.tan(toRad(r.n('slope')))
    const tan = roof === 'pyramid' ? 0 : slopeTan
    const post = r.prof('post')
    const arm = r.prof('arm')
    const pur: Profile = r.prof('purlin')
    const rm = r.s('roofMaterial') || (roof === 'polycarbonate' ? MAT.skylight : roof === 'glass' ? MAT.glass : MAT.roof)
    const sheetT = roof === 'glass' ? 12 : 4
    const build = roof === 'slats' || roof === 'none' || roof === 'pyramid' ? 0 : pur.d + sheetT
    const butterfly = type === 'y-post'
    /** Underside of the roof build-up, before the arm: falls to the front edge (y = D). */
    const zRoof = (y: number) => (butterfly ? H + Math.abs(y - D / 2) * tan : H + (D - y) * tan)
    const zArm = (y: number) => zRoof(y) - build - arm.d / 2
    const base = (id: string, x: number, y: number) => basePlate(s, `${id}:`, [x, y, 0], post.b + 150, post.d + 150, 20, { d: 20, len: 500 })
    const postAt = (id: string, x: number, y: number, top: number) => {
      s.member(id, 'post', [x, y, 20], [x, y, top], post, { cat: 'column' })
      base(id, x, y)
    }
    let area = (L * D) / 1e6
    if (type === 'umbrella') {
      const cx = L / 2
      const cy = D / 2
      const zc = H
      const corners: V3[] = [[0, 0, H + (D / 2) * tan], [L, 0, H + (D / 2) * tan], [L, D, H + (D / 2) * tan], [0, D, H + (D / 2) * tan]]
      postAt('post', cx, cy, zc)
      corners.forEach((c, i) => s.member(`arm${i}`, `arm ${i + 1}`, [cx, cy, zc], [c[0], c[1], c[2] - sheetT], arm, { cat: 'rafter' }))
      for (let i = 0; i < 4; i++) {
        const a = corners[i]!
        const b = corners[(i + 1) % 4]!
        s.member(`edge${i}`, `edge beam ${i + 1}`, [a[0], a[1], a[2] - sheetT], [b[0], b[1], b[2] - sheetT], PR.rhs(50, 100, 3), { cat: 'beam' })
        if (roof !== 'none') triangle(s, `roof${i}`, `roof panel ${i + 1}`, [cx, cy, zc + arm.d / 2], a, b, sheetT, rm)
      }
      return { metrics: { area, height: H, arms: 4 }, dims: [{ a: [0, 0, 0], b: [L, 0, 0], side: -1 }, { a: [L, 0, 0], b: [L, 0, H], side: 1 }] }
    }
    const nb = Math.max(1, r.i('bays'))
    const xs = Array.from({ length: nb + 1 }, (_, i) => (L * i) / nb)
    for (const [i, x] of xs.entries()) {
      const pre = `F${i + 1}:`
      if (type === 'cantilever-wall') {
        s.box(`${pre}wp`, 'wall plate', [x, 10, zArm(0)], [arm.b + 100, 20, arm.d + 300], { cat: 'plate' })
        s.member(`${pre}arm`, 'cantilever arm', [x, 20, zArm(20)], [x, D, zArm(D)], arm, { cat: 'rafter' })
        if (r.b('tieRods')) {
          const yt = D * 0.75
          s.box(`${pre}tp`, 'tie plate', [x, 10, zArm(0) + 1200], [120, 20, 200], { cat: 'plate' })
          s.member(`${pre}tie`, 'tie rod', [x, 20, zArm(0) + 1200], [x, yt, zArm(yt) + arm.d / 2], PR.rod(24), { cat: 'bracing' })
        }
      } else if (type === 'cantilever-post') {
        const yp = r.n('postOffset')
        postAt(`${pre}post`, x, yp, zArm(yp) - arm.d / 2)
        s.member(`${pre}arm`, 'cantilever arm', [x, 0, zArm(0)], [x, D, zArm(D)], arm, { cat: 'rafter' })
        const yk = yp + Math.min(1500, (D - yp) * 0.5)
        s.member(`${pre}knee`, 'knee brace', [x, yp, zArm(yp) - arm.d / 2 - 900], [x, yk, zArm(yk) - arm.d / 2], PR.chs(88.9, 4), { cat: 'bracing' })
      } else if (type === 't-post') {
        postAt(`${pre}post`, x, D / 2, zArm(D / 2) - arm.d / 2)
        s.member(`${pre}arm`, 'arm', [x, 0, zArm(0)], [x, D, zArm(D)], arm, { cat: 'rafter' })
        for (const [k, sg] of [['a', -1], ['b', 1]] as const) {
          const yk = D / 2 + sg * Math.min(1200, D * 0.3)
          s.member(`${pre}knee${k}`, 'knee brace', [x, D / 2, zArm(D / 2) - arm.d / 2 - 800], [x, yk, zArm(yk) - arm.d / 2], PR.chs(88.9, 4), { cat: 'bracing' })
        }
      } else if (type === 'y-post') {
        const zp = zArm(D / 2) - arm.d / 2 - 600
        postAt(`${pre}post`, x, D / 2, zp)
        s.member(`${pre}armA`, 'arm', [x, D / 2, zp], [x, 0, zArm(0)], arm, { cat: 'rafter' })
        s.member(`${pre}armB`, 'arm', [x, D / 2, zp], [x, D, zArm(D)], arm, { cat: 'rafter' })
      } else {
        postAt(`${pre}postA`, x, 0, zArm(0) - arm.d / 2)
        postAt(`${pre}postB`, x, D, zArm(D) - arm.d / 2)
        s.member(`${pre}beam`, 'beam', [x, 0, zArm(0)], [x, D, zArm(D)], arm, { cat: 'rafter' })
      }
    }
    if (type === 'four-post' && roof === 'pyramid') {
      const rise = Math.max(600, (Math.min(L, D) / 2) * Math.max(slopeTan, Math.tan(toRad(25))))
      const zc = H - arm.d / 2
      const top: V3 = [L / 2, D / 2, zc + rise]
      const corners: V3[] = [[0, 0, zc], [L, 0, zc], [L, D, zc], [0, D, zc]]
      for (let i = 0; i < 4; i++) {
        s.member(`hip${i}`, `hip rafter ${i + 1}`, corners[i]!, top, arm, { cat: 'rafter' })
        s.member(`eave${i}`, `eave beam ${i + 1}`, corners[i]!, corners[(i + 1) % 4]!, arm, { cat: 'beam' })
        triangle(s, `roof${i}`, `roof panel ${i + 1}`, add(corners[i]!, [0, 0, arm.d / 2]), add(corners[(i + 1) % 4]!, [0, 0, arm.d / 2]), add(top, [0, 0, arm.d / 2]), 6, rm)
      }
      return { metrics: { area, height: H, ridge: H + rise }, dims: [{ a: [0, 0, 0], b: [L, 0, 0], side: -1 }, { a: [L, 0, 0], b: [L, 0, H + rise], side: 1 }] }
    }
    if (roof === 'slats') {
      for (const [k, y] of stations(D, r.n('slatSpacing')).entries()) s.member(`slat${k}`, `slat ${k + 1}`, [-150, y, zArm(y) + arm.d / 2 + 50], [L + 150, y, zArm(y) + arm.d / 2 + 50], PR.rhs(40, 100, 3), { cat: 'purlin' })
    } else if (roof !== 'none') {
      const halves: [number, number][] = butterfly ? [[0, D / 2], [D / 2, D]] : [[0, D]]
      for (const [hi, [y0, y1]] of halves.entries()) {
        for (const [k, y] of stations(y1 - y0, r.n('purlinSpacing')).entries()) {
          const yy = y0 + y
          s.member(`pur${hi}:${k}`, `purlin ${k + 1}`, [0, yy, zRoof(yy) - sheetT - pur.d / 2], [L, yy, zRoof(yy) - sheetT - pur.d / 2], pur, { cat: 'purlin', mat: MAT.galv })
        }
        const ang = toDeg(Math.atan2(zRoof(y1) - zRoof(y0), y1 - y0))
        const sl = Math.hypot(y1 - y0, zRoof(y1) - zRoof(y0))
        for (let i = 0; i < nb; i++) s.box(`roof${hi}:${i}`, `roof ${roof === 'glass' ? 'glazing' : 'sheet'} bay ${i + 1}`, [(xs[i]! + xs[i + 1]!) / 2, (y0 + y1) / 2, (zRoof(y0) + zRoof(y1)) / 2 - sheetT / 2], [xs[i + 1]! - xs[i]! + (i === 0 || i === nb - 1 ? 150 : 0), sl, sheetT], { cat: roof === 'glass' || roof === 'polycarbonate' ? 'skylight' : 'roof-sheet', mat: rm, rot: [ang, 0, 0] })
      }
      if (r.b('gutter')) {
        const gy = butterfly ? D / 2 : D + 100
        s.member('gutter', butterfly ? 'valley gutter' : 'gutter', [0, gy, zRoof(butterfly ? D / 2 : D) - 120], [L, gy, zRoof(butterfly ? D / 2 : D) - 120], { shape: 'RHS', b: 200, d: 150, t: 1.5 }, { cat: 'gutter', mat: MAT.galv })
      }
    }
    if ((type === 'cantilever-post' || type === 'four-post') && r.b('backPanel')) for (let i = 0; i < nb; i++) s.box(`back${i}`, 'back panel', [(xs[i]! + xs[i + 1]!) / 2, (type === 'cantilever-post' ? r.n('postOffset') : 0) + 40, 1250], [xs[i + 1]! - xs[i]! - post.b - 40, 10, 1700], { cat: 'window', mat: MAT.glass })
    if ((type === 'cantilever-post' || type === 'four-post') && r.b('seat')) s.box('seat', 'bench seat', [L / 2, (type === 'cantilever-post' ? r.n('postOffset') : 0) + 350, 450], [Math.min(L - 600, 4000), 400, 40], { cat: 'accessory', mat: MAT.timber })
    if (type === 'cantilever-wall') area = (L * D) / 1e6
    return { metrics: { area, bays: nb, height: H, highest: Math.max(zRoof(0), zRoof(D)) }, attached: type === 'cantilever-wall', dims: [...xs.slice(0, -1).map((x, i) => ({ a: [x, D, 0] as V3, b: [xs[i + 1]!, D, 0] as V3, side: -1 as const })), { a: [L, D, 0], b: [L, D, H], side: 1 }] }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    const t = r.s('type')
    if ((t === 'cantilever-wall' || t === 't-post' || t === 'cantilever-post') && r.n('depth') > 8000) issues.push({ id: 'reach', severity: 'warning', message: `Cantilever reach of ${Math.round(r.n('depth') / 100) / 10} m is long`, hint: 'Long cantilevers need careful design; not assessed here.' })
    if (r.n('slope') < 3 && r.s('roof') !== 'slats' && r.s('roof') !== 'none' && r.s('roof') !== 'pyramid') issues.push({ id: 'flat', severity: 'info', message: 'Roof slope under 3° drains slowly', hint: 'Check the sheet manufacturer’s minimum slope.' })
    return issues
  },
}
