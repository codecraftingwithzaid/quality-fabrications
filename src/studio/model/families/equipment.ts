/** Shells: vertical and horizontal tanks, silos, hoppers, cyclones, stacks, masts and ducts. */
import { MAT } from '../constants'
import { m3ToEuler, toRad } from '../math'
import type { M3 } from '../math'
import type { Profile, V2, V3 } from '../types'
import { basePlate, circle, ladder, PR, railingRun, rect, stations, type RailingOpts, type Sink } from './blocks'
import { bool, ch, cnt, ang, INDICATIVE, len, mat, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue, Reader } from './types'

const N = 40
const ROT_X: V3 = m3ToEuler([0, 0, 1, 1, 0, 0, 0, 1, 0] as M3)
const rail: RailingOpts = { height: 1100, postSpacing: 1500, midRails: 1, infill: 'rails', barSpacing: 120, toePlate: true, top: PR.chs(42.4, 3.2), post: PR.chs(42.4, 3.2), rail: PR.chs(33.7, 3.2) }

function cone(s: Sink, id: string, label: string, z0: number, r0: number, z1: number, r1: number, wall: number, o: { n?: number; square?: boolean; open?: boolean } = {}) {
  const poly = (r: number) => (o.square ? rect(2 * r, 2 * r) : circle(Math.max(0.5, r), o.n ?? N))
  s.loft(id, label, [0, 0, z0], poly(r0), poly(r1), z1 - z0, { cat: 'shell', wall, open: o.open })
}
function nozzles(s: Sink, R: number, z: number, count: number, d: number, start = 120) {
  for (let i = 0; i < count; i++) {
    const a = toRad(start + i * 60)
    const c = Math.cos(a)
    const sn = Math.sin(a)
    s.member(`noz${i + 1}`, `nozzle N${i + 1}`, [(R - 10) * c, (R - 10) * sn, z], [(R + 250) * c, (R + 250) * sn, z], PR.chs(d, 6), { cat: 'accessory' })
    s.cyl(`noz${i + 1}:fl`, `nozzle N${i + 1} flange`, [(R + 250) * c, (R + 250) * sn, z], [(R + 272) * c, (R + 272) * sn, z], d / 2 + 45, { cat: 'accessory' })
  }
}
function legs(s: Sink, r: Reader, R: number, top: number, clearance: number) {
  const n = Math.max(3, r.i('legs'))
  const lp = r.prof('legProfile')
  const rl = R + lp.d / 2
  const pts: V2[] = Array.from({ length: n }, (_, i) => {
    const a = toRad(45 + (i * 360) / n)
    return [rl * Math.cos(a), rl * Math.sin(a)]
  })
  pts.forEach(([x, y], i) => {
    s.member(`leg${i + 1}`, `leg ${i + 1}`, [x, y, 20], [x, y, top], lp, { cat: 'column' })
    basePlate(s, `leg${i + 1}:`, [x, y, 0], lp.d + 150, lp.d + 150, 20, { d: 20, len: 500 })
  })
  if (clearance > 1500) pts.forEach(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % n]!
    s.member(`lb${i + 1}a`, 'leg bracing', [x, y, 300], [x2, y2, clearance - 200], PR.rod(20), { cat: 'bracing' })
    s.member(`lb${i + 1}b`, 'leg bracing', [x2, y2, 300], [x, y, clearance - 200], PR.rod(20), { cat: 'bracing' })
  })
}
function topAccess(s: Sink, r: Reader, R: number, top: number, out = 220) {
  if (r.b('ladder')) ladder(s, 'lad:', [R + out, 0, 0], [1, 0, 0], { height: top, width: 450, rungSpacing: 300, extension: 1100, cage: r.b('cage') && top > 3000, cageStart: 2200, hoopSpacing: 900, cageDepth: 700, stile: PR.flat(65, 12), rung: PR.rod(20), hoop: PR.flat(50, 6) })
  if (r.b('platform')) {
    s.box('plat:deck', 'top platform', [R + 150, 0, top - 4], [1200, 1400, 8], { cat: 'platform', mat: MAT.grating })
    railingRun(s, 'plat:r1:', [R - 450, -700, top], [R + 750, -700, top], rail)
    railingRun(s, 'plat:r2:', [R + 750, -700, top], [R + 750, 700, top], { ...rail, skipStart: true })
    railingRun(s, 'plat:r3:', [R + 750, 700, top], [R - 450, 700, top], { ...rail, skipStart: true })
  }
}
const vol = {
  cyl: (r: number, h: number) => Math.PI * r * r * h,
  frustum: (r0: number, r1: number, h: number) => (Math.PI * h * (r0 * r0 + r0 * r1 + r1 * r1)) / 3,
  box: (w: number, d: number, h: number) => w * d * h,
  pyramid: (a0: number, a1: number, h: number) => (h * (a0 * a0 + a0 * a1 + a1 * a1)) / 3,
}

export const SHELL: FamilyDef = {
  id: 'shell',
  version: 1,
  label: 'Tank, silo, hopper, stack or duct',
  description: 'Cylindrical and conical shells: vertical and horizontal tanks, silos, hoppers, cyclones, chimney stacks, lighting masts and ducts, with supports, ladders, platforms and nozzles.',
  structureType: 'vessel',
  category: 'shell',
  features: ['nozzles', 'hopper', 'legs', 'saddles', 'ladder', 'cage', 'platforms', 'base-plates'],
  notes: [INDICATIVE, 'Shell geometry only. Pressure, liquid or bulk-solid loads, wind, shell buckling and material flow are not assessed. Volumes are geometric, not working capacities.'],
  schema: [
    ch('type', 'Type', 'Type', [['vertical-tank', 'Vertical tank'], ['horizontal-tank', 'Horizontal tank'], ['silo', 'Silo with hopper'], ['hopper', 'Hopper or bin'], ['cyclone', 'Cyclone'], ['stack', 'Chimney stack'], ['mast', 'Lighting mast'], ['duct', 'Duct run']]),
    len('diameter', 'Diameter (or base diameter)', 'Shell', 100, 30000, { when: { key: 'type', is: ['vertical-tank', 'horizontal-tank', 'silo', 'cyclone', 'stack', 'mast'] } }),
    len('height', 'Shell height (or length)', 'Shell', 300, 80000, { when: { key: 'type', is: ['vertical-tank', 'horizontal-tank', 'silo', 'cyclone', 'stack', 'mast', 'hopper'] } }),
    len('wall', 'Wall thickness', 'Shell', 1, 50),
    ch('section', 'Section', 'Shell', [['round', 'Round'], ['square', 'Square']], { when: { key: 'type', is: ['hopper', 'duct'] } }),
    len('width', 'Width', 'Shell', 200, 20000, { when: { key: 'type', is: ['hopper', 'duct'] } }),
    len('ductHeight', 'Duct height', 'Shell', 100, 6000, { when: { key: 'type', is: ['duct'] } }),
    len('length', 'Duct length', 'Shell', 1000, 100000, { when: { key: 'type', is: ['duct'] } }),
    len('topDiameter', 'Top diameter', 'Shell', 50, 20000, { when: { key: 'type', is: ['stack', 'mast'] } }),
    ch('roof', 'Roof', 'Ends', [['cone', 'Cone'], ['flat', 'Flat'], ['dome', 'Shallow dome'], ['open', 'Open']], { when: { key: 'type', is: ['vertical-tank', 'silo'] } }),
    ang('roofSlope', 'Cone roof slope', 'Ends', 5, 40, { when: { key: 'roof', is: ['cone'] } }),
    ch('bottom', 'Bottom', 'Ends', [['flat', 'Flat'], ['cone', 'Cone']], { when: { key: 'type', is: ['vertical-tank'] } }),
    ang('coneAngle', 'Cone wall angle from horizontal', 'Ends', 15, 80, { when: { key: 'type', is: ['vertical-tank', 'silo', 'hopper', 'cyclone'] } }),
    len('outlet', 'Outlet diameter', 'Ends', 50, 3000, { when: { key: 'type', is: ['vertical-tank', 'silo', 'hopper', 'cyclone'] } }),
    ch('heads', 'Heads', 'Ends', [['dished', 'Dished (approximated)'], ['flat', 'Flat']], { when: { key: 'type', is: ['horizontal-tank'] } }),
    ch('support', 'Support', 'Supports', [['ground', 'On a foundation'], ['legs', 'Legs'], ['skirt', 'Skirt'], ['saddles', 'Saddles'], ['posts', 'Posts']]),
    cnt('legs', 'Number of legs', 'Supports', 3, 12, { when: { key: 'support', is: ['legs'] } }),
    prof('legProfile', 'Leg section', 'Supports', { when: { key: 'support', is: ['legs'] } }),
    len('clearance', 'Clearance under the shell', 'Supports', 0, 20000, { when: { key: 'support', is: ['legs', 'skirt', 'saddles', 'posts'] } }),
    len('supportSpacing', 'Support spacing', 'Supports', 1000, 12000, { when: { key: 'type', is: ['duct'] } }),
    bool('ladder', 'Ladder', 'Access', { when: { key: 'type', is: ['vertical-tank', 'silo', 'hopper', 'cyclone', 'stack'] } }),
    bool('cage', 'Ladder cage', 'Access', { when: { key: 'ladder', is: [true] } }),
    bool('platform', 'Top platform', 'Access', { when: { key: 'type', is: ['vertical-tank', 'silo', 'hopper', 'cyclone', 'stack'] } }),
    len('platformLevel', 'Platform level (stack)', 'Access', 1000, 80000, { when: { key: 'type', is: ['stack'] } }),
    cnt('nozzles', 'Nozzles', 'Connections', 0, 6, { when: { key: 'type', is: ['vertical-tank', 'horizontal-tank', 'silo'] } }),
    len('nozzleDiameter', 'Nozzle diameter', 'Connections', 25, 600, { when: { key: 'type', is: ['vertical-tank', 'horizontal-tank', 'silo'] } }),
    bool('manway', 'Manway', 'Connections', { when: { key: 'type', is: ['vertical-tank', 'horizontal-tank', 'silo'] } }),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { type: 'vertical-tank', diameter: 3000, height: 4000, wall: 6, section: 'round', width: 3000, ductHeight: 800, length: 12000, topDiameter: 1500, roof: 'cone', roofSlope: 15, bottom: 'flat', coneAngle: 60, outlet: 300, heads: 'dished', support: 'ground', legs: 4, legProfile: PR.chs(219.1, 8), clearance: 2000, supportSpacing: 3000, ladder: true, cage: true, platform: true, platformLevel: 15000, nozzles: 2, nozzleDiameter: 150, manway: true, material: MAT.steel },
  problem(r) {
    const type = r.s('type')
    const D = type === 'hopper' || type === 'duct' ? r.n('width') : r.n('diameter')
    if (!(D > 0) || !(r.n('wall') > 0)) return 'Diameter (or width) and wall thickness must be greater than zero'
    if (r.n('wall') * 4 > D) return 'The wall is too thick for the diameter'
    if (['vertical-tank', 'silo', 'hopper', 'cyclone'].includes(type) && (type !== 'vertical-tank' || r.s('bottom') === 'cone') && r.n('outlet') >= D) return 'The outlet must be smaller than the shell'
    if ((type === 'stack' || type === 'mast') && !(r.n('topDiameter') > 0)) return 'Top diameter must be greater than zero'
    if (type === 'duct' ? !(r.n('length') > 0 && r.n('ductHeight') > 0) : !(r.n('height') > 0)) return 'Height (or length) must be greater than zero'
    return null
  },
  build(r, s): FamilyOutput {
    const type = r.s('type')
    const t = r.n('wall')
    const sup = r.s('support')
    const clr = sup === 'ground' ? 0 : r.n('clearance')
    if (type === 'horizontal-tank') {
      const D = r.n('diameter')
      const R = D / 2
      const L = r.n('height')
      const zc = Math.max(clr, 300) + R
      s.member('shell', 'shell', [0, 0, zc], [L, 0, zc], PR.chs(D, t), { cat: 'shell' })
      let V = vol.cyl(R - t, L)
      if (r.s('heads') === 'dished') {
        const hd = D / 4
        const steps: [number, number][] = [[0, 1], [0.5, 0.866], [0.8, 0.6], [1, 0.08]]
        for (const [end, x0, sg] of [['A', 0, -1], ['B', L, 1]] as const) {
          for (let k = 0; k < steps.length - 1; k++) {
            const [a0, f0] = steps[k]!
            const [a1, f1] = steps[k + 1]!
            s.loft(`head${end}${k}`, `head ${end}`, [x0 + sg * a0 * hd, 0, zc], circle(R * f0, N), circle(R * f1, N), (a1 - a0) * hd, { cat: 'shell', wall: t, rot: [0, sg * 90, 0] })
          }
        }
        V += 2 * (Math.PI / 6) * D * D * hd * 0.5
      } else for (const [end, x] of [['A', 0], ['B', L]] as const) s.cyl(`head${end}`, `head ${end}`, [x - (end === 'A' ? t : 0), 0, zc], [x + (end === 'B' ? t : 0), 0, zc], R, { cat: 'shell' })
      const sw = 2 * R * Math.sin(toRad(60)) + 100
      const Rr = R + 5
      const outline: V2[] = [[-sw / 2, 0], [sw / 2, 0], [sw / 2, zc - Rr * 0.5]]
      for (let i = 0; i <= 10; i++) {
        const a = toRad(-30 - i * 12)
        outline.push([Rr * Math.cos(a), zc + Rr * Math.sin(a)])
      }
      outline.push([-sw / 2, zc - Rr * 0.5])
      for (const [k, x] of [['A', L * 0.2], ['B', L * 0.8]] as const) s.prism(`saddle${k}`, `saddle ${k}`, [x - 100, 0, 0], outline, 200, { cat: 'base-plate', rot: ROT_X })
      const nz = r.i('nozzles')
      for (let i = 0; i < nz; i++) {
        const x = (L * (i + 1)) / (nz + 1)
        s.member(`noz${i + 1}`, `nozzle N${i + 1}`, [x, 0, zc + R - 10], [x, 0, zc + R + 250], PR.chs(r.n('nozzleDiameter'), 6), { cat: 'accessory' })
        s.cyl(`noz${i + 1}:fl`, `nozzle N${i + 1} flange`, [x, 0, zc + R + 250], [x, 0, zc + R + 272], r.n('nozzleDiameter') / 2 + 45, { cat: 'accessory' })
      }
      if (r.b('manway')) {
        s.member('manway', 'manway', [L * 0.5, 0, zc + R - 10], [L * 0.5, 0, zc + R + 200], PR.chs(600, 8), { cat: 'accessory' })
        s.cyl('manway:fl', 'manway cover', [L * 0.5, 0, zc + R + 200], [L * 0.5, 0, zc + R + 225], 360, { cat: 'accessory' })
      }
      return { metrics: { diameter: D, length: L, volume: V / 1e9, height: zc + R }, dims: [{ a: [0, -R, 0], b: [L, -R, 0], side: -1 }, { a: [L, 0, zc - R], b: [L, 0, zc + R], side: 1 }], views: { sectionY: 0 } }
    }
    if (type === 'duct') {
      const L = r.n('length')
      const w = r.n('width')
      const h = r.n('ductHeight')
      const zc = Math.max(r.n('clearance'), h / 2 + 300)
      const round = r.s('section') === 'round'
      const prof: Profile = round ? PR.chs(w, t) : PR.rhs(w, h, t)
      const segs = stations(L, 1500)
      for (let i = 0; i < segs.length - 1; i++) {
        s.member(`seg${i + 1}`, `duct section ${i + 1}`, [segs[i]!, 0, zc], [segs[i + 1]!, 0, zc], prof, { cat: 'shell' })
        if (i > 0) s.member(`fl${i}`, `flange ${i}`, [segs[i]! - 6, 0, zc], [segs[i]! + 6, 0, zc], round ? PR.chs(w + 80, 40) : PR.rhs(w + 80, h + 80, 40), { cat: 'accessory' })
      }
      const bottom = zc - (round ? w : h) / 2
      for (const [i, x] of stations(L, r.n('supportSpacing')).entries()) {
        if (bottom < 400) break
        s.member(`post${i}`, `support post ${i + 1}`, [x, 0, 15], [x, 0, bottom - 100], PR.shs(100, 4), { cat: 'column' })
        basePlate(s, `post${i}:`, [x, 0, 0], 250, 250, 15, { d: 16, len: 300 })
        s.member(`cradle${i}`, `cradle ${i + 1}`, [x, -w / 2 - 50, bottom - 50], [x, w / 2 + 50, bottom - 50], PR.chan(100, 50, 5), { cat: 'beam' })
      }
      return { metrics: { length: L, width: w, height: round ? w : h, elevation: zc }, dims: [{ a: [0, 0, 0], b: [L, 0, 0], side: -1 }, { a: [L, 0, 0], b: [L, 0, zc], side: 1 }] }
    }
    if (type === 'stack' || type === 'mast') {
      const R0 = r.n('diameter') / 2
      const R1 = r.n('topDiameter') / 2
      const H = r.n('height')
      const n = type === 'mast' ? 16 : N
      if (Math.abs(R0 - R1) < 1) s.member('shell', 'shell', [0, 0, 30], [0, 0, H], PR.chs(2 * R0, t), { cat: 'shell' })
      else cone(s, 'shell', 'tapered shell', 30, R0, H, R1, t, { n, open: true })
      s.member('ring', 'base ring', [0, 0, 0], [0, 0, 30], PR.chs(2 * R0 + 300, 150), { cat: 'base-plate' })
      const nb = Math.max(8, Math.round((Math.PI * 2 * R0) / 500))
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2
        const rr = R0 + 75
        s.cyl(`ab${i}`, `anchor bolt ${i + 1}`, [rr * Math.cos(a), rr * Math.sin(a), -800], [rr * Math.cos(a), rr * Math.sin(a), 80], 12, { cat: 'anchor-bolt', mat: MAT.galv })
      }
      if (type === 'mast') {
        const lr = 1500
        for (let i = 0; i < 8; i++) {
          const a0 = (i / 8) * Math.PI * 2
          const a1 = ((i + 1) / 8) * Math.PI * 2
          s.member(`lr${i}`, 'lantern ring', [lr * Math.cos(a0), lr * Math.sin(a0), H - 400], [lr * Math.cos(a1), lr * Math.sin(a1), H - 400], PR.chs(60.3, 4), { cat: 'accessory' })
          if (i % 2 === 0) s.member(`la${i}`, 'lantern arm', [R1 * Math.cos(a0), R1 * Math.sin(a0), H - 400], [lr * Math.cos(a0), lr * Math.sin(a0), H - 400], PR.chs(48.3, 3.2), { cat: 'accessory' })
          s.box(`lum${i}`, `luminaire ${i + 1}`, [lr * Math.cos(a0), lr * Math.sin(a0), H - 550], [500, 300, 150], { cat: 'accessory', mat: MAT.alu, rot: [0, 0, (a0 * 180) / Math.PI] })
        }
        return { metrics: { height: H, baseDiameter: 2 * R0, topDiameter: 2 * R1 }, dims: [{ a: [R0, 0, 0], b: [R0, 0, H], side: 1 }] }
      }
      const zr = (z: number) => R0 + ((R1 - R0) * z) / H
      if (r.b('ladder')) ladder(s, 'lad:', [zr(0) + 250, 0, 0], [1, 0, 0], { height: H, width: 450, rungSpacing: 300, extension: 1100, cage: r.b('cage'), cageStart: 2200, hoopSpacing: 900, cageDepth: 700, stile: PR.flat(65, 12), rung: PR.rod(20), hoop: PR.flat(50, 6) })
      if (r.b('platform')) {
        const z = Math.min(H - 500, r.n('platformLevel'))
        const ri = zr(z) + 50
        const ro = ri + 900
        for (let i = 0; i < 8; i++) {
          const a0 = (i / 8) * Math.PI * 2
          const a1 = ((i + 1) / 8) * Math.PI * 2
          s.prism(`pl${i}`, 'ring platform', [0, 0, z - 8], [[ri * Math.cos(a0), ri * Math.sin(a0)], [ro * Math.cos(a0), ro * Math.sin(a0)], [ro * Math.cos(a1), ro * Math.sin(a1)], [ri * Math.cos(a1), ri * Math.sin(a1)]], 8, { cat: 'platform', mat: MAT.grating })
          railingRun(s, `pr${i}:`, [ro * Math.cos(a0), ro * Math.sin(a0), z], [ro * Math.cos(a1), ro * Math.sin(a1), z], { ...rail, skipStart: i > 0, toePlate: false })
        }
      }
      return { metrics: { height: H, baseDiameter: 2 * R0, topDiameter: 2 * R1 }, dims: [{ a: [-R0, 0, 0], b: [R0, 0, 0], side: -1 }, { a: [R0, 0, 0], b: [R0, 0, H], side: 1 }] }
    }
    if (type === 'hopper') {
      const square = r.s('section') === 'square'
      const W = r.n('width')
      const R = W / 2
      const ro = r.n('outlet') / 2
      const hc = (R - ro) * Math.tan(toRad(r.n('coneAngle')))
      const z0 = Math.max(clr, 300)
      cone(s, 'hopper', 'hopper', z0, ro, z0 + hc, R, t, { square, open: true })
      const Hb = r.n('height')
      if (square) {
        for (const [k, c, sz] of [['f', [0, -R + t / 2, z0 + hc + Hb / 2], [W, t, Hb]], ['b', [0, R - t / 2, z0 + hc + Hb / 2], [W, t, Hb]], ['l', [-R + t / 2, 0, z0 + hc + Hb / 2], [t, W - 2 * t, Hb]], ['r', [R - t / 2, 0, z0 + hc + Hb / 2], [t, W - 2 * t, Hb]]] as [string, V3, V3][]) s.box(`bin${k}`, 'bin wall', c, sz, { cat: 'shell' })
        const lp = r.prof('legProfile')
        const e = R + lp.b / 2
        ;([[-e, -e], [e, -e], [e, e], [-e, e]] as V2[]).forEach(([x, y], i) => {
          s.member(`leg${i + 1}`, `leg ${i + 1}`, [x, y, 20], [x, y, z0 + hc + Hb], lp, { cat: 'column' })
          basePlate(s, `leg${i + 1}:`, [x, y, 0], lp.b + 150, lp.d + 150, 20, { d: 20, len: 500 })
        })
        ;([[-e, -e, e, -e], [e, -e, e, e], [e, e, -e, e], [-e, e, -e, -e]] as [number, number, number, number][]).forEach(([x0, y0, x1, y1], i) => s.member(`ring${i}`, 'ring beam', [x0, y0, z0 + hc], [x1, y1, z0 + hc], PR.chan(150, 75, 5, 7), { cat: 'beam' }))
      } else {
        s.member('bin', 'bin shell', [0, 0, z0 + hc], [0, 0, z0 + hc + Hb], PR.chs(W, t), { cat: 'shell' })
        legs(s, r, R, z0 + hc + Hb * 0.5, z0)
      }
      topAccess(s, r, R + (square ? 200 : 0), z0 + hc + Hb, 420)
      const V = square ? vol.pyramid(2 * ro, W, hc) + vol.box(W, W, Hb) : vol.frustum(ro, R, hc) + vol.cyl(R, Hb)
      return { metrics: { width: W, height: z0 + hc + Hb, volume: V / 1e9, outlet: 2 * ro }, dims: [{ a: [-R, -R, 0], b: [R, -R, 0], side: -1 }, { a: [R, -R, 0], b: [R, -R, z0], side: 1, level: 0 }, { a: [R, -R, z0], b: [R, -R, z0 + hc + Hb], side: 1, level: 1 }] }
    }
    const D = r.n('diameter')
    const R = D / 2
    const H = r.n('height')
    let z1 = sup === 'legs' || sup === 'skirt' ? clr : 0
    let V = 0
    const coneBottom = type === 'silo' || type === 'cyclone' || (type === 'vertical-tank' && r.s('bottom') === 'cone')
    if (coneBottom) {
      const ro = r.n('outlet') / 2
      const hc = (R - ro) * Math.tan(toRad(r.n('coneAngle')))
      const zb = Math.max(z1, 300)
      cone(s, 'cone', type === 'cyclone' ? 'cone' : 'hopper cone', zb, ro, zb + hc, R, t, { open: true })
      V += vol.frustum(ro, R - t, hc)
      z1 = zb + hc
    } else if (type !== 'cyclone') s.cyl('bottom', 'bottom plate', [0, 0, z1], [0, 0, z1 + t + 2], R + 25, { cat: 'plate' })
    s.member('shell', type === 'cyclone' ? 'barrel' : 'shell', [0, 0, z1], [0, 0, z1 + H], PR.chs(D, t), { cat: 'shell' })
    V += vol.cyl(R - t, H)
    let top = z1 + H
    if (type === 'cyclone') {
      const vf = D * 0.5
      s.member('vortex', 'vortex finder', [0, 0, top - H * 0.6], [0, 0, top + 600], PR.chs(vf, t), { cat: 'shell' })
      s.box('inlet', 'inlet duct', [-R * 0.5, -R + D * 0.125, top - D * 0.25], [D * 0.9, D * 0.25, D * 0.5], { cat: 'shell' })
      s.cyl('cover', 'top cover', [0, 0, top], [0, 0, top + t + 2], R + 25, { cat: 'plate' })
      top += 600
    } else {
      const roof = r.s('roof')
      if (roof === 'cone') {
        const hr = R * Math.tan(toRad(r.n('roofSlope')))
        cone(s, 'roof', 'cone roof', top, R + 25, top + hr, 80, t, { open: true })
        s.member('vent', 'roof vent', [0, 0, top + hr - 20], [0, 0, top + hr + 250], PR.chs(150, 5), { cat: 'accessory' })
        top += hr + 250
      } else if (roof === 'dome') {
        const hd = D * 0.12
        const steps: [number, number][] = [[0, 1], [0.45, 0.82], [0.8, 0.5], [1, 0.05]]
        for (let k = 0; k < steps.length - 1; k++) cone(s, `roof${k}`, 'dome roof', top + steps[k]![0] * hd, (R + 25) * steps[k]![1], top + steps[k + 1]![0] * hd, (R + 25) * steps[k + 1]![1], t, { open: true })
        top += hd
      } else if (roof === 'flat') {
        s.cyl('roof', 'flat roof', [0, 0, top], [0, 0, top + t + 2], R + 25, { cat: 'plate' })
      }
    }
    if (sup === 'legs') legs(s, r, R, Math.min(z1 + 400, z1 + H), z1)
    if (sup === 'skirt' && z1 > 0) {
      s.member('skirt', 'skirt', [0, 0, 25], [0, 0, coneBottom ? z1 - 1 : z1], PR.chs(D, t + 2), { cat: 'shell' })
      s.member('ring', 'base ring', [0, 0, 0], [0, 0, 25], PR.chs(D + 300, 150), { cat: 'base-plate' })
    }
    if (type !== 'cyclone') {
      nozzles(s, R, z1 + H * 0.5, r.i('nozzles'), r.n('nozzleDiameter'))
      if (r.b('manway')) {
        const a = toRad(200)
        s.member('manway', 'manway', [(R - 10) * Math.cos(a), (R - 10) * Math.sin(a), z1 + 900], [(R + 220) * Math.cos(a), (R + 220) * Math.sin(a), z1 + 900], PR.chs(600, 8), { cat: 'accessory' })
        s.cyl('manway:fl', 'manway cover', [(R + 220) * Math.cos(a), (R + 220) * Math.sin(a), z1 + 900], [(R + 245) * Math.cos(a), (R + 245) * Math.sin(a), z1 + 900], 360, { cat: 'accessory' })
      }
    }
    topAccess(s, r, R + (sup === 'legs' ? r.prof('legProfile').d : 0), z1 + H)
    return { metrics: { diameter: D, height: top, shellHeight: H, volume: V / 1e9 }, dims: [{ a: [-R, 0, 0], b: [R, 0, 0], side: -1 }, { a: [R, 0, 0], b: [R, 0, z1], side: 1, level: 0 }, { a: [R, 0, z1], b: [R, 0, z1 + H], side: 1, level: 1 }], views: { sectionY: 0 } }
  },
  checks(r) {
    const issues: FamilyIssue[] = []
    if (r.n('wall') < 3) issues.push({ id: 'wall', severity: 'warning', message: `A ${r.n('wall')} mm wall is very thin for a fabricated shell`, hint: 'Thickness is indicative; the shell has not been designed.' })
    const type = r.s('type')
    if ((type === 'silo' || type === 'hopper') && r.n('coneAngle') < 45) issues.push({ id: 'flow', severity: 'info', message: `Hopper walls at ${r.n('coneAngle')}° are shallow`, hint: 'Material flow is not assessed here.' })
    if (r.s('support') === 'legs' && r.n('clearance') < 500 && type !== 'horizontal-tank') issues.push({ id: 'clearance', severity: 'warning', message: 'Very little clearance under the shell for legs' })
    return issues
  },
}

