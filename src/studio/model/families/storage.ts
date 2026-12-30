/** Racks: pallet racking, shelving, drum racks, cantilever and A-frame racks. */
import { MAT } from '../constants'
import { toRad } from '../math'
import type { V3 } from '../types'
import { PR, stations } from './blocks'
import { bool, ch, cnt, ang, INDICATIVE, len, mat, prof } from './fields'
import type { FamilyDef, FamilyOutput, FamilyIssue } from './types'

const NO_LOAD = 'Load capacities are not assessed. Levels and bay sizes are geometry only.'

export const RACK: FamilyDef = {
  id: 'rack',
  version: 1,
  label: 'Pallet rack or shelving',
  description: 'Upright frames with lacing, beam levels and optional decking for pallet racking, long-span shelving and drum racks.',
  structureType: 'rack',
  category: 'column',
  features: ['shelves', 'decking', 'bracing'],
  notes: [INDICATIVE, NO_LOAD, 'Upright perforations, beam connectors and safety locks are not modelled.'],
  schema: [
    ch('type', 'Type', 'Type', [['pallet', 'Pallet racking'], ['shelving', 'Shelving'], ['drum', 'Drum rack']]),
    cnt('bays', 'Bays', 'Size', 1, 50),
    len('bayWidth', 'Bay width (beam length)', 'Size', 500, 4500),
    len('depth', 'Frame depth', 'Size', 300, 1500),
    len('height', 'Frame height', 'Size', 1000, 15000),
    cnt('levels', 'Beam levels', 'Levels', 1, 12),
    len('firstLevel', 'First beam level', 'Levels', 0, 4000),
    len('levelPitch', 'Level spacing', 'Levels', 250, 3000),
    cnt('rows', 'Rows (back to back)', 'Size', 1, 2),
    len('rowGap', 'Gap between rows', 'Size', 100, 600, { when: { key: 'rows', is: [2] } }),
    prof('upright', 'Upright section', 'Members'),
    prof('beam', 'Beam section', 'Members'),
    ch('lacing', 'Frame lacing', 'Members', [['z', 'Z pattern'], ['x', 'X pattern']]),
    ch('decking', 'Decking', 'Levels', [['none', 'None'], ['mesh', 'Mesh'], ['steel', 'Steel panels']]),
    mat('material', 'Frame material', 'Finish'),
  ],
  defaults: { type: 'pallet', bays: 3, bayWidth: 2700, depth: 1000, height: 6000, levels: 4, firstLevel: 1500, levelPitch: 1500, rows: 1, rowGap: 300, upright: PR.chan(90, 70, 2), beam: PR.rhs(50, 110, 1.8), lacing: 'z', decking: 'none', material: MAT.steel },
  problem(r) {
    if (r.i('bays') < 1 || !(r.n('bayWidth') > 0) || !(r.n('depth') > 0) || !(r.n('height') > 0)) return 'Bays, bay width, depth and height must be greater than zero'
    if (r.i('levels') < 1 || !(r.n('levelPitch') > 0)) return 'At least one beam level is needed'
    return null
  },
  build(r, s): FamilyOutput {
    const type = r.s('type')
    const nb = r.i('bays')
    const bw = r.n('bayWidth')
    const D = r.n('depth')
    const H = r.n('height')
    const up = r.prof('upright')
    const bm = r.prof('beam')
    const rows = Math.max(1, Math.min(2, r.i('rows')))
    const xs = Array.from({ length: nb + 1 }, (_, i) => i * (bw + up.b))
    const levels: number[] = []
    for (let k = 0; k < r.i('levels'); k++) {
      const z = r.n('firstLevel') + k * r.n('levelPitch')
      if (z > H - bm.d / 2) break
      levels.push(type === 'shelving' && k === 0 ? Math.max(bm.d, z) : z)
    }
    const deck = r.s('decking')
    for (let row = 0; row < rows; row++) {
      const y0 = row * (D + r.n('rowGap'))
      const pre = rows > 1 ? `R${row + 1}:` : ''
      xs.forEach((x, i) => {
        for (const [k, y] of [['f', y0], ['b', y0 + D]] as const) {
          s.member(`${pre}up:${i}:${k}`, `upright ${i + 1}${k === 'f' ? ' front' : ' back'}`, [x, y, 10], [x, y, H], up, { cat: 'column', roll: 90 })
          s.box(`${pre}fp:${i}:${k}`, 'foot plate', [x, y, 5], [up.b + 50, up.d + 50, 10], { cat: 'base-plate' })
        }
        const st = stations(H - 300, 600)
        st.forEach((z, k) => {
          const zz = 150 + z
          s.member(`${pre}lh:${i}:${k}`, 'lacing horizontal', [x, y0, zz], [x, y0 + D, zz], PR.chan(30, 20, 1.5), { cat: 'bracing' })
          if (k < st.length - 1) {
            const z2 = 150 + st[k + 1]!
            const flip = r.s('lacing') === 'x' || k % 2 === 0
            s.member(`${pre}ld:${i}:${k}`, 'lacing diagonal', [x, flip ? y0 : y0 + D, zz], [x, flip ? y0 + D : y0, z2], PR.chan(30, 20, 1.5), { cat: 'bracing' })
            if (r.s('lacing') === 'x') s.member(`${pre}lx:${i}:${k}`, 'lacing diagonal', [x, y0 + D, zz], [x, y0, z2], PR.chan(30, 20, 1.5), { cat: 'bracing' })
          }
        })
      })
      for (let i = 0; i < nb; i++) {
        const xa = xs[i]! + up.b / 2
        const xb = xs[i + 1]! - up.b / 2
        levels.forEach((z, k) => {
          const ys = type === 'drum' ? [y0, y0 + D / 3, y0 + (2 * D) / 3, y0 + D] : [y0, y0 + D]
          ys.forEach((y, j) => s.member(`${pre}bm:${i}:${k}:${j}`, type === 'drum' && j > 0 && j < ys.length - 1 ? `cradle rail ${k + 1}` : `beam level ${k + 1}`, [xa, y, z], [xb, y, z], bm, { cat: 'beam' }))
          if (deck !== 'none' || type === 'shelving') s.box(`${pre}dk:${i}:${k}`, `${deck === 'mesh' ? 'mesh' : 'steel'} deck`, [(xa + xb) / 2, y0 + D / 2, z + bm.d / 2 + 15], [xb - xa, D, 30], { cat: deck === 'mesh' ? 'infill' : 'plate', mat: deck === 'mesh' ? MAT.mesh : MAT.galv })
        })
      }
      if (rows === 2 && row === 1) xs.forEach((x, i) => [H * 0.33, H * 0.66].forEach((z, k) => s.member(`spacer:${i}:${k}`, 'row spacer', [x, D, z], [x, D + r.n('rowGap'), z], PR.chan(50, 30, 2), { cat: 'bracing' })))
    }
    const length = xs[nb]!
    return {
      metrics: { length, depth: rows * D + (rows - 1) * r.n('rowGap'), height: H, bayLevels: nb * levels.length * rows, levels: levels.length },
      grids: { x: xs.map((x, i) => ({ label: String(i + 1), pos: x })), y: [{ label: 'A', pos: 0 }, { label: 'B', pos: D }] },
      dims: [...xs.slice(0, -1).map((x, i) => ({ a: [x, 0, 0] as V3, b: [xs[i + 1]!, 0, 0] as V3, side: -1 as const })), ...levels.map((z, k) => ({ a: [length, 0, 0] as V3, b: [length, 0, z] as V3, side: 1 as const, level: k }))],
    }
  },
  checks(r, out) {
    const issues: FamilyIssue[] = []
    if (out.metrics.levels! < r.i('levels')) issues.push({ id: 'levels', severity: 'warning', message: `Only ${out.metrics.levels} of ${r.i('levels')} beam levels fit within the frame height` })
    if (r.i('rows') === 1 && r.n('height') / r.n('depth') > 6) issues.push({ id: 'slender', severity: 'warning', message: 'Tall, narrow single-row frames are usually fixed or tied back', hint: 'Not assessed here. Plan the fixing or back-to-back rows.' })
    return issues
  },
}

export const CANTILEVER_RACK: FamilyDef = {
  id: 'cantilever-rack',
  version: 1,
  label: 'Cantilever or A-frame rack',
  description: 'Single or double-sided cantilever racks for long stock, and A-frame racks for sheet and plate.',
  structureType: 'rack',
  category: 'column',
  features: ['cantilever', 'bracing', 'base-plates'],
  notes: [INDICATIVE, NO_LOAD, 'Arm end stops and connections are schematic.'],
  schema: [
    ch('type', 'Type', 'Type', [['single', 'Single-sided'], ['double', 'Double-sided'], ['a-frame', 'A-frame']]),
    cnt('columns', 'Columns', 'Size', 2, 20),
    len('columnSpacing', 'Column spacing', 'Size', 500, 3000),
    len('height', 'Height', 'Size', 1000, 8000),
    cnt('arms', 'Arm levels', 'Arms', 1, 12, { when: { key: 'type', is: ['single', 'double'] } }),
    len('armLength', 'Arm length', 'Arms', 200, 2000),
    len('firstArm', 'First arm level', 'Arms', 100, 2000, { when: { key: 'type', is: ['single', 'double'] } }),
    ang('incline', 'Arm incline', 'Arms', 0, 5, { when: { key: 'type', is: ['single', 'double'] } }),
    ang('frameAngle', 'Frame lean from vertical', 'Arms', 3, 20, { when: { key: 'type', is: ['a-frame'] } }),
    prof('column', 'Column section', 'Members'),
    prof('arm', 'Arm section', 'Members'),
    bool('bracing', 'Bracing between columns', 'Members'),
    mat('material', 'Material', 'Finish'),
  ],
  defaults: { type: 'single', columns: 3, columnSpacing: 1200, height: 3000, arms: 4, armLength: 1000, firstArm: 400, incline: 2, frameAngle: 10, column: PR.ib(200, 100, 5.5, 8), arm: PR.rhs(50, 100, 4), bracing: true, material: MAT.steel },
  problem: (r) => (r.i('columns') >= 2 && r.n('columnSpacing') > 0 && r.n('height') > 0 && r.n('armLength') > 0 ? null : 'Columns, spacing, height and arm length must be set'),
  build(r, s): FamilyOutput {
    const type = r.s('type')
    const nc = r.i('columns')
    const sp = r.n('columnSpacing')
    const H = r.n('height')
    const A = r.n('armLength')
    const col = r.prof('column')
    const arm = r.prof('arm')
    const xs = Array.from({ length: nc }, (_, i) => i * sp)
    const base = PR.ib(200, 100, 5.5, 8)
    let arms = 0
    if (type === 'a-frame') {
      const lean = Math.tan(toRad(r.n('frameAngle'))) * H
      for (const [i, x] of xs.entries()) {
        s.member(`base:${i}`, 'base beam', [x, -lean - A, base.d / 2], [x, lean + A, base.d / 2], base, { cat: 'beam' })
        for (const [k, sg] of [['a', -1], ['b', 1]] as const) {
          s.member(`leg:${i}:${k}`, 'frame leg', [x, sg * lean, base.d], [x, sg * 60, H], col, { cat: 'column' })
          s.member(`ledge:${i}:${k}`, 'bottom ledge', [x, sg * lean, base.d + 250], [x, sg * (lean + A), base.d + 250 + 80], arm, { cat: 'beam' })
          arms++
        }
      }
      for (const z of [H * 0.4, H - 100]) s.member(`spine${Math.round(z)}`, 'spine tie', [0, 0, z], [xs[nc - 1]!, 0, z], PR.rhs(60, 60, 3), { cat: 'beam' })
      return { metrics: { columns: nc, arms, height: H, length: xs[nc - 1]! }, dims: [{ a: [0, 0, 0], b: [xs[nc - 1]!, 0, 0], side: -1 }] }
    }
    const double = type === 'double'
    const n = r.i('arms')
    const top = H - arm.d
    const zs = Array.from({ length: n }, (_, k) => (n === 1 ? r.n('firstArm') : r.n('firstArm') + ((top - r.n('firstArm')) * k) / (n - 1)))
    const rise = Math.tan(toRad(r.n('incline'))) * A
    for (const [i, x] of xs.entries()) {
      s.member(`base:${i}`, 'base', [x, double ? -A - 150 : -150, base.d / 2], [x, A + 150, base.d / 2], base, { cat: 'beam' })
      s.member(`col:${i}`, 'column', [x, 0, base.d], [x, 0, H], col, { cat: 'column', roll: 90 })
      for (const [k, z] of zs.entries()) for (const sg of double ? [1, -1] : [1]) {
        s.member(`arm:${i}:${k}:${sg > 0 ? 'f' : 'b'}`, `arm ${k + 1}`, [x, sg * (col.d / 2), z], [x, sg * (col.d / 2 + A), z + rise], arm, { cat: 'beam' })
        s.box(`stop:${i}:${k}:${sg > 0 ? 'f' : 'b'}`, 'end stop', [x, sg * (col.d / 2 + A - 10), z + rise + arm.d / 2 + 40], [arm.b, 20, 80], { cat: 'plate' })
        arms++
      }
    }
    if (r.b('bracing')) for (let i = 0; i < nc - 1; i++) {
      const [a, b] = [xs[i]!, xs[i + 1]!]
      for (const z of [base.d + 200, H - 150]) s.member(`tie:${i}:${Math.round(z)}`, 'horizontal tie', [a, 0, z], [b, 0, z], PR.rhs(60, 60, 3), { cat: 'bracing' })
      s.member(`brc:${i}:a`, 'bracing', [a, 0, base.d + 200], [b, 0, H - 150], PR.ang(50, 5), { cat: 'bracing' })
      s.member(`brc:${i}:b`, 'bracing', [b, 0, base.d + 200], [a, 0, H - 150], PR.ang(50, 5), { cat: 'bracing' })
    }
    return { metrics: { columns: nc, arms, height: H, length: xs[nc - 1]! }, dims: [...xs.slice(0, -1).map((x, i) => ({ a: [x, 0, 0] as V3, b: [xs[i + 1]!, 0, 0] as V3, side: -1 as const })), { a: [0, 0, 0], b: [0, 0, H], side: 1 }] }
  },
  checks(r) {
    return r.n('armLength') > 1500 ? [{ id: 'arm', severity: 'info', message: `Arms of ${Math.round(r.n('armLength'))} mm are long`, hint: 'Long arms need heavier sections; this is not assessed here.' }] : []
  },
}
