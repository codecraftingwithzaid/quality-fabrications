import { add, applyM3, clamp, dist, eulerToM3, len, mul, norm, sub, subtractIntervals, toDeg, toRad } from './math'
import { profileExtents } from './profiles'
import { boundsOf, shapeCorners } from './shapes'
import { CATEGORY_LAYER, MAT } from './constants'
import { assemblyParts } from './families/assembly'
import type { AssemblyInfo, DesignModel, Element, Generated, GridLine, Issue, KeyValues, OpeningElement, Part, PartCategory, PartShape, Profile, StructureParams, V2, V3, WallSide } from './types'

export { CATEGORY_LABELS, CATEGORY_LAYER, DEFAULT_LAYERS, LAYER, MAT } from './constants'

/* ------------------------------------------------------------- Roof line */
export interface RoofGeom {
  /** Rafter / top-chord centreline in the frame plane, (x, z), ordered by x. */
  pts: V2[]
  /** Segment indices per slope (purlins and bracing are laid out per slope). */
  groups: number[][]
  zAt: (x: number) => number
}

export function roofGeometry(p: StructureParams): RoofGeom {
  const W = p.width
  const e = p.eaveHeight + (p.frame.system === 'truss' ? p.frame.trussDepth : 0)
  const t = Math.tan(toRad(clamp(p.roof.pitch, 0, 60)))
  let pts: V2[]
  let groups: number[][]
  const spans = spanCount(p)
  if (spans > 1 && p.roof.type === 'gable') {
    const sw = W / spans
    pts = [[0, e]]
    for (let k = 0; k < spans; k++) pts.push([k * sw + sw / 2, e + (sw / 2) * t], [(k + 1) * sw, e])
    groups = pts.slice(0, -1).map((_, i) => [i])
    return { pts, groups, zAt: zAtOf(pts) }
  }
  switch (p.roof.type) {
    case 'gable':
      pts = [[0, e], [W / 2, e + (W / 2) * t], [W, e]]
      groups = [[0], [1]]
      break
    case 'mono':
      pts = [[0, e], [W, e + W * t]]
      groups = [[0]]
      break
    case 'flat':
      pts = [[0, e], [W, e]]
      groups = [[0]]
      break
    case 'curved': {
      const rise = clamp(p.roof.rise, 1, W / 2)
      const R = (W * W) / 4 / (2 * rise) + rise / 2
      const cz = e + rise - R
      const half = Math.asin(clamp(W / 2 / R, -1, 1))
      const n = Math.max(4, Math.round((p.roof.segments || 12) / 2) * 2)
      pts = Array.from({ length: n + 1 }, (_, i) => {
        const a = -half + (2 * half * i) / n
        return [W / 2 + R * Math.sin(a), cz + R * Math.cos(a)] as V2
      })
      pts[0] = [0, e]
      pts[n] = [W, e]
      groups = [Array.from({ length: n }, (_, i) => i)]
      break
    }
  }
  return { pts, groups, zAt: zAtOf(pts) }
}
const zAtOf = (pts: V2[]) => (x: number) => {
  if (x <= pts[0]![0]) return pts[0]![1]
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i]!
    const [x1, z1] = pts[i + 1]!
    if (x <= x1) return x1 === x0 ? z1 : z0 + ((x - x0) / (x1 - x0)) * (z1 - z0)
  }
  return pts[pts.length - 1]![1]
}
/** Number of equal spans (1 unless a gable or flat roof asks for more). */
export const spanCount = (p: StructureParams) => (p.roof.type === 'gable' || p.roof.type === 'flat' ? Math.max(1, Math.min(8, Math.round(p.spans ?? 1))) : 1)
/** x positions of internal column lines for multi-span sheds. */
export const internalLines = (p: StructureParams) => {
  const n = spanCount(p)
  return Array.from({ length: n - 1 }, (_, k) => (p.width * (k + 1)) / n)
}

export interface GroupPath {
  segs: { a: V2; b: V2; len: number; s0: number }[]
  length: number
}
export function groupPath(roof: RoofGeom, group: number[]): GroupPath {
  let s = 0
  const segs = group.map((i) => {
    const a = roof.pts[i]!
    const b = roof.pts[i + 1]!
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const seg = { a, b, len: l, s0: s }
    s += l
    return seg
  })
  return { segs, length: s }
}
export function pointOnGroup(path: GroupPath, s: number): { p: V2; t: V2 } {
  const seg = path.segs.find((g) => s <= g.s0 + g.len + 1e-9) ?? path.segs[path.segs.length - 1]!
  const k = seg.len < 1e-9 ? 0 : (s - seg.s0) / seg.len
  const t: V2 = seg.len < 1e-9 ? [1, 0] : [(seg.b[0] - seg.a[0]) / seg.len, (seg.b[1] - seg.a[1]) / seg.len]
  return { p: [seg.a[0] + (seg.b[0] - seg.a[0]) * k, seg.a[1] + (seg.b[1] - seg.a[1]) * k], t }
}

/* -------------------------------------------------------------- Context */
/** Wall planes and envelope offsets used to host openings. */
export interface StructureContext {
  L: number
  W: number
  pd: number
  /** Outer face of the wall framing (cladding sits outside this). */
  faces: Record<WallSide, number>
  zAt: (x: number) => number
  wallTop: (wall: WallSide, along: number) => number
}

export function structureContext(p: StructureParams): StructureContext {
  const roof = roofGeometry(p)
  const truss = p.frame.system === 'truss'
  const colD = p.frame.column.d
  const girtD = profileExtents(p.girts.profile)[1]
  const walls = p.cladding.walls
  const sideOff = colD / 2 + (p.girts.sides && walls !== 'none' ? girtD : 0)
  const endHalf = Math.max(p.frame.column.b / 2, p.endWalls.posts > 0 ? p.endWalls.post.d / 2 : 0)
  const endOff = endHalf + (p.girts.ends && walls !== 'none' ? girtD : 0)
  const rafD = profileExtents(truss ? p.frame.chord : p.frame.rafter)[1]
  return {
    L: p.length,
    W: p.width,
    pd: p.cladding.profileDepth,
    faces: { left: -sideOff, right: p.width + sideOff, front: -endOff, rear: p.length + endOff },
    zAt: roof.zAt,
    wallTop: (wall, along) => (wall === 'left' ? (truss ? p.eaveHeight : roof.zAt(0)) : wall === 'right' ? (truss ? p.eaveHeight : roof.zAt(p.width)) : roof.zAt(clamp(along, 0, p.width)) - rafD / 2),
  }
}

/* ------------------------------------------------------------- Generate */
export function generate(model: DesignModel): Generated {
  const parts: Part[] = []
  const issues: Issue[] = []
  let grids: { x: GridLine[]; y: GridLine[] } = { x: [], y: [] }
  let key: KeyValues | null = null
  const s = model.structure
  let ctx: StructureContext | null = null
  if (s) {
    const problem = structureProblem(s)
    if (problem) {
      issues.push({ id: 'gen:invalid', severity: 'error', category: 'geometry', message: problem, targets: [], hint: 'Correct the structure parameters to regenerate the model.' })
    } else {
      const r = buildStructure(s, model.elements, parts)
      grids = r.grids
      key = r.key
      ctx = structureContext(s)
      applyOverrides(parts, model.overrides, s.materials.finish)
    }
  }
  const assemblies: Record<string, AssemblyInfo> = {}
  let assemblyGrids: Generated['grids'] | null = null
  for (const el of model.elements) {
    if (el.kind === 'assembly') {
      const r = assemblyParts(el, ctx)
      parts.push(...r.parts)
      issues.push(...r.issues)
      if (r.info) assemblies[el.id] = r.info
      if (!assemblyGrids && r.grids) assemblyGrids = r.grids
      continue
    }
    try {
      parts.push(...elementParts(el, ctx))
    } catch {
      issues.push({ id: `gen:${el.id}`, severity: 'error', category: 'geometry', message: `${el.name} could not be generated`, targets: [el.id] })
    }
  }
  // Without a shed, the first assembly with a column grid provides the grid lines.
  if (!s && assemblyGrids) grids = assemblyGrids
  const corners = parts.filter((p) => !p.hidden).flatMap((p) => shapeCorners(p.shape))
  const bounds = corners.length ? boundsOf(corners) : { min: [0, 0, 0] as V3, max: [10000, 10000, 3000] as V3 }
  const out: Generated = { parts, grids, key, bounds, issues }
  if (Object.keys(assemblies).length) out.assemblies = assemblies
  return out
}

/** Hard problems that make the structure impossible to build. Range checks live in validate.ts. */
export function structureProblem(p: StructureParams): string | null {
  const pos = (n: number) => Number.isFinite(n) && n > 0
  if (!pos(p.length) || !pos(p.width) || !pos(p.eaveHeight)) return 'Length, width and eave height must be greater than zero'
  if (!Number.isFinite(p.bays) || p.bays < 1) return 'Bay count must be at least 1'
  if (p.bays > 200) return 'Bay count above 200 is not supported'
  if (p.roof.type === 'curved' && !(p.roof.rise > 0)) return 'Curved roofs need a rise greater than zero'
  if (!Number.isFinite(p.roof.pitch) || p.roof.pitch < 0 || p.roof.pitch > 60) return 'Roof pitch must be between 0° and 60°'
  if (p.frame.system === 'truss' && !(p.frame.trussDepth > 0)) return 'Truss depth must be greater than zero'
  if ((p.spans ?? 1) > 1 && p.roof.type !== 'gable' && p.roof.type !== 'flat') return 'Multiple spans need a gable or flat roof'
  if ((p.spans ?? 1) > 8) return 'More than 8 spans is not supported'
  if (p.crane?.enabled && !(p.crane.railLevel > 1000 && p.crane.railLevel < p.eaveHeight - 300)) return 'The crane rail level must be between 1 m and 300 mm below the eave'
  return null
}

type PartInput = Omit<Part, 'source' | 'hidden' | 'locked' | 'layerId'> & { layerId?: string }

function buildStructure(p: StructureParams, elements: Element[], parts: Part[]) {
  const L = p.length
  const W = p.width
  const H = p.eaveHeight
  const bays = Math.max(1, Math.round(p.bays))
  const bay = L / bays
  const ys = Array.from({ length: bays + 1 }, (_, i) => i * bay)
  const truss = p.frame.system === 'truss'
  const roof = roofGeometry(p)
  const M = p.materials
  const col = p.frame.column
  const bpT = Math.max(1, p.basePlate.thickness)
  const rafProfile = truss ? p.frame.chord : p.frame.rafter
  const rafD = profileExtents(rafProfile)[1]
  const pur = p.purlins.profile
  const purD = profileExtents(pur)[1]
  const girt = p.girts.profile
  const girtD = profileExtents(girt)[1]
  const pd = Math.max(1, p.cladding.profileDepth)
  const walls = p.cladding.walls
  const sideGirts = p.girts.sides && walls !== 'none'
  const endGirts = p.girts.ends && walls !== 'none'
  const colTop = (x: number) => (truss ? H : roof.zAt(x))
  const gx = (x: number) => (x <= 0 ? 'A' : 'B')
  const openings = elements.filter((e): e is OpeningElement => e.kind === 'opening')
  const openingsOn = (wall: WallSide) => openings.filter((o) => o.wall === wall).map((o) => ({ a: o.offset - o.width / 2, b: o.offset + o.width / 2, z0: o.sill, z1: o.sill + o.height }))

  const push = (part: PartInput) => parts.push({ source: 'structure', hidden: false, locked: false, layerId: part.layerId ?? CATEGORY_LAYER[part.category], ...part })
  const member = (id: string, category: PartCategory, label: string, start: V3, end: V3, profile: Profile, roll: number, materialId: string, meta: Part['meta'] = {}, driven?: string[]) =>
    push({ id, category, label, shape: { type: 'member', start, end, profile, roll }, materialId, meta: { ...meta, length: Math.round(dist(start, end)) }, driven })
  const box = (id: string, category: PartCategory, label: string, center: V3, size: V3, rotation: V3, materialId: string, meta: Part['meta'] = {}, driven?: string[]) =>
    push({ id, category, label, shape: { type: 'box', center, size, rotation }, materialId, meta, driven })

  /* Columns */
  const supports: { id: string; x: number; y: number; label: string }[] = []
  const inner = internalLines(p)
  const letter = (k: number) => String.fromCharCode(65 + k)
  ys.forEach((y, i) => {
    for (const [x, s] of [[0, 'L'], [W, 'R']] as const) {
      const id = `col:F${i + 1}:${s}`
      const g = inner.length && x > 0 ? letter(inner.length + 1) : gx(x)
      member(id, 'column', `Column ${g}/${i + 1}`, [x, y, bpT], [x, y, colTop(x)], col, 0, M.steel, { frame: i + 1, grid: `${g}/${i + 1}` }, ['eaveHeight', 'frame.column'])
      supports.push({ id, x, y, label: `${g}/${i + 1}` })
    }
    inner.forEach((x, k) => {
      const id = `col:F${i + 1}:M${k + 1}`
      const g = letter(k + 1)
      member(id, 'column', `Column ${g}/${i + 1}`, [x, y, bpT], [x, y, colTop(x)], col, 0, M.steel, { frame: i + 1, grid: `${g}/${i + 1}` }, ['spans', 'frame.column'])
      supports.push({ id, x, y, label: `${g}/${i + 1}` })
    })
  })
  /* End wall posts */
  const posts = clamp(Math.round(p.endWalls.posts), 0, 12)
  const postXs = Array.from({ length: posts }, (_, k) => (W * (k + 1)) / (posts + 1)).filter((x) => !inner.some((c) => Math.abs(c - x) < 300))
  for (const [fi, y, side] of [[0, 0, 'front'], [bays, L, 'rear']] as const) {
    postXs.forEach((x, k) => {
      const id = `post:F${fi + 1}:${k + 1}`
      const top = truss ? H : roof.zAt(x) - rafD / 2
      member(id, 'column', `End wall post ${side} ${k + 1}`, [x, y, bpT], [x, y, top], p.endWalls.post, 90, M.steel, { frame: fi + 1 }, ['endWalls.posts'])
      supports.push({ id, x, y, label: `${side === 'front' ? 'F' : 'R'}${k + 1}` })
    })
  }
  /* Rafters or trusses */
  ys.forEach((y, i) => {
    if (!truss) {
      for (let j = 0; j < roof.pts.length - 1; j++) {
        const a = roof.pts[j]!
        const b = roof.pts[j + 1]!
        member(`raf:F${i + 1}:${j + 1}`, 'rafter', `Rafter ${i + 1}.${j + 1}`, [a[0], y, a[1]], [b[0], y, b[1]], p.frame.rafter, 0, M.steel, { frame: i + 1 }, ['width', 'roof.pitch', 'frame.rafter'])
      }
      return
    }
    for (let j = 0; j < roof.pts.length - 1; j++) {
      const a = roof.pts[j]!
      const b = roof.pts[j + 1]!
      member(`tc:F${i + 1}:${j + 1}`, 'truss', `Truss ${i + 1} top chord ${j + 1}`, [a[0], y, a[1]], [b[0], y, b[1]], p.frame.chord, 0, M.steel, { frame: i + 1 }, ['frame.trussDepth'])
    }
    if (inner.length) {
      const nsp = inner.length + 1
      const sw = W / nsp
      const n = Math.max(2, Math.round(p.frame.trussPanels / nsp / 2) * 2)
      for (let k = 0; k < nsp; k++) {
        const x0 = k * sw
        member(`bc:F${i + 1}:S${k + 1}`, 'truss', `Truss ${i + 1}.${k + 1} bottom chord`, [x0, y, H], [x0 + sw, y, H], p.frame.chord, 0, M.steel, { frame: i + 1 })
        for (let q = 0; q <= n; q++) {
          const x = x0 + (sw * q) / n
          const top = roof.zAt(x)
          if (top - H > 1) member(`tv:F${i + 1}:S${k + 1}:${q}`, 'truss', `Truss ${i + 1}.${k + 1} vertical ${q}`, [x, y, H], [x, y, top], p.frame.web, 0, M.steel, { frame: i + 1 })
        }
        for (let q = 0; q < n; q++) {
          const xa = x0 + (sw * q) / n
          const xb = x0 + (sw * (q + 1)) / n
          const [a, b]: [V3, V3] = q < n / 2 ? [[xa, y, roof.zAt(xa)], [xb, y, H]] : [[xa, y, H], [xb, y, roof.zAt(xb)]]
          member(`td:F${i + 1}:S${k + 1}:${q + 1}`, 'truss', `Truss ${i + 1}.${k + 1} diagonal ${q + 1}`, a, b, p.frame.web, 0, M.steel, { frame: i + 1 })
        }
      }
      return
    }
    member(`bc:F${i + 1}`, 'truss', `Truss ${i + 1} bottom chord`, [0, y, H], [W, y, H], p.frame.chord, 0, M.steel, { frame: i + 1 })
    const n = Math.max(2, Math.round(p.frame.trussPanels / 2) * 2)
    for (let k = 0; k <= n; k++) {
      const x = (W * k) / n
      const top = roof.zAt(x)
      if (top - H > 1) member(`tv:F${i + 1}:${k}`, 'truss', `Truss ${i + 1} vertical ${k}`, [x, y, H], [x, y, top], p.frame.web, 0, M.steel, { frame: i + 1 })
    }
    for (let k = 0; k < n; k++) {
      const x0 = (W * k) / n
      const x1 = (W * (k + 1)) / n
      const [a, b]: [V3, V3] = k < n / 2 ? [[x0, y, roof.zAt(x0)], [x1, y, H]] : [[x0, y, H], [x1, y, roof.zAt(x1)]]
      member(`td:F${i + 1}:${k + 1}`, 'truss', `Truss ${i + 1} diagonal ${k + 1}`, a, b, p.frame.web, 0, M.steel, { frame: i + 1 })
    }
  })
  /* Purlins */
  let purlinsPerSlope = 0
  if (p.purlins.spacing > 0) {
    roof.groups.forEach((g, gi) => {
      const path = groupPath(roof, g)
      const S = path.length
      const edge = Math.min(150, S / 4)
      const n = Math.max(2, Math.ceil((S - 2 * edge) / p.purlins.spacing - 1e-9) + 1)
      if (gi === 0) purlinsPerSlope = n
      for (let k = 0; k < n; k++) {
        const { p: pt, t } = pointOnGroup(path, edge + ((S - 2 * edge) * k) / (n - 1))
        const nrm: V2 = [-t[1], t[0]]
        const off = rafD / 2 + purD / 2
        const cx = pt[0] + nrm[0] * off
        const cz = pt[1] + nrm[1] * off
        const roll = toDeg(Math.atan2(t[1], t[0]))
        for (let b = 0; b < bays; b++) member(`pur:B${b + 1}:${gi + 1}.${k + 1}`, 'purlin', `Purlin ${gi + 1}.${k + 1} · bay ${b + 1}`, [cx, ys[b]!, cz], [cx, ys[b + 1]!, cz], pur, roll, M.secondary, { bay: b + 1 }, ['purlins.spacing', 'purlins.profile'])
      }
    })
  }
  /* Eave struts */
  for (const [x, s] of [[0, 'L'], [W, 'R']] as const) {
    for (let b = 0; b < bays; b++) member(`eave:${s}:B${b + 1}`, 'eave-strut', `Eave strut ${s === 'L' ? 'A' : 'B'} · bay ${b + 1}`, [x, ys[b]!, colTop(x)], [x, ys[b + 1]!, colTop(x)], pur, 0, M.secondary, { bay: b + 1 })
  }
  /* Side girts */
  let girtLevels = 0
  if (sideGirts && p.girts.spacing > 0) {
    for (const [x, wall] of [[0, 'left'], [W, 'right']] as const) {
      const top = (walls === 'partial' ? Math.min(p.cladding.wallHeight, colTop(x)) : colTop(x)) - 150
      const levels: number[] = []
      for (let z = p.girts.spacing; z <= top; z += p.girts.spacing) levels.push(z)
      girtLevels = Math.max(girtLevels, levels.length)
      const xo = x === 0 ? -(col.d / 2 + girtD / 2) : W + col.d / 2 + girtD / 2
      const ops = openingsOn(wall)
      for (let b = 0; b < bays; b++)
        levels.forEach((z, k) => {
          const pieces = subtractIntervals(ys[b]!, ys[b + 1]!, ops.filter((o) => o.z0 < z && o.z1 > z).map((o) => [o.a, o.b] as [number, number]), 100)
          pieces.forEach(([a, c], pi) => member(`girt:${wall}:B${b + 1}:${k + 1}${pieces.length > 1 ? `.${pi + 1}` : ''}`, 'girt', `Girt ${wall} level ${k + 1} · bay ${b + 1}`, [xo, a, z], [xo, c, z], girt, 90, M.secondary, { bay: b + 1, level: z }, ['girts.spacing']))
        })
    }
  }
  /* End wall girts */
  if (endGirts && p.girts.spacing > 0) {
    const endHalf = Math.max(col.b / 2, posts > 0 ? p.endWalls.post.d / 2 : 0)
    for (const wall of ['front', 'rear'] as const) {
      const xs = [0, ...postXs, W]
      const yo = wall === 'front' ? -(endHalf + girtD / 2) : L + endHalf + girtD / 2
      const ops = openingsOn(wall)
      for (let si = 0; si < xs.length - 1; si++) {
        const xa = xs[si]!
        const xb = xs[si + 1]!
        const roofLimit = Math.min(roof.zAt(xa), roof.zAt(xb)) - rafD
        const limit = (walls === 'partial' ? Math.min(p.cladding.wallHeight, roofLimit) : roofLimit) - 150
        let k = 0
        for (let z = p.girts.spacing; z <= limit; z += p.girts.spacing, k++) {
          const pieces = subtractIntervals(xa, xb, ops.filter((o) => o.z0 < z && o.z1 > z).map((o) => [o.a, o.b] as [number, number]), 100)
          pieces.forEach(([a, c], pi) => member(`girt:${wall}:S${si + 1}:${k + 1}${pieces.length > 1 ? `.${pi + 1}` : ''}`, 'girt', `Girt ${wall} level ${k + 1} · span ${si + 1}`, [a, yo, z], [c, yo, z], girt, 90, M.secondary, { level: z }, ['girts.spacing']))
        }
      }
    }
  }
  /* Bracing */
  const braced = p.bracing.pattern === 'all' ? ys.slice(0, -1).map((_, i) => i) : p.bracing.pattern === 'alternate' ? ys.slice(0, -1).map((_, i) => i).filter((i) => i % 2 === 0) : bays >= 3 ? [0, bays - 1] : [0]
  const br = p.bracing.profile
  const brD = profileExtents(br)[1]
  if (p.bracing.roof) {
    const last = roof.pts.length - 1
    const halves: [V2, V2][] = p.roof.type === 'curved' ? [[roof.pts[0]!, roof.pts[last / 2]!], [roof.pts[last / 2]!, roof.pts[last]!]] : roof.groups.map((g) => [roof.pts[g[0]!]!, roof.pts[g[g.length - 1]! + 1]!])
    halves.forEach(([a0, b0], h) => {
      const t = norm([b0[0] - a0[0], 0, b0[1] - a0[1]])
      const off = rafD / 2 + brD / 2
      const a: V2 = [a0[0] - t[2] * off, a0[1] + t[0] * off]
      const b: V2 = [b0[0] - t[2] * off, b0[1] + t[0] * off]
      for (const bi of braced) {
        member(`brc:roof:B${bi + 1}:${h + 1}:a`, 'bracing', `Roof bracing bay ${bi + 1}`, [a[0], ys[bi]!, a[1]], [b[0], ys[bi + 1]!, b[1]], br, 0, M.secondary, { bay: bi + 1 }, ['bracing.pattern'])
        member(`brc:roof:B${bi + 1}:${h + 1}:b`, 'bracing', `Roof bracing bay ${bi + 1}`, [b[0], ys[bi]!, b[1]], [a[0], ys[bi + 1]!, a[1]], br, 0, M.secondary, { bay: bi + 1 }, ['bracing.pattern'])
      }
    })
  }
  if (p.bracing.walls) {
    for (const [x, s] of [[0, 'A'], [W, 'B']] as const) {
      const top = colTop(x) - 300
      const base = bpT + 300
      for (const bi of braced) {
        member(`brc:wall:${s}:B${bi + 1}:a`, 'bracing', `Wall bracing ${s} · bay ${bi + 1}`, [x, ys[bi]!, base], [x, ys[bi + 1]!, top], br, 0, M.secondary, { bay: bi + 1 }, ['bracing.pattern'])
        member(`brc:wall:${s}:B${bi + 1}:b`, 'bracing', `Wall bracing ${s} · bay ${bi + 1}`, [x, ys[bi + 1]!, base], [x, ys[bi]!, top], br, 0, M.secondary, { bay: bi + 1 }, ['bracing.pattern'])
      }
    }
  }
  /* Base plates, anchor bolts, conceptual foundations */
  const bp = p.basePlate
  for (const sp of supports) {
    box(`bp:${sp.id}`, 'base-plate', `Base plate ${sp.label}`, [sp.x, sp.y, bpT / 2], [bp.length, bp.width, bpT], [0, 0, 0], M.steel, { grid: sp.label }, ['basePlate'])
    if (p.anchorBolts.enabled) {
      const dx = Math.max(10, bp.length / 2 - 50)
      const dy = Math.max(10, bp.width / 2 - 50)
      ;[[-dx, -dy], [dx, -dy], [dx, dy], [-dx, dy]].forEach(([ox, oy], k) =>
        push({ id: `ab:${sp.id}:${k + 1}`, category: 'anchor-bolt', label: `Anchor bolt ${sp.label}.${k + 1}`, shape: { type: 'cylinder', start: [sp.x + ox!, sp.y + oy!, bpT + 50 - p.anchorBolts.length], end: [sp.x + ox!, sp.y + oy!, bpT + 50], radius: p.anchorBolts.diameter / 2 }, materialId: M.bolts, meta: { length: p.anchorBolts.length } }),
      )
    }
    if (p.foundations.enabled) box(`fdn:${sp.id}`, 'foundation', `Foundation ${sp.label} (conceptual)`, [sp.x, sp.y, -p.foundations.depth / 2], [p.foundations.length, p.foundations.width, p.foundations.depth], [0, 0, 0], M.concrete, { grid: sp.label }, ['foundations'])
  }
  /* Roof cladding and skylights */
  let roofArea = 0
  if (p.cladding.roof) {
    const off = rafD / 2 + purD + pd / 2
    const ov = Math.max(0, p.roof.overhang)
    const segs = roof.pts.length - 1
    const every = Math.max(1, Math.round(p.skylights.everyNthBay))
    for (let b = 0; b < bays; b++) {
      const y0 = ys[b]! - (b === 0 ? ov : 0)
      const y1 = ys[b + 1]! + (b === bays - 1 ? ov : 0)
      const skyBay = p.skylights.enabled && (b + 1) % every === 0
      for (let j = 0; j < segs; j++) {
        const a = roof.pts[j]!
        const c = roof.pts[j + 1]!
        const sl = Math.hypot(c[0] - a[0], c[1] - a[1])
        const t: V2 = [(c[0] - a[0]) / sl, (c[1] - a[1]) / sl]
        const nrm: V2 = [-t[1], t[0]]
        const s0 = j === 0 ? -ov : 0
        const s1 = sl + (j === segs - 1 ? ov : 0)
        const skyHere = skyBay && (p.roof.type !== 'curved' || j === Math.floor(segs / 2))
        const ranges: { r: [number, number]; sky: boolean }[] = []
        if (skyHere) {
          const m = sl / 2
          const hw = Math.min(p.skylights.width, sl * 0.8) / 2
          for (const [r0, r1] of subtractIntervals(s0, s1, [[m - hw, m + hw]], 10)) ranges.push({ r: [r0, r1], sky: false })
          ranges.push({ r: [m - hw, m + hw], sky: true })
        } else ranges.push({ r: [s0, s1], sky: false })
        const rot: V3 = [0, -toDeg(Math.atan2(t[1], t[0])), 0]
        ranges.forEach(({ r: [r0, r1], sky }, pi) => {
          const sm = (r0 + r1) / 2
          const cx = a[0] + t[0] * sm + nrm[0] * off
          const cz = a[1] + t[1] * sm + nrm[1] * off
          roofArea += (r1 - r0) * (y1 - y0)
          box(sky ? `sky:B${b + 1}:${j + 1}` : `roof:B${b + 1}:${j + 1}${ranges.length > 1 ? `.${pi + 1}` : ''}`, sky ? 'skylight' : 'roof-sheet', sky ? `Skylight · bay ${b + 1}` : `Roof sheet · bay ${b + 1}`, [cx, (y0 + y1) / 2, cz], [r1 - r0, y1 - y0, pd], rot, sky ? M.skylight : M.roof, { bay: b + 1 }, sky ? ['skylights'] : ['length', 'width', 'roof.pitch', 'roof.overhang'])
        })
      }
    }
  }
  /* Wall cladding */
  let wallArea = 0
  if (walls !== 'none') {
    const ctx = structureContext(p)
    for (const [x, wall] of [[0, 'left'], [W, 'right']] as const) {
      const xc = x === 0 ? ctx.faces.left - pd / 2 : ctx.faces.right + pd / 2
      const top = walls === 'partial' ? Math.min(p.cladding.wallHeight, colTop(x)) : colTop(x)
      const yA = ctx.faces.front - pd
      const yB = ctx.faces.rear + pd
      const ops = openingsOn(wall)
      const breaks = [...new Set([yA, yB, ...ys.slice(1, -1), ...ops.flatMap((o) => [o.a, o.b]).filter((v) => v > yA && v < yB)].map((v) => Math.round(v * 10) / 10))].sort((m, n) => m - n)
      for (let si = 0; si < breaks.length - 1; si++) {
        const ya = breaks[si]!
        const yb = breaks[si + 1]!
        const cuts = ops.filter((o) => o.a <= ya + 1 && o.b >= yb - 1).map((o) => [o.z0, o.z1] as [number, number])
        subtractIntervals(0, top, cuts, 20).forEach(([z0, z1], pi) => {
          wallArea += (yb - ya) * (z1 - z0)
          box(`wall:${wall}:${si + 1}.${pi + 1}`, 'wall-panel', `Wall panel ${wall}`, [xc, (ya + yb) / 2, (z0 + z1) / 2], [pd, yb - ya, z1 - z0], [0, 0, 0], M.wall, { wall }, ['cladding.walls'])
        })
      }
    }
    for (const wall of ['front', 'rear'] as const) {
      const xA = ctx.faces.left - pd
      const xB = ctx.faces.right + pd
      const topAt = (x: number) => {
        const r = roof.zAt(clamp(x, 0, W)) - rafD / 2
        return walls === 'partial' ? Math.min(p.cladding.wallHeight, r) : r
      }
      const yFace = wall === 'front' ? ctx.faces.front : ctx.faces.rear + pd
      const ops = openingsOn(wall)
      const breaks = [...new Set([xA, xB, ...roof.pts.map((q) => q[0]), ...ops.flatMap((o) => [o.a, o.b])].filter((v) => v >= xA && v <= xB).map((v) => Math.round(v * 10) / 10))].sort((m, n) => m - n)
      for (let si = 0; si < breaks.length - 1; si++) {
        const xa = breaks[si]!
        const xb = breaks[si + 1]!
        const ta = topAt(xa)
        const tb = topAt(xb)
        const lowTop = Math.min(ta, tb)
        const cuts = ops.filter((o) => o.a <= xa + 1 && o.b >= xb - 1).map((o) => [o.z0, o.z1] as [number, number])
        const pieces = subtractIntervals(0, lowTop, cuts, 20)
        pieces.forEach(([z0, z1], pi) => {
          const isTop = z1 >= lowTop - 1
          const outline: V2[] = isTop ? [[xa, z0], [xb, z0], [xb, tb], [xa, ta]] : [[xa, z0], [xb, z0], [xb, z1], [xa, z1]]
          wallArea += (xb - xa) * ((isTop ? (ta + tb) / 2 : z1) - z0)
          push({ id: `wall:${wall}:${si + 1}.${pi + 1}`, category: 'wall-panel', label: `Wall panel ${wall}`, shape: { type: 'prism', origin: [0, yFace, 0], rotation: [90, 0, 0], outline, height: pd }, materialId: M.wall, meta: { wall }, driven: ['cladding.walls'] })
        })
      }
    }
  }
  /* Gutters and downpipes */
  if (p.gutters.enabled && p.cladding.roof) {
    const ov = Math.max(0, p.roof.overhang)
    const sides = p.roof.type === 'gable' || p.roof.type === 'curved' ? [0, 1] : [0]
    const last = roof.pts.length - 1
    for (const side of sides) {
      const a = side === 0 ? roof.pts[0]! : roof.pts[last]!
      const nb = side === 0 ? roof.pts[1]! : roof.pts[last - 1]!
      const inc: V2 = side === 0 ? norm2d([nb[0] - a[0], nb[1] - a[1]]) : norm2d([a[0] - nb[0], a[1] - nb[1]])
      const up: V2 = [-inc[1], inc[0]]
      const out: V2 = side === 0 ? [-inc[0], -inc[1]] : inc
      const off = rafD / 2 + purD + pd / 2
      const edge: V2 = [a[0] + out[0] * ov + up[0] * off, a[1] + out[1] * ov + up[1] * off]
      const gxp = edge[0] + (side === 0 ? -1 : 1) * (p.gutters.width / 2)
      const gz = edge[1] - p.gutters.depth / 2 - pd / 2
      const s = side === 0 ? 'A' : 'B'
      member(`gut:${s}`, 'gutter', `Gutter grid ${s}`, [gxp, -ov, gz], [gxp, L + ov, gz], { shape: 'RHS', b: p.gutters.width, d: p.gutters.depth, t: 1.5 }, 0, M.secondary, {}, ['gutters'])
      const count = clamp(Math.round(p.gutters.downpipesPerSide), 0, 40)
      for (let k = 0; k < count; k++) {
        const y = (L * (k + 0.5)) / count
        member(`dp:${s}:${k + 1}`, 'downpipe', `Downpipe ${s}${k + 1}`, [gxp, y, gz - p.gutters.depth / 2], [gxp, y, 150], { shape: 'CHS', d: 100, b: 100, t: 3 }, 0, M.secondary, {}, ['gutters.downpipesPerSide'])
      }
    }
  }
  /* Valley gutters (multi-span) */
  if (inner.length && p.gutters.enabled && p.cladding.roof) {
    const off = rafD / 2 + purD + pd / 2
    for (const [k, x] of inner.entries()) member(`gut:V${k + 1}`, 'gutter', `Valley gutter ${letter(k + 1)}`, [x, 0, roof.zAt(x) + off - p.gutters.depth / 2], [x, L, roof.zAt(x) + off - p.gutters.depth / 2], { shape: 'RHS', b: p.gutters.width * 1.5, d: p.gutters.depth, t: 1.5 }, 0, M.secondary, {}, ['gutters', 'spans'])
  }
  /* Crane runway: brackets on the side columns, girders and rails (geometry only) */
  const crane = p.crane
  if (crane?.enabled) {
    const g = crane.girder
    const zg = crane.railLevel - g.d / 2
    for (const [side, xc, xg] of [['L', 0, crane.offset], ['R', W, W - crane.offset]] as const) {
      ys.forEach((y, i) => box(`crane:br:F${i + 1}:${side}`, 'connection-plate', `Crane bracket ${side === 'L' ? 'A' : 'B'}/${i + 1}`, [(xc + xg) / 2, y, crane.railLevel - g.d - 175], [Math.abs(xg - xc) + g.b, Math.max(250, g.b), 350], [0, 0, 0], M.steel, { frame: i + 1 }, ['crane']))
      for (let b = 0; b < bays; b++) member(`crane:g:${side}:B${b + 1}`, 'beam', `Crane runway girder ${side === 'L' ? 'A' : 'B'} · bay ${b + 1}`, [xg, ys[b]!, zg], [xg, ys[b + 1]!, zg], g, 0, M.steel, { bay: b + 1 }, ['crane'])
      member(`crane:rail:${side}`, 'beam', `Crane rail ${side === 'L' ? 'A' : 'B'}`, [xg, 0, crane.railLevel + 20], [xg, L, crane.railLevel + 20], { shape: 'FLAT', b: 50, d: 40, t: 50 }, 0, M.steel, {}, ['crane'])
      for (const [e, y] of [['a', 150], ['b', L - 150]] as const) box(`crane:stop:${side}:${e}`, 'connection-plate', 'Crane end stop', [xg, y, crane.railLevel + 150], [g.b, 200, 300], [0, 0, 0], M.steel, {}, ['crane'])
    }
  }
  const slope0 = groupPath(roof, roof.groups[0]!).length
  const key: KeyValues = {
    eave: H,
    ridge: Math.max(...roof.pts.map((q) => q[1])),
    bay,
    frames: bays + 1,
    slopeLength: slope0,
    purlinsPerSlope,
    girtLevels,
    roofArea,
    wallArea,
    columnHeights: [colTop(0), colTop(W)],
  }
  const grids = { x: inner.length ? [0, ...inner, W].map((x, k) => ({ label: letter(k), pos: x })) : [{ label: 'A', pos: 0 }, { label: 'B', pos: W }], y: ys.map((y, i) => ({ label: String(i + 1), pos: y })) }
  return { grids, key }
}

const norm2d = (v: V2): V2 => {
  const l = Math.hypot(v[0], v[1]) || 1
  return [v[0] / l, v[1] / l]
}

const STEEL_CATEGORIES = new Set<PartCategory>(['column', 'rafter', 'truss', 'beam', 'purlin', 'girt', 'bracing', 'eave-strut', 'base-plate'])
function applyOverrides(parts: Part[], overrides: DesignModel['overrides'], finish?: string) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]!
    if (finish && STEEL_CATEGORIES.has(part.category)) part.finishId = finish
    const o = overrides[part.id]
    if (!o) continue
    if (o.detached) {
      parts.splice(i, 1)
      continue
    }
    if (o.hidden) part.hidden = true
    if (o.locked) part.locked = true
    if (o.materialId) part.materialId = o.materialId
    if (o.finishId) part.finishId = o.finishId
    if (o.colour) part.colour = o.colour
    if (o.layerId) part.layerId = o.layerId
    if (o.profile && part.shape.type === 'member') part.shape = { ...part.shape, profile: o.profile }
  }
}

/* ------------------------------------------------------- Element parts */
export const ELEMENT_DEFAULT_MATERIAL: Partial<Record<PartCategory, string>> = {
  door: MAT.galv, shutter: MAT.galv, window: MAT.alu, vent: MAT.alu, louver: MAT.alu, partition: MAT.wall,
  stair: MAT.steel, platform: MAT.steel, handrail: MAT.steel, ladder: MAT.steel, walkway: MAT.steel, foundation: MAT.concrete,
}

const RAIL: Profile = { shape: 'CHS', d: 42, b: 42, t: 3 }
const LEG: Profile = { shape: 'RHS', d: 100, b: 100, t: 5 }
const EDGE: Profile = { shape: 'C', d: 150, b: 75, t: 5, tf: 7 }
const STRINGER: Profile = { shape: 'C', d: 200, b: 75, t: 6, tf: 9 }

export function elementParts(el: Element, ctx: StructureContext | null): Part[] {
  const out: Part[] = []
  const material = el.materialId ?? ELEMENT_DEFAULT_MATERIAL[el.category] ?? MAT.steel
  const base = (suffix: string, label: string, shape: PartShape, materialId = material, category: PartCategory = el.category): Part => ({
    id: suffix ? `${el.id}:${suffix}` : el.id,
    source: 'element',
    elementId: el.id,
    category,
    label: suffix ? `${el.name} · ${label}` : el.name,
    shape,
    materialId,
    finishId: el.finishId,
    colour: el.colour,
    layerId: el.layerId,
    hidden: !el.visible,
    locked: el.locked,
    meta: shape.type === 'member' || shape.type === 'cylinder' ? { length: Math.round(dist(shape.start, shape.end)) } : {},
  })
  const mem = (suffix: string, label: string, a: V3, b: V3, profile: Profile, roll = 0, m?: string) => out.push(base(suffix, label, { type: 'member', start: a, end: b, profile, roll }, m))
  const placed = 'position' in el && 'rotation' in el ? { P: el.position, R: eulerToM3(el.rotation), rot: el.rotation } : null
  const T = (x: number, y: number, z: number): V3 => (placed ? add(placed.P, applyM3(placed.R, [x, y, z])) : [x, y, z])
  const localBox = (suffix: string, label: string, c: V3, size: V3, m?: string, category?: PartCategory) => out.push(base(suffix, label, { type: 'box', center: T(c[0], c[1], c[2]), size, rotation: placed?.rot ?? [0, 0, 0] }, m, category))
  const rails = (suffix: string, a: V3, b: V3, height: number, spacing: number) => {
    const up = (p: V3, h: number): V3 => [p[0], p[1], p[2] + h]
    mem(`${suffix}top`, 'top rail', up(a, height), up(b, height), RAIL)
    mem(`${suffix}mid`, 'mid rail', up(a, height / 2), up(b, height / 2), RAIL)
    const l = dist(a, b)
    const n = Math.max(1, Math.ceil(l / Math.max(300, spacing)))
    for (let k = 0; k <= n; k++) {
      const p = add(a, mul(sub(b, a), k / n))
      mem(`${suffix}post${k}`, 'post', p, up(p, height), RAIL)
    }
  }
  switch (el.kind) {
    case 'member':
      out.push(base('', el.name, { type: 'member', start: el.start, end: el.end, profile: el.profile, roll: el.roll }))
      break
    case 'arc': {
      const n = Math.max(2, Math.round(el.segments))
      let sweep = el.endAngle - el.startAngle
      while (sweep <= 0) sweep += 360
      const pts = Array.from({ length: n + 1 }, (_, i) => {
        const a = toRad(el.startAngle + (sweep * i) / n)
        return T(el.radius * Math.cos(a), el.radius * Math.sin(a), 0)
      })
      for (let i = 0; i < n; i++) mem(`s${i + 1}`, `segment ${i + 1}`, pts[i]!, pts[i + 1]!, el.profile)
      break
    }
    case 'box':
      out.push(base('', el.name, { type: 'box', center: T(0, 0, el.size[2] / 2), size: el.size, rotation: el.rotation }))
      break
    case 'cylinder':
      out.push(base('', el.name, { type: 'cylinder', start: T(0, 0, 0), end: T(0, 0, el.height), radius: el.radius }))
      break
    case 'prism':
      out.push(base('', el.name, { type: 'prism', origin: el.position, rotation: el.rotation, outline: el.outline, height: el.height }))
      break
    case 'loft':
      out.push(base('', el.name, { type: 'loft', origin: el.position, rotation: el.rotation, bottom: el.bottom, top: el.top, height: el.height, wall: el.wall, open: el.open }))
      break
    case 'opening': {
      if (!ctx) break
      const alongX = el.wall === 'front' || el.wall === 'rear'
      const outward = el.wall === 'front' || el.wall === 'left' ? -1 : 1
      const plane = ctx.faces[el.wall] + outward * (ctx.pd / 2)
      const f = 75
      const dep = ctx.pd + 60
      const place = (suffix: string, label: string, a: number, z: number, sa: number, sd: number, sz: number, m: string, category: PartCategory = el.category, tilt = 0) =>
        out.push(base(suffix, label, { type: 'box', center: alongX ? [a, plane, z] : [plane, a, z], size: alongX ? [sa, sd, sz] : [sd, sa, sz], rotation: tilt ? (alongX ? [tilt, 0, 0] : [0, tilt, 0]) : [0, 0, 0] }, m, category))
      const a0 = el.offset - el.width / 2
      const a1 = el.offset + el.width / 2
      const z0 = el.sill
      const z1 = el.sill + el.height
      const frameMat = el.type === 'window' || el.type === 'louver' || el.type === 'vent' ? MAT.alu : material
      place('jamb1', 'jamb', a0 + f / 2, (z0 + z1) / 2, f, dep, el.height, frameMat)
      place('jamb2', 'jamb', a1 - f / 2, (z0 + z1) / 2, f, dep, el.height, frameMat)
      place('head', 'head', el.offset, z1 - f / 2, el.width, dep, f, frameMat)
      if (el.type === 'window' || el.type === 'vent' || el.type === 'louver') place('sill', 'sill', el.offset, z0 + f / 2, el.width, dep, f, frameMat)
      if (el.type === 'door') place('leaf', 'leaf', el.offset, (z0 + z1 - f) / 2, el.width - 2 * f, 45, el.height - f, material)
      if (el.type === 'shutter') {
        place('curtain', 'curtain', el.offset, (z0 + z1 - f) / 2, el.width - 2 * f, 30, el.height - f, material)
        place('hood', 'hood', el.offset, z1 + 250, el.width + 150, dep + 300, 500, material)
      }
      if (el.type === 'window') place('glass', 'glazing', el.offset, (z0 + z1) / 2, el.width - 2 * f, 12, el.height - 2 * f, MAT.glass)
      if (el.type === 'louver') {
        const n = Math.max(2, Math.floor((el.height - 2 * f) / 120))
        const pitch = (el.height - 2 * f) / n
        for (let i = 0; i < n; i++) place(`blade${i + 1}`, `blade ${i + 1}`, el.offset, z0 + f + (i + 0.5) * pitch, el.width - 2 * f, pitch * 0.95, 6, frameMat, el.category, 40)
      }
      break
    }
    case 'stair': {
      const n = Math.max(2, Math.ceil(el.rise / Math.max(100, el.maxRiser)))
      const r = el.rise / n
      const run = (n - 1) * el.going
      const sY = el.width / 2 + 45
      for (const s of [-1, 1]) mem(`str${s > 0 ? 2 : 1}`, 'stringer', T(0, s * sY, 0), T(run, s * sY, el.rise - r), STRINGER)
      for (let k = 1; k < n; k++) localBox(`t${k}`, `tread ${k}`, [(k - 0.5) * el.going, 0, k * r - 20], [el.going + 25, el.width, 40])
      if (el.handrails) for (const s of [-1, 1]) rails(`h${s > 0 ? 2 : 1}`, T(0, s * sY, 0), T(run, s * sY, el.rise - r), 900, 1200)
      break
    }
    case 'platform': {
      const [sx, sy] = el.size
      localBox('deck', 'deck', [0, 0, el.height - el.deck / 2], [sx, sy, el.deck])
      const lx = sx / 2 - 60
      const ly = sy / 2 - 60
      ;[[-lx, -ly], [lx, -ly], [lx, ly], [-lx, ly]].forEach(([x, y], k) => mem(`leg${k + 1}`, `leg ${k + 1}`, T(x!, y!, 0), T(x!, y!, el.height - el.deck - 150), LEG))
      const bz = el.height - el.deck - 75
      mem('beam1', 'edge beam', T(-sx / 2, -sy / 2 + 40, bz), T(sx / 2, -sy / 2 + 40, bz), EDGE)
      mem('beam2', 'edge beam', T(-sx / 2, sy / 2 - 40, bz), T(sx / 2, sy / 2 - 40, bz), EDGE)
      mem('beam3', 'edge beam', T(-sx / 2 + 40, -sy / 2, bz), T(-sx / 2 + 40, sy / 2, bz), EDGE, 0)
      mem('beam4', 'edge beam', T(sx / 2 - 40, -sy / 2, bz), T(sx / 2 - 40, sy / 2, bz), EDGE, 0)
      const edges: Record<'n' | 's' | 'e' | 'w', [V3, V3]> = {
        n: [T(-sx / 2, sy / 2, el.height), T(sx / 2, sy / 2, el.height)],
        s: [T(-sx / 2, -sy / 2, el.height), T(sx / 2, -sy / 2, el.height)],
        e: [T(sx / 2, -sy / 2, el.height), T(sx / 2, sy / 2, el.height)],
        w: [T(-sx / 2, -sy / 2, el.height), T(-sx / 2, sy / 2, el.height)],
      }
      for (const side of el.handrailSides) rails(`hr${side}`, edges[side][0], edges[side][1], 1100, 1500)
      break
    }
    case 'ladder': {
      for (const s of [-1, 1]) mem(`stile${s > 0 ? 2 : 1}`, 'stile', T(0, (s * el.width) / 2, 0), T(0, (s * el.width) / 2, el.height + 1000), { shape: 'FLAT', b: 12, d: 65, t: 12 })
      let k = 0
      for (let z = el.rungSpacing; z <= el.height + 500; z += el.rungSpacing) mem(`rung${++k}`, `rung ${k}`, T(0, -el.width / 2, z), T(0, el.width / 2, z), { shape: 'ROD', d: 20, b: 20, t: 20 })
      break
    }
    case 'handrail':
      rails('', el.start, el.end, el.height, el.postSpacing)
      break
    case 'assembly':
      // Generated by assemblyParts() in generate().
      break
    case 'walkway': {
      const dir = sub(el.end, el.start)
      const l = len(dir)
      const ang = toDeg(Math.atan2(dir[1], dir[0]))
      const c = mul(add(el.start, el.end), 0.5)
      const side: V3 = norm([-dir[1], dir[0], 0])
      out.push(base('deck', 'deck plate', { type: 'box', center: [c[0], c[1], c[2] - 3], size: [l, el.width, 6], rotation: [0, 0, ang] }))
      for (const s of [-1, 1]) {
        const o = mul(side, (s * el.width) / 2)
        mem(`edge${s > 0 ? 2 : 1}`, 'edge channel', add(add(el.start, o), [0, 0, -81]), add(add(el.end, o), [0, 0, -81]), EDGE, 0)
        if (el.handrails) rails(`hr${s > 0 ? 2 : 1}`, add(el.start, o), add(el.end, o), 1100, 1500)
      }
      break
    }
  }
  return out
}
