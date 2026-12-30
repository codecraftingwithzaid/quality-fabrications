import { ELEMENT_RULES } from './components'
import { danglingAnnotations } from './dimensions'
import { internalLines, structureContext } from './generate'
import { profileProblem } from './profiles'
import { boundsOf, shapeCorners } from './shapes'
import { dist } from './math'
import type { DesignModel, Element, Generated, Issue, OpeningElement, Part, V3 } from './types'
import { getPath } from './components'
import type { DrawingTemplate, ParamTarget, StudioSettings, TemplateRanges } from '../types'

export interface ValidationContext {
  /** Material id -> status. Missing ids are reported. */
  materials: Map<string, 'active' | 'archived'>
  ranges?: TemplateRanges
  rules?: StudioSettings['rules']
  /** Template the design was created from: prepared-for ranges and template checks. */
  template?: Pick<DrawingTemplate, 'parameters' | 'rules'>
}

function targetValue(model: DesignModel, t: ParamTarget): unknown {
  if (t.to === 'structure') return model.structure ? getPath(model.structure, t.path) : undefined
  const el = model.elements.find((e) => e.id === t.element)
  const v = el ? getPath(el, t.path) : undefined
  return typeof v === 'number' ? (v - (t.offset ?? 0)) / (t.scale ?? 1) : v
}

const fmt = (mm: number) => (Math.abs(mm) >= 1000 ? `${(mm / 1000).toLocaleString('en-IN', { maximumFractionDigits: 2 })} m` : `${Math.round(mm)} mm`)

/**
 * Geometry, configuration, company-rule and reference checks. These are model checks only:
 * they say nothing about load capacity, member adequacy or structural safety.
 */
export function validateModel(model: DesignModel, gen: Generated, ctx: ValidationContext): Issue[] {
  const issues: Issue[] = [...gen.issues]
  const add = (i: Issue) => issues.push(i)
  const s = model.structure
  const elementsById = new Map(model.elements.map((e) => [e.id, e]))
  if (s && gen.key) {
    const sc = structureContext(s)
    /* Profiles */
    const profiles: [string, typeof s.frame.column, boolean][] = [
      ['Column section', s.frame.column, true],
      ['Rafter section', s.frame.rafter, s.frame.system === 'portal'],
      ['Truss chord section', s.frame.chord, s.frame.system === 'truss'],
      ['Truss web section', s.frame.web, s.frame.system === 'truss'],
      ['End wall post section', s.endWalls.post, s.endWalls.posts > 0],
      ['Purlin section', s.purlins.profile, true],
      ['Girt section', s.girts.profile, s.girts.sides || s.girts.ends],
      ['Bracing section', s.bracing.profile, s.bracing.roof || s.bracing.walls],
    ]
    for (const [label, p, used] of profiles) {
      const problem = used ? profileProblem(p) : null
      if (problem) add({ id: `prof:${label}`, severity: 'error', category: 'geometry', message: `${label}: ${problem}`, targets: [] })
    }
    if (!(s.purlins.spacing > 0)) add({ id: 'purlin-spacing', severity: 'error', category: 'geometry', message: 'Purlin spacing must be greater than zero', targets: [] })
    if ((s.girts.sides || s.girts.ends) && s.cladding.walls !== 'none' && !(s.girts.spacing > 0)) add({ id: 'girt-spacing', severity: 'error', category: 'geometry', message: 'Girt spacing must be greater than zero', targets: [] })
    if (s.roof.type === 'curved' && s.roof.rise > s.width / 2) add({ id: 'roof-rise', severity: 'error', category: 'geometry', message: `Curved roof rise ${fmt(s.roof.rise)} is more than half the span`, targets: [], hint: 'A circular roof cannot rise more than half its span.' })
    if ((s.roof.type === 'gable' || s.roof.type === 'mono') && s.roof.pitch < 1) add({ id: 'roof-flat', severity: 'warning', category: 'geometry', message: `Roof pitch ${s.roof.pitch}° is almost flat for a ${s.roof.type === 'gable' ? 'gable' : 'mono-slope'} roof`, targets: [], hint: 'Use the flat roof type or increase the pitch.' })
    if (s.roof.overhang > 3000) add({ id: 'overhang', severity: 'warning', category: 'geometry', message: `Roof overhang of ${fmt(s.roof.overhang)} is unusually large`, targets: [] })
    if (s.frame.system === 'truss' && s.frame.trussDepth > s.width / 3) add({ id: 'truss-depth', severity: 'warning', category: 'geometry', message: 'Truss depth is more than a third of the span', targets: [] })
    if (s.cladding.walls === 'partial' && s.cladding.wallHeight >= Math.min(...gen.key.columnHeights)) add({ id: 'partial-wall', severity: 'info', category: 'configuration', message: 'Partial wall height reaches the eave; the walls are effectively full height', targets: [] })
    /* Template ranges */
    const r = ctx.ranges
    if (r) {
      const check = (label: string, v: number, [lo, hi]: [number, number], unit: (n: number) => string) => {
        if (v < lo || v > hi) add({ id: `range:${label}`, severity: 'warning', category: 'configuration', message: `${label} ${unit(v)} is outside the template range ${unit(lo)} – ${unit(hi)}`, targets: [], hint: 'Templates define the sizes they were prepared for. Out-of-range designs need extra review.' })
      }
      check('Length', s.length, r.length, fmt)
      check('Width', s.width, r.width, fmt)
      check('Eave height', s.eaveHeight, r.eaveHeight, fmt)
      check('Bay count', s.bays, r.bays, (n) => String(n))
      if (s.roof.type === 'gable' || s.roof.type === 'mono') check('Roof pitch', s.roof.pitch, r.pitch, (n) => `${n}°`)
    }
    /* Company rules (configurable checks, not design codes) */
    const rules = ctx.rules
    if (rules?.enabled) {
      const rule = (id: string, ok: boolean, message: string) => !ok && add({ id: `rule:${id}`, severity: 'warning', category: 'rules', message, targets: [], hint: 'Company rule from Studio Settings. It is a configurable check, not a structural design check.' })
      rule('bay', gen.key.bay <= rules.maxBaySpacing, `Bay spacing ${fmt(gen.key.bay)} exceeds the company limit of ${fmt(rules.maxBaySpacing)}`)
      rule('purlin', s.purlins.spacing <= rules.maxPurlinSpacing, `Purlin spacing ${fmt(s.purlins.spacing)} exceeds the company limit of ${fmt(rules.maxPurlinSpacing)}`)
      if (s.cladding.walls !== 'none') rule('girt', s.girts.spacing <= rules.maxGirtSpacing, `Girt spacing ${fmt(s.girts.spacing)} exceeds the company limit of ${fmt(rules.maxGirtSpacing)}`)
      if (s.roof.type !== 'curved') rule('pitch', s.roof.pitch >= rules.minPitch && s.roof.pitch <= rules.maxPitch, `Roof pitch ${s.roof.pitch}° is outside the company range ${rules.minPitch}° – ${rules.maxPitch}°`)
      rule('eave', s.eaveHeight <= rules.maxEaveHeight, `Eave height ${fmt(s.eaveHeight)} exceeds the company limit of ${fmt(rules.maxEaveHeight)}`)
      rule('span', s.width <= rules.maxSpan, `Span ${fmt(s.width)} exceeds the company limit of ${fmt(rules.maxSpan)}`)
    }
    /* Openings */
    const openings = model.elements.filter((e): e is OpeningElement => e.kind === 'opening')
    const wallLength = (w: OpeningElement['wall']) => (w === 'front' || w === 'rear' ? s.width : s.length)
    const ys = gen.grids.y.map((g) => g.pos)
    const postXs = Array.from({ length: Math.max(0, Math.round(s.endWalls.posts)) }, (_, k) => (s.width * (k + 1)) / (s.endWalls.posts + 1))
    postXs.push(...internalLines(s))
    for (const o of openings) {
      const a = o.offset - o.width / 2
      const b = o.offset + o.width / 2
      if (a < -1 || b > wallLength(o.wall) + 1) add({ id: `op-out:${o.id}`, severity: 'error', category: 'geometry', message: `${o.name} extends beyond the ${o.wall} wall`, targets: [o.id], hint: 'Move the opening or reduce its width.' })
      const top = Math.min(sc.wallTop(o.wall, a), sc.wallTop(o.wall, b))
      if (o.sill + o.height > top + 1) add({ id: `op-high:${o.id}`, severity: 'error', category: 'geometry', message: `${o.name} is taller than the ${o.wall} wall at that position (${fmt(top)})`, targets: [o.id] })
      if (s.cladding.walls === 'partial' && o.sill + o.height > s.cladding.wallHeight + 1) add({ id: `op-partial:${o.id}`, severity: 'warning', category: 'geometry', message: `${o.name} is taller than the partial wall cladding`, targets: [o.id] })
      const lines = o.wall === 'left' || o.wall === 'right' ? ys : postXs
      const crossed = lines.filter((v) => v > a + 1 && v < b - 1)
      if (crossed.length) add({ id: `op-col:${o.id}`, severity: 'warning', category: 'geometry', message: `${o.name} crosses ${crossed.length === 1 ? 'a column line' : `${crossed.length} column lines`} on the ${o.wall} wall`, targets: [o.id], hint: 'Openings normally sit between columns. Move it or plan a framed opening.' })
      if (s.bracing.walls && (o.wall === 'left' || o.wall === 'right')) {
        const nb = Math.max(1, Math.round(s.bays))
        const braced = s.bracing.pattern === 'all' ? [...Array(nb).keys()] : s.bracing.pattern === 'alternate' ? [...Array(nb).keys()].filter((i) => i % 2 === 0) : nb >= 3 ? [0, nb - 1] : [0]
        if (braced.some((bi) => a < ys[bi + 1]! && b > ys[bi]!)) add({ id: `op-brace:${o.id}`, severity: 'warning', category: 'geometry', message: `${o.name} is in a braced bay; wall bracing crosses the opening`, targets: [o.id] })
      }
    }
    for (let i = 0; i < openings.length; i++)
      for (let j = i + 1; j < openings.length; j++) {
        const p = openings[i]!
        const q = openings[j]!
        if (p.wall !== q.wall) continue
        const overlapX = Math.min(p.offset + p.width / 2, q.offset + q.width / 2) - Math.max(p.offset - p.width / 2, q.offset - q.width / 2)
        const overlapZ = Math.min(p.sill + p.height, q.sill + q.height) - Math.max(p.sill, q.sill)
        if (overlapX > 1 && overlapZ > 1) add({ id: `op-overlap:${p.id}:${q.id}`, severity: 'error', category: 'geometry', message: `${p.name} overlaps ${q.name}`, targets: [p.id, q.id] })
      }
    /* Boundary */
    if (model.setup.boundary.enabled) {
      const [x0, y0] = model.setup.boundary.min
      const [x1, y1] = model.setup.boundary.max
      const { min, max } = gen.bounds
      if (min[0] < x0 || min[1] < y0 || max[0] > x1 || max[1] > y1) add({ id: 'boundary', severity: 'warning', category: 'geometry', message: 'The design extends beyond the drawing boundary', targets: [] })
    }
  } else if (s === null) {
    for (const o of model.elements) if (o.kind === 'opening') add({ id: `op-host:${o.id}`, severity: 'error', category: 'references', message: `${o.name} has no wall to host it`, targets: [o.id], hint: 'Openings need a parametric structure with walls.' })
  }
  /* Elements */
  for (const el of model.elements) for (const msg of elementProblems(el)) add({ id: `el:${el.id}:${msg.slice(0, 24)}`, severity: msg.startsWith('!') ? 'error' : 'warning', category: 'geometry', message: `${el.name}: ${msg.replace(/^!/, '')}`, targets: [el.id] })
  /* Overlaps and connectivity of free elements */
  const partsByElement = new Map<string, Part[]>()
  for (const p of gen.parts) if (p.elementId && !p.hidden) partsByElement.set(p.elementId, [...(partsByElement.get(p.elementId) ?? []), p])
  const elBounds = [...partsByElement.entries()].map(([id, ps]) => ({ id, el: elementsById.get(id)!, box: boundsOf(ps.flatMap((p) => shapeCorners(p.shape))) })).filter((b) => b.el && b.el.kind !== 'opening')
  for (let i = 0; i < elBounds.length; i++)
    for (let j = i + 1; j < elBounds.length; j++) {
      const a = elBounds[i]!
      const b = elBounds[j]!
      if (a.el.groupId && a.el.groupId === b.el.groupId) continue
      if (overlapDepth(a.box, b.box) > 20) add({ id: `overlap:${a.id}:${b.id}`, severity: 'warning', category: 'geometry', message: `${a.el.name} overlaps ${b.el.name}`, targets: [a.id, b.id], hint: 'Move one of them or check that the overlap is intended.' })
    }
  const structureBoxes = gen.parts.filter((p) => !p.hidden).map((p) => ({ id: p.id, el: p.elementId, box: boundsOf(shapeCorners(p.shape)) }))
  for (const el of model.elements) {
    if (el.kind !== 'member' && el.kind !== 'arc') continue
    const ps = partsByElement.get(el.id)
    if (!ps?.length) continue
    const ends: V3[] = el.kind === 'member' ? [el.start, el.end] : [(ps[0]!.shape as { start: V3 }).start, (ps[ps.length - 1]!.shape as { end: V3 }).end]
    const touches = (pt: V3) => pt[2] <= 25 || structureBoxes.some((b) => b.el !== el.id && pointNearBox(pt, b.box, 25))
    if (!ends.some(touches)) add({ id: `float:${el.id}`, severity: 'warning', category: 'geometry', message: `${el.name} is not connected to any other member`, targets: [el.id], hint: 'Snap an end to another member or the ground.' })
  }
  for (const b of elBounds) {
    if (b.el.kind === 'member' || b.el.kind === 'arc' || b.el.kind === 'handrail') continue
    if (gen.assemblies?.[b.id]?.attached) continue
    if (b.box.min[2] > 25) {
      const below = structureBoxes.some((o) => o.el !== b.id && o.box.max[2] <= b.box.min[2] + 25 && o.box.max[2] >= b.box.min[2] - 400 && o.box.min[0] < b.box.max[0] && o.box.max[0] > b.box.min[0] && o.box.min[1] < b.box.max[1] && o.box.max[1] > b.box.min[1])
      if (!below) add({ id: `float:${b.id}`, severity: 'warning', category: 'geometry', message: `${b.el.name} is floating ${fmt(b.box.min[2])} above the ground with nothing below it`, targets: [b.id] })
    }
  }
  /* Materials */
  const missing = new Map<string, string[]>()
  const archived = new Map<string, string[]>()
  for (const p of gen.parts) {
    for (const id of [p.materialId, p.finishId]) {
      if (!id) continue
      const st = ctx.materials.get(id)
      if (!st) missing.set(id, [...(missing.get(id) ?? []), p.elementId ?? p.id])
      else if (st === 'archived') archived.set(id, [...(archived.get(id) ?? []), p.elementId ?? p.id])
    }
  }
  for (const [id, targets] of missing) add({ id: `mat-missing:${id}`, severity: 'error', category: 'references', message: `Material "${id}" is not in the material library (${targets.length} parts)`, targets: [...new Set(targets)].slice(0, 100), hint: 'Assign an existing material or restore it in Materials & Finishes.' })
  for (const [id, targets] of archived) add({ id: `mat-archived:${id}`, severity: 'warning', category: 'references', message: `An archived material is still used by ${targets.length} parts`, targets: [...new Set(targets)].slice(0, 100) })
  /* References */
  const partIds = new Set(gen.parts.map((p) => p.id))
  const orphans = Object.entries(model.overrides).filter(([id, o]) => !partIds.has(id) && !o.detached)
  if (orphans.length) add({ id: 'orphan-overrides', severity: 'warning', category: 'references', message: `${orphans.length} member override${orphans.length === 1 ? '' : 's'} refer to members that no longer exist after regeneration`, targets: orphans.map(([id]) => id), hint: 'Use "Clean up references" to remove them.' })
  const layerIds = new Set(model.layers.map((l) => l.id))
  const badLayer = model.elements.filter((e) => !layerIds.has(e.layerId))
  if (badLayer.length) add({ id: 'bad-layer', severity: 'warning', category: 'references', message: `${badLayer.length} element${badLayer.length === 1 ? '' : 's'} use a layer that no longer exists`, targets: badLayer.map((e) => e.id) })
  const groupIds = new Set(model.groups.map((g) => g.id))
  const badGroup = model.elements.filter((e) => e.groupId && !groupIds.has(e.groupId))
  if (badGroup.length) add({ id: 'bad-group', severity: 'warning', category: 'references', message: 'Some elements refer to a group that no longer exists', targets: badGroup.map((e) => e.id) })
  /* Template ranges and checks for assembly parameters (shed ranges are checked above) */
  const t = ctx.template
  if (t) {
    const NUMERIC = new Set(['length', 'angle', 'count', 'number'])
    for (const p of t.parameters) {
      if (p.target.to !== 'element' || !p.range || !NUMERIC.has(p.kind)) continue
      const v = targetValue(model, p.target)
      if (typeof v !== 'number') continue
      const f = (n: number) => (p.kind === 'angle' ? `${Math.round(n * 10) / 10}°` : p.kind === 'length' ? fmt(n) : String(Math.round(n * 100) / 100))
      if (v < p.range[0] - 1e-6 || v > p.range[1] + 1e-6) add({ id: `range:${p.key}`, severity: 'warning', category: 'configuration', message: `${p.label} ${f(v)} is outside the template range ${f(p.range[0])} – ${f(p.range[1])}`, targets: [p.target.element], hint: 'Templates define the sizes they were prepared for. Out-of-range designs need extra review.' })
    }
    for (const r of t.rules) {
      const el = r.element ?? 'main'
      const v = r.metric ? gen.assemblies?.[el]?.metrics[r.metric] : r.param ? targetValue(model, { to: 'element', element: el, path: `params.${r.param}` }) : undefined
      if (typeof v !== 'number') continue
      if ((r.min !== undefined && v < r.min) || (r.max !== undefined && v > r.max)) add({ id: `trule:${r.id}`, severity: r.severity, category: 'rules', message: `${r.message} (${Math.round(v * 10) / 10})`, targets: [el], hint: 'Template check. It is guidance, not a structural or code check.' })
    }
  }
  issues.push(...danglingAnnotations(model, gen))
  return dedupe(issues)
}

function dedupe(issues: Issue[]) {
  const seen = new Set<string>()
  return issues.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)))
}

function overlapDepth(a: { min: V3; max: V3 }, b: { min: V3; max: V3 }) {
  let d = Infinity
  for (let i = 0; i < 3; i++) d = Math.min(d, Math.min(a.max[i]!, b.max[i]!) - Math.max(a.min[i]!, b.min[i]!))
  return d
}
function pointNearBox(p: V3, b: { min: V3; max: V3 }, tol: number) {
  return p[0] >= b.min[0] - tol && p[0] <= b.max[0] + tol && p[1] >= b.min[1] - tol && p[1] <= b.max[1] + tol && p[2] >= b.min[2] - tol && p[2] <= b.max[2] + tol
}

/** Dimension problems of a single element. Messages starting with "!" are errors. */
export function elementProblems(el: Element): string[] {
  const out: string[] = []
  const pos = (v: number) => Number.isFinite(v) && v > 0
  switch (el.kind) {
    case 'member':
    case 'handrail':
    case 'walkway':
      if (dist(el.start, el.end) < 1) out.push('!length is zero')
      if (el.kind === 'member') {
        const p = profileProblem(el.profile)
        if (p) out.push(`!${p}`)
      }
      break
    case 'arc':
      if (!pos(el.radius)) out.push('!radius must be greater than zero')
      if (Math.abs(el.endAngle - el.startAngle) < 0.5) out.push('!arc angle is zero')
      break
    case 'box':
      if (!el.size.every(pos)) out.push('!all three dimensions must be greater than zero')
      break
    case 'cylinder':
      if (!pos(el.radius) || !pos(el.height)) out.push('!radius and height must be greater than zero')
      break
    case 'prism':
      if (el.outline.length < 3) out.push('!outline needs at least three points')
      if (!pos(el.height)) out.push('!extrusion must be greater than zero')
      break
    case 'loft':
      if (el.bottom.length < 3 || el.bottom.length !== el.top.length) out.push('!both outlines need the same number of points (three or more)')
      if (!pos(el.height)) out.push('!height must be greater than zero')
      break
    case 'opening':
      if (!pos(el.width) || !pos(el.height)) out.push('!width and height must be greater than zero')
      if (el.sill < 0) out.push('!sill cannot be below ground')
      break
    case 'stair':
      if (!pos(el.rise) || !pos(el.going) || !pos(el.width)) out.push('!rise, going and width must be greater than zero')
      break
    case 'platform':
      if (!pos(el.size[0]) || !pos(el.size[1]) || !pos(el.height)) out.push('!size and deck level must be greater than zero')
      break
    case 'ladder':
      if (!pos(el.height) || !pos(el.width) || !pos(el.rungSpacing)) out.push('!height, width and rung spacing must be greater than zero')
      break
  }
  const rules = ELEMENT_RULES[el.kind === 'opening' ? el.type : el.kind]
  if (rules && out.length === 0)
    for (const [k, r] of Object.entries(rules)) {
      const v = (el as unknown as Record<string, number>)[k]
      if (typeof v !== 'number') continue
      if ((r.min !== undefined && v < r.min) || (r.max !== undefined && v > r.max)) out.push(`${k} ${Math.round(v)} mm is outside the usual range ${r.min ?? 0}–${r.max ?? '∞'} mm`)
    }
  return out
}

export function issueCounts(issues: Issue[]) {
  return { errors: issues.filter((i) => i.severity === 'error').length, warnings: issues.filter((i) => i.severity === 'warning').length, infos: issues.filter((i) => i.severity === 'info').length }
}
