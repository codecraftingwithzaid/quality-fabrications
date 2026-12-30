import * as React from 'react'
import { toast } from 'sonner'
import { cn, uid } from '@/lib/utils'
import { makeArc, makeBox, makeCylinder, makeMember, makePrism, rotateElement, scaleElement, translateElement } from '../model/components'
import type { DimGeom } from '../model/dimensions'
import { annotationGraphic, arrowHead, dimGraphic, paperAt, type Graphic } from '../model/graphics'
import { add, bbox2, clamp, dist2, m3ToEuler, mul, sub2, toDeg, type Box2, type M3 } from '../model/math'
import { boundsOf, shapeCorners } from '../model/shapes'
import { hitTest, marquee, orthoFrom, snapPoint, type SnapResult } from '../model/snap'
import { formatAngle, formatLength, parseLength } from '../model/units'
import { BASIS, depthOf, isPlanView, proj, projectionOf, unproj, viewBounds, workPlane, VIEW_AXES, VIEW_LABELS, type Prim } from '../model/views'
import type { Annotation, DesignModel, Element, ProjectionKey, V2, V3, ViewKey } from '../model/types'
import { DRAW_TOOLS, useEditor, type Camera2D } from '../store/editor-store'
import { generateCached, useLockedLayers, useViewData } from './state'

const MIN_ZOOM = 0.0004
const MAX_ZOOM = 25
const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000, 200000, 500000]

type Gesture =
  | { kind: 'pan'; sx: number; sy: number; cam: Camera2D }
  | { kind: 'pinch'; d0: number; mid0: V2; model0: V2; cam: Camera2D }
  | { kind: 'marquee'; a: V2; sa: V2 }
  | { kind: 'drag'; base: V2; ids: string[]; moved: boolean; sx: number; sy: number }
  | { kind: 'rotate'; pivot2: V2; pivot3: V3; a0: number; ids: string[] }
  | { kind: 'scale'; pivot2: V2; pivot3: V3; d0: number; ids: string[] }
  | { kind: 'handle'; handle: Handle }
  | { kind: 'annotation'; id: string; base: V2 }

interface Handle {
  id: string
  pt: V2
  apply: (el: Element, target: V2) => Element
}
type Draft = { pts: V2[]; refs: (SnapResult['ref'] | undefined)[] }

/** Rotation whose local X/Y/Z axes are the view's right / up / towards-viewer directions. */
function frameRotation(pk: ProjectionKey): V3 {
  const { r, up, n } = BASIS[pk]
  const m: M3 = [r[0], up[0], n[0], r[1], up[1], n[1], r[2], up[2], n[2]]
  return m3ToEuler(m)
}

const fmtTool: Record<string, string> = {
  select: 'Click to select, Shift-click to add, drag on empty space for a window selection (right to left selects crossing). Drag a free element to move it.',
  move: 'Drag from a base point to move the selection. Arrow keys nudge by the grid step.',
  rotate: 'Drag around the selection centre to rotate. Hold Shift for 15° steps.',
  scale: 'Drag away from or towards the selection centre to scale. Hold Shift for 10% steps.',
  line: 'Click the start point, then each next point. Type a length (or dx,dy) and press Enter. Esc or right-click ends the chain.',
  rect: 'Click one corner, then the opposite corner. Type width,height and press Enter.',
  polygon: 'Click each vertex. Click the first point or press Enter to close (3 points minimum).',
  circle: 'Click the centre, then a point on the circle. Type a radius and press Enter.',
  arc: 'Click the centre, then the start point, then the end point (counter-clockwise).',
  measure: 'Click two points to measure. Measurements are not saved.',
}

export function Viewport2D({ view, className }: { view: ViewKey; className?: string }) {
  const model = useEditor((s) => s.model)!
  const data = useViewData(view)
  const cam = useEditor((s) => s.cameras[view])
  const setCamera = useEditor((s) => s.setCamera)
  const fitSignal = useEditor((s) => s.fitSignal)
  const tool = useEditor((s) => s.tool)
  const dimMode = useEditor((s) => s.dimMode)
  const noteMode = useEditor((s) => s.noteMode)
  const selection = useEditor((s) => s.selection)
  const snapSettings = useEditor((s) => s.snap)
  const readOnly = useEditor((s) => s.readOnly)
  const lockedLayers = useLockedLayers()
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const svgRef = React.useRef<SVGSVGElement>(null)
  const [size, setSize] = React.useState({ w: 0, h: 0 })
  const [cursor, setCursor] = React.useState<{ pt: V2; snap: SnapResult } | null>(null)
  const [draft, setDraft] = React.useState<Draft | null>(null)
  const [box, setBox] = React.useState<{ a: V2; b: V2; crossing: boolean } | null>(null)
  const [hover, setHover] = React.useState<string | null>(null)
  const [measure, setMeasure] = React.useState<{ a: V2; b?: V2 } | null>(null)
  const [typed, setTyped] = React.useState<string | null>(null)
  const [note, setNote] = React.useState<{ kind: 'text' | 'leader' | 'callout'; at: V2; tip?: V2; value: string } | null>(null)
  const [spaceDown, setSpaceDown] = React.useState(false)
  const gesture = React.useRef<Gesture | null>(null)
  const pointers = React.useRef(new Map<number, V2>())
  const warnedGenerated = React.useRef(false)

  const pk = projectionOf(view, model)
  const basis = BASIS[pk]
  const depth = workPlane(view, model)
  const units = model.units.display
  const c: Camera2D = cam ?? { cx: 0, cy: 0, zoom: 0.05 }
  const tx = size.w / 2 - c.cx * c.zoom
  const ty = size.h / 2 + c.cy * c.zoom
  const camRef = React.useRef(c)
  camRef.current = c
  const sizeRef = React.useRef(size)
  sizeRef.current = size

  React.useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* ---------------------------------------------------------------- Fit */
  const fit = React.useCallback(() => {
    if (!data || !sizeRef.current.w) return
    let b: Box2
    if (view === 'detail') {
      const d = model.views.detail
      b = [d.center[0] - d.size[0] / 2, d.center[1] - d.size[1] / 2, d.center[0] + d.size[0] / 2, d.center[1] + d.size[1] / 2]
    } else {
      b = viewBounds(data.prims) ?? [-5000, -5000, 15000, 10000]
      for (const g of data.grids) b = [Math.min(b[0], g.a[0], g.b[0], g.bubble[0]), Math.min(b[1], g.a[1], g.b[1], g.bubble[1]), Math.max(b[2], g.a[0], g.b[0], g.bubble[0]), Math.max(b[3], g.a[1], g.b[1], g.bubble[1])]
    }
    const { w, h } = sizeRef.current
    const bw = Math.max(100, b[2] - b[0])
    const bh = Math.max(100, b[3] - b[1])
    const zoom = clamp(Math.min((w - 80) / bw, (h - 80) / bh) * 0.94, MIN_ZOOM, MAX_ZOOM)
    setCamera(view, { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, zoom })
  }, [data, view, model.views.detail, setCamera])
  const lastFit = React.useRef(-1)
  /** True once the user pans or zooms; until then the view keeps fitting as the layout settles. */
  const userMoved = React.useRef(false)
  const fittedSize = React.useRef('')
  React.useEffect(() => {
    if (!size.w || !data) return
    const sizeKey = `${Math.round(size.w)}x${Math.round(size.h)}`
    if (!cam || lastFit.current !== fitSignal || (!userMoved.current && fittedSize.current !== sizeKey)) {
      if (lastFit.current !== fitSignal) userMoved.current = false
      lastFit.current = fitSignal
      fittedSize.current = sizeKey
      fit()
    }
  }, [size.w, size.h, data, fitSignal, cam, fit])

  React.useEffect(() => {
    setDraft(null)
    setMeasure(null)
    setTyped(null)
    setNote(null)
  }, [tool, view, dimMode, noteMode])

  /* --------------------------------------------------------- Transforms */
  const toModel = (sx: number, sy: number, k = camRef.current): V2 => {
    const { w, h } = sizeRef.current
    return [k.cx + (sx - w / 2) / k.zoom, k.cy - (sy - h / 2) / k.zoom]
  }
  const toScreen = (p: V2): V2 => [p[0] * c.zoom + tx, -p[1] * c.zoom + ty]
  const local = (e: { clientX: number; clientY: number }): V2 => {
    const r = svgRef.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const toWorld = (uv: V2, d = depth): V3 => unproj(pk, uv, d)
  const worldDelta = (d: V2): V3 => add(mul(basis.r, d[0]), mul(basis.up, d[1]))
  const tol = 10 / c.zoom
  const selectable = React.useCallback((p: Prim) => !p.locked && !lockedLayers.has(p.layerId), [lockedLayers])

  const snapAt = (sx: number, sy: number, from?: V2, shift?: boolean): { pt: V2; snap: SnapResult } => {
    const raw = toModel(sx, sy)
    const s = snapPoint(raw, data?.snap ?? null, snapSettings, 10 / camRef.current.zoom)
    let pt = s.pt
    if (from && (snapSettings.ortho || shift)) pt = orthoFrom(from, s.kind === 'none' || s.kind === 'grid' ? s.pt : pt)
    return { pt, snap: s }
  }

  /* -------------------------------------------------------- Model edits */
  const commit = useEditor.getState().commit
  const thickness = isPlanView(pk) ? 150 : 100
  const addElement = (input: Element) => {
    const layer = useEditor.getState().activeLayer
    const el = model.layers.some((l) => l.id === layer && !l.locked) ? { ...input, layerId: layer } : input
    commit((m) => ({ ...m, elements: [...m.elements, el] }))
    useEditor.getState().select([el.id])
  }
  const addAnnotation = (a: Annotation) => {
    commit((m) => ({ ...m, annotations: [...m.annotations, a] }))
    useEditor.getState().select([a.id])
  }
  const count = (kind: string) => model.elements.filter((e) => e.kind === kind).length + 1
  const finishLine = (a: V2, b: V2) => {
    if (dist2(a, b) < 1) return
    addElement({ ...makeMember(uid('el'), toWorld(a), toWorld(b), useEditor.getState().activeProfile), name: `Member ${count('member')}` })
  }
  const finishRect = (a: V2, b: V2) => {
    if (Math.abs(a[0] - b[0]) < 1 || Math.abs(a[1] - b[1]) < 1) return
    const pts = [toWorld(a), toWorld(b), toWorld(a, depth + thickness)]
    const { min, max } = boundsOf(pts)
    addElement({ ...makeBox(uid('el'), [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, min[2]], [max[0] - min[0], max[1] - min[1], max[2] - min[2]]), name: `Block ${count('box')}` })
  }
  const finishPolygon = (pts: V2[]) => {
    if (pts.length < 3) return
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length
    addElement({ ...makePrism(uid('el'), toWorld([cx, cy]), pts.map((p) => [p[0] - cx, p[1] - cy] as [number, number]), thickness, frameRotation(pk)), name: `Polygon solid ${count('prism')}` })
  }
  const finishCircle = (center: V2, r: number) => {
    if (r < 1) return
    addElement({ ...makeCylinder(uid('el'), toWorld(center), r, thickness, frameRotation(pk)), name: `Cylinder ${count('cylinder')}` })
  }
  const finishArc = (center: V2, a: V2, b: V2) => {
    const r = dist2(center, a)
    if (r < 1) return
    const s = toDeg(Math.atan2(a[1] - center[1], a[0] - center[0]))
    let e = toDeg(Math.atan2(b[1] - center[1], b[0] - center[0]))
    while (e <= s) e += 360
    addElement({ ...makeArc(uid('el'), toWorld(center), frameRotation(pk), r, s, e, useEditor.getState().activeProfile), name: `Curved member ${count('arc')}` })
  }

  const selectedEls = React.useMemo(() => model.elements.filter((e) => selection.includes(e.id)), [model.elements, selection])
  const selectionPivot = (): { p2: V2; p3: V3 } | null => {
    const gen = generateCached(model)
    const corners = gen.parts.filter((p) => p.elementId && selection.includes(p.elementId)).flatMap((p) => shapeCorners(p.shape))
    if (!corners.length) return null
    const { min, max } = boundsOf(corners)
    const p3: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
    return { p2: proj(pk, p3), p3 }
  }
  const movableIds = () => selectedEls.filter((e) => !e.locked && !lockedLayers.has(e.layerId)).map((e) => e.id)
  const warnGenerated = () => {
    if (warnedGenerated.current) return
    warnedGenerated.current = true
    toast.info('Generated members follow the structure parameters', { description: 'Change the parameters, or use "Detach" in the properties panel to edit a member freely.' })
  }

  /* ------------------------------------------------------------ Handles */
  const handles = React.useMemo<Handle[]>(() => {
    if (readOnly || selection.length !== 1 || tool !== 'select') return []
    const el = model.elements.find((e) => e.id === selection[0])
    if (!el || el.locked || lockedLayers.has(el.layerId)) return []
    const out: Handle[] = []
    if (el.kind === 'member' || el.kind === 'handrail' || el.kind === 'walkway') {
      const a = proj(pk, el.start)
      const b = proj(pk, el.end)
      if (dist2(a, b) > 1) {
        out.push({ id: 'start', pt: a, apply: (e, t) => ('start' in e ? { ...e, start: unproj(pk, t, depthOf(pk, e.start)) } : e) })
        out.push({ id: 'end', pt: b, apply: (e, t) => ('end' in e ? { ...e, end: unproj(pk, t, depthOf(pk, e.end)) } : e) })
      }
    } else if (el.kind === 'box' && el.rotation.every((r) => Math.abs(r) < 1e-6)) {
      const corners = shapeCorners({ type: 'box', center: [el.position[0], el.position[1], el.position[2] + el.size[2] / 2], size: el.size, rotation: [0, 0, 0] })
      const r2 = bbox2(corners.map((q) => proj(pk, q)))
      const { min, max } = boundsOf(corners)
      const dn: [number, number] = [Math.min(depthOf(pk, min), depthOf(pk, max)), Math.max(depthOf(pk, min), depthOf(pk, max))]
      const mk = (id: string, fx: number | null, fy: number | null): Handle => ({
        id,
        pt: [fx === null ? (r2[0] + r2[2]) / 2 : fx ? r2[2] : r2[0], fy === null ? (r2[1] + r2[3]) / 2 : fy ? r2[3] : r2[1]],
        apply: (e, t) => {
          if (e.kind !== 'box') return e
          const nb: Box2 = [...r2] as Box2
          if (fx === 0) nb[0] = Math.min(t[0], r2[2] - 1)
          if (fx === 1) nb[2] = Math.max(t[0], r2[0] + 1)
          if (fy === 0) nb[1] = Math.min(t[1], r2[3] - 1)
          if (fy === 1) nb[3] = Math.max(t[1], r2[1] + 1)
          const pts = [unproj(pk, [nb[0], nb[1]], dn[0]), unproj(pk, [nb[2], nb[3]], dn[1])]
          const b2 = boundsOf(pts)
          return { ...e, position: [(b2.min[0] + b2.max[0]) / 2, (b2.min[1] + b2.max[1]) / 2, b2.min[2]], size: [b2.max[0] - b2.min[0], b2.max[1] - b2.min[1], b2.max[2] - b2.min[2]] }
        },
      })
      out.push(mk('sw', 0, 0), mk('se', 1, 0), mk('ne', 1, 1), mk('nw', 0, 1), mk('w', 0, null), mk('e', 1, null), mk('s', null, 0), mk('n', null, 1))
    } else if (el.kind === 'cylinder' || el.kind === 'arc') {
      const ax = shapeAxis(el.rotation)
      if (Math.abs(ax[0] * basis.n[0] + ax[1] * basis.n[1] + ax[2] * basis.n[2]) > 0.99) {
        const c2 = proj(pk, el.position)
        out.push({ id: 'radius', pt: [c2[0] + el.radius, c2[1]], apply: (e, t) => ('radius' in e ? { ...e, radius: Math.max(1, dist2(c2, t)) } : e) })
      }
    } else if (el.kind === 'opening' && pk === el.wall) {
      const alongX = el.wall === 'front' || el.wall === 'rear'
      const P = (a: number, z: number) => proj(pk, alongX ? [a, 0, z] : [0, a, z])
      const p1 = P(el.offset - el.width / 2, el.sill)
      const p2 = P(el.offset + el.width / 2, el.sill + el.height)
      const r2 = bbox2([p1, p2])
      const back = (pt: V2): { a: number; z: number } => {
        const w = unproj(pk, pt, 0)
        return { a: alongX ? w[0] : w[1], z: w[2] }
      }
      const mk = (id: string, fx: number | null, fy: number | null): Handle => ({
        id,
        pt: [fx === null ? (r2[0] + r2[2]) / 2 : fx ? r2[2] : r2[0], fy === null ? (r2[1] + r2[3]) / 2 : fy ? r2[3] : r2[1]],
        apply: (e, t) => {
          if (e.kind !== 'opening') return e
          const nb: Box2 = [...r2] as Box2
          if (fx === 0) nb[0] = Math.min(t[0], r2[2] - 50)
          if (fx === 1) nb[2] = Math.max(t[0], r2[0] + 50)
          if (fy === 0) nb[1] = Math.max(0, Math.min(t[1], r2[3] - 50))
          if (fy === 1) nb[3] = Math.max(t[1], r2[1] + 50)
          const q1 = back([nb[0], nb[1]])
          const q2 = back([nb[2], nb[3]])
          const a0 = Math.min(q1.a, q2.a)
          const a1 = Math.max(q1.a, q2.a)
          return { ...e, offset: (a0 + a1) / 2, width: a1 - a0, sill: Math.min(q1.z, q2.z), height: Math.abs(q2.z - q1.z) }
        },
      })
      out.push(mk('sw', 0, 0), mk('se', 1, 0), mk('ne', 1, 1), mk('nw', 0, 1), mk('w', 0, null), mk('e', 1, null), mk('s', null, 0), mk('n', null, 1))
    }
    return out
  }, [readOnly, selection, tool, model.elements, lockedLayers, pk, basis])

  /* ---------------------------------------------------- Pointer handling */
  const hitAnnotation = (p: V2): Annotation | null => {
    const paper = paperAt(model.setup.scale, 10 / c.zoom)
    for (const a of [...model.annotations].reverse()) {
      if (a.view !== view || !a.visible || lockedLayers.has(a.layerId)) continue
      if ((a.type === 'text' || a.type === 'leader' || a.type === 'callout') && dist2(a.at, p) < paper.text * 2.5) return a
      if (a.type === 'leader' || a.type === 'callout') if (dist2(a.tip, p) < tol) return a
    }
    const dim = data?.dims.find((d) => !d.auto && d.kind === 'linear' && distToDim(d, p) < tol)
    return dim ? (model.annotations.find((a) => a.id === dim.id) ?? null) : null
  }

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!data) return
    const [sx, sy] = local(e)
    svgRef.current?.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, [sx, sy])
    if (pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()] as [V2, V2]
      const mid: V2 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]
      userMoved.current = true
      gesture.current = { kind: 'pinch', d0: Math.max(1, dist2(p1, p2)), mid0: mid, model0: toModel(mid[0], mid[1]), cam: camRef.current }
      setDraft(null)
      return
    }
    if (e.button === 1 || e.button === 2 || spaceDown) {
      e.preventDefault()
      userMoved.current = true
      gesture.current = { kind: 'pan', sx, sy, cam: camRef.current }
      return
    }
    if (e.button !== 0) return
    const shift = e.shiftKey
    const s = snapAt(sx, sy, draft?.pts[draft.pts.length - 1], shift)
    const p = s.pt
    const raw = toModel(sx, sy)
    const ed = useEditor.getState()

    // Handles first
    if (tool === 'select') {
      const h = handles.find((hd) => dist2(toScreen(hd.pt), [sx, sy]) < 9)
      if (h) {
        ed.beginGesture()
        gesture.current = { kind: 'handle', handle: h }
        return
      }
    }
    if (tool === 'select') {
      const prim = hitTest(data.prims, raw, tol, selectable)
      const ann = prim ? null : hitAnnotation(raw)
      if (ann) {
        ed.select([ann.id], shift ? 'toggle' : 'replace')
        if (!readOnly && !ann.locked) {
          ed.beginGesture()
          gesture.current = { kind: 'annotation', id: ann.id, base: raw }
        }
        return
      }
      if (prim) {
        const already = useEditor.getState().selection.includes(prim.sel)
        if (shift) ed.select([prim.sel], 'toggle')
        else if (!already) ed.select([prim.sel])
        const sel = useEditor.getState().selection
        const isElement = model.elements.some((el) => el.id === prim.sel)
        const ids = !shift && isElement && !readOnly ? sel.filter((id) => model.elements.some((el) => el.id === id && !el.locked && !lockedLayers.has(el.layerId))) : []
        gesture.current = { kind: 'drag', base: p, ids, moved: false, sx, sy }
        return
      }
      gesture.current = { kind: 'marquee', a: raw, sa: [sx, sy] }
      return
    }
    if (readOnly && tool !== 'measure') {
      toast.info(readOnly)
      return
    }
    if (tool === 'move') {
      const ids = movableIds()
      if (!ids.length) {
        if (selection.length) warnGenerated()
        else toast.info('Select one or more free elements to move')
        return
      }
      ed.beginGesture()
      gesture.current = { kind: 'drag', base: p, ids, moved: false, sx, sy }
      return
    }
    if (tool === 'rotate' || tool === 'scale') {
      const ids = movableIds()
      const piv = selectionPivot()
      if (!ids.length || !piv) {
        if (selection.length) warnGenerated()
        else toast.info(`Select one or more free elements to ${tool}`)
        return
      }
      ed.beginGesture()
      gesture.current = tool === 'rotate' ? { kind: 'rotate', pivot2: piv.p2, pivot3: piv.p3, a0: Math.atan2(raw[1] - piv.p2[1], raw[0] - piv.p2[0]), ids } : { kind: 'scale', pivot2: piv.p2, pivot3: piv.p3, d0: Math.max(1e-6, dist2(raw, piv.p2)), ids }
      return
    }
    if (tool === 'measure') {
      setMeasure((m) => (!m || m.b ? { a: p } : { a: m.a, b: p }))
      return
    }
    if (tool === 'annotate') {
      if (noteMode === 'text') setNote({ kind: 'text', at: p, value: '' })
      else if (!draft) setDraft({ pts: [p], refs: [s.snap.ref] })
      else {
        setNote({ kind: noteMode, tip: draft.pts[0], at: p, value: noteMode === 'callout' ? '' : '' })
        setDraft(null)
      }
      return
    }
    if (tool === 'dimension') {
      if (dimMode === 'radius' || dimMode === 'diameter') {
        const prim = hitTest(data.prims, raw, tol)
        const el = prim && model.elements.find((x) => x.id === prim.sel && (x.kind === 'cylinder' || x.kind === 'arc'))
        if (!el) {
          toast.info('Click a circle (cylinder) or curved member to dimension its radius')
          return
        }
        const c2 = proj(pk, (el as Extract<Element, { position: V3 }>).position)
        addAnnotation({ id: uid('an'), type: 'dim-radial', view, layerId: 'ly-dimensions', visible: true, locked: false, target: el.id, mode: dimMode, angle: Math.atan2(raw[1] - c2[1], raw[0] - c2[0]) })
        return
      }
      const need = dimMode === 'angular' ? 3 : 2
      const pts = [...(draft?.pts ?? []), p]
      const refs = [...(draft?.refs ?? []), s.snap.ref]
      if (pts.length <= need) {
        setDraft({ pts, refs })
        return
      }
      if (dimMode === 'angular') {
        const [v, a, b] = pts as [V2, V2, V2]
        addAnnotation({ id: uid('an'), type: 'dim-angular', view, layerId: 'ly-dimensions', visible: true, locked: false, vertex: { pt: v, ref: refs[0] }, a: { pt: a, ref: refs[1] }, b: { pt: b, ref: refs[2] }, radius: Math.max(dist2(v, p), tol * 2) })
      } else {
        const [a, b] = pts as [V2, V2]
        const { orient, offset } = linearPlacement(a, b, p, dimMode === 'aligned')
        addAnnotation({ id: uid('an'), type: 'dim-linear', view, layerId: 'ly-dimensions', visible: true, locked: false, a: { pt: a, ref: refs[0] }, b: { pt: b, ref: refs[1] }, orient, offset })
      }
      setDraft(null)
      return
    }
    if (DRAW_TOOLS.includes(tool)) {
      const pts = [...(draft?.pts ?? []), p]
      if (tool === 'line') {
        const prev = draft?.pts[draft.pts.length - 1]
        if (prev) finishLine(prev, p)
        setDraft({ pts: [p], refs: [] })
        return
      }
      if (tool === 'rect') {
        if (pts.length === 2) {
          finishRect(pts[0]!, pts[1]!)
          setDraft(null)
        } else setDraft({ pts, refs: [] })
        return
      }
      if (tool === 'circle') {
        if (pts.length === 2) {
          finishCircle(pts[0]!, dist2(pts[0]!, pts[1]!))
          setDraft(null)
        } else setDraft({ pts, refs: [] })
        return
      }
      if (tool === 'arc') {
        if (pts.length === 3) {
          finishArc(pts[0]!, pts[1]!, pts[2]!)
          setDraft(null)
        } else setDraft({ pts, refs: [] })
        return
      }
      if (tool === 'polygon') {
        if (pts.length > 3 && dist2(pts[0]!, p) <= tol) {
          finishPolygon(pts.slice(0, -1))
          setDraft(null)
        } else setDraft({ pts, refs: [] })
      }
    }
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!data) return
    const [sx, sy] = local(e)
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, [sx, sy])
    const g = gesture.current
    const ed = useEditor.getState()
    if (g?.kind === 'pinch' && pointers.current.size === 2) {
      const [p1, p2] = [...pointers.current.values()] as [V2, V2]
      const d = Math.max(1, dist2(p1, p2))
      const mid: V2 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]
      const zoom = clamp(g.cam.zoom * (d / g.d0), MIN_ZOOM, MAX_ZOOM)
      const { w, h } = sizeRef.current
      setCamera(view, { zoom, cx: g.model0[0] - (mid[0] - w / 2) / zoom, cy: g.model0[1] + (mid[1] - h / 2) / zoom })
      return
    }
    if (g?.kind === 'pan') {
      setCamera(view, { ...g.cam, cx: g.cam.cx - (sx - g.sx) / g.cam.zoom, cy: g.cam.cy + (sy - g.sy) / g.cam.zoom })
      return
    }
    const raw = toModel(sx, sy)
    const from = g?.kind === 'drag' ? g.base : draft?.pts[draft.pts.length - 1] ?? measure?.a
    const s = snapAt(sx, sy, from, e.shiftKey)
    setCursor(s)
    ed.setCursor({ uv: s.pt, world: toWorld(s.pt), snap: s.snap.kind })
    if (!g) {
      if (tool === 'select') {
        const prim = hitTest(data.prims, raw, tol, selectable)
        setHover(prim?.sel ?? null)
      }
      return
    }
    if (g.kind === 'marquee') {
      setBox({ a: g.a, b: raw, crossing: raw[0] < g.a[0] })
      return
    }
    if (g.kind === 'handle') {
      const id = ed.selection[0]
      ed.preview((m) => ({ ...m, elements: m.elements.map((el) => (el.id === id ? g.handle.apply(el, s.pt) : el)) }))
      return
    }
    if (g.kind === 'annotation') {
      const d = sub2(raw, g.base)
      ed.preview((m) => ({
        ...m,
        annotations: m.annotations.map((a) => {
          if (a.id !== g.id) return a
          if (a.type === 'text' || a.type === 'leader' || a.type === 'callout') return { ...a, at: [a.at[0] + d[0], a.at[1] + d[1]] as V2 }
          if (a.type === 'dim-linear') {
            const base = ed.gestureBase?.annotations.find((x) => x.id === g.id)
            if (base?.type !== 'dim-linear') return a
            const dir: V2 = base.orient === 'h' ? [1, 0] : base.orient === 'v' ? [0, 1] : normDir(base.a.pt, base.b.pt)
            const n: V2 = [-dir[1], dir[0]]
            return { ...a, offset: base.offset + d[0] * n[0] + d[1] * n[1] }
          }
          return a
        }),
      }))
      return
    }
    if (g.kind === 'drag') {
      if (!g.moved && Math.hypot(sx - g.sx, sy - g.sy) < 4) return
      if (!g.ids.length) {
        if (!g.moved && tool === 'select' && ed.selection.length && !ed.selection.some((id) => model.elements.some((el) => el.id === id))) warnGenerated()
        g.moved = true
        return
      }
      if (!g.moved) {
        g.moved = true
        if (!ed.gestureBase) ed.beginGesture()
      }
      const d = worldDelta(sub2(s.pt, g.base))
      ed.preview((m) => ({ ...m, elements: m.elements.map((el) => (g.ids.includes(el.id) ? translateElement(el, d) : el)) }))
      return
    }
    if (g.kind === 'rotate') {
      let a = Math.atan2(raw[1] - g.pivot2[1], raw[0] - g.pivot2[0]) - g.a0
      if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12)
      ed.preview((m) => ({ ...m, elements: m.elements.map((el) => (g.ids.includes(el.id) ? rotateElement(el, basis.n, a, g.pivot3) : el)) }))
      setCursor({ pt: raw, snap: { pt: raw, kind: 'none' } })
      ed.setCursor({ uv: raw, world: toWorld(raw), snap: 'none' })
      return
    }
    if (g.kind === 'scale') {
      let f = clamp(dist2(raw, g.pivot2) / g.d0, 0.05, 50)
      if (e.shiftKey) f = Math.max(0.1, Math.round(f * 10) / 10)
      ed.preview((m) => ({ ...m, elements: m.elements.map((el) => (g.ids.includes(el.id) ? scaleElement(el, f, g.pivot3, basis.n) : el)) }))
    }
  }

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    gesture.current = null
    const ed = useEditor.getState()
    if (!g) return
    if (g.kind === 'marquee') {
      const [sx, sy] = local(e)
      if (Math.hypot(sx - g.sa[0], sy - g.sa[1]) < 4) {
        if (!e.shiftKey) ed.select([])
      } else if (data) {
        const b = toModel(sx, sy)
        const rect: Box2 = [Math.min(g.a[0], b[0]), Math.min(g.a[1], b[1]), Math.max(g.a[0], b[0]), Math.max(g.a[1], b[1])]
        const hits = marquee(data.prims, rect, b[0] < g.a[0], selectable)
        ed.select([...new Set(hits.map((h) => h.sel))], e.shiftKey ? 'add' : 'replace')
      }
      setBox(null)
      return
    }
    if (g.kind === 'drag' || g.kind === 'rotate' || g.kind === 'scale' || g.kind === 'handle' || g.kind === 'annotation') ed.endGesture()
  }

  const onDoubleClick = () => {
    if (tool === 'polygon' && draft && draft.pts.length >= 3) {
      finishPolygon(draft.pts)
      setDraft(null)
    } else if (tool === 'line') setDraft(null)
  }

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    if (draft) {
      if (tool === 'polygon' && draft.pts.length >= 3) finishPolygon(draft.pts)
      setDraft(null)
    }
  }

  /* -------------------------------------------- Wheel zoom (non-passive) */
  React.useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      userMoved.current = true
      const r = svg.getBoundingClientRect()
      const sx = e.clientX - r.left
      const sy = e.clientY - r.top
      const k = camRef.current
      const before = toModel(sx, sy, k)
      const zoom = clamp(k.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), MIN_ZOOM, MAX_ZOOM)
      const { w, h } = sizeRef.current
      setCamera(view, { zoom, cx: before[0] - (sx - w / 2) / zoom, cy: before[1] + (sy - h / 2) / zoom })
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [view, setCamera]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------------------------------------------------- Keyboard */
  React.useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    const down = (e: KeyboardEvent) => {
      if (e.key === ' ' && !isField(e.target)) setSpaceDown(true)
      if (isField(e.target)) return
      const drawing = draft && (DRAW_TOOLS.includes(tool) || tool === 'dimension' || tool === 'annotate')
      if (e.key === 'Escape' && (draft || measure || typed !== null)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (tool === 'polygon' && draft && draft.pts.length >= 3) finishPolygon(draft.pts)
        setDraft(null)
        setMeasure(null)
        setTyped(null)
        return
      }
      if (!drawing || !['line', 'rect', 'circle', 'polygon'].includes(tool)) return
      if ((typed === null ? /^[0-9.\-]$/ : /^[0-9.,'"\-m]$/).test(e.key) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        e.stopImmediatePropagation()
        setTyped((t) => (t ?? '') + e.key)
      } else if (e.key === 'Backspace' && typed !== null) {
        e.preventDefault()
        e.stopImmediatePropagation()
        setTyped((t) => (t && t.length > 1 ? t.slice(0, -1) : null))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        e.stopImmediatePropagation()
        applyTyped()
      }
    }
    const up = (e: KeyboardEvent) => e.key === ' ' && setSpaceDown(false)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up)
    }
  })

  const applyTyped = () => {
    if (!draft) return
    const last = draft.pts[draft.pts.length - 1]!
    const cur = cursor?.pt ?? [last[0] + 1, last[1]]
    if (typed === null) {
      if (tool === 'polygon' && draft.pts.length >= 3) {
        finishPolygon(draft.pts)
        setDraft(null)
      } else if (tool === 'line') setDraft(null)
      return
    }
    const parts = typed.split(',').map((t) => parseLength(t, units))
    setTyped(null)
    if (parts.some((v) => v === null)) {
      toast.error(`Could not read "${typed}". Type a length such as 6000 or 6 m.`)
      return
    }
    const nums = parts as number[]
    if (tool === 'line' || tool === 'polygon') {
      const target: V2 = nums.length >= 2 ? [last[0] + nums[0]!, last[1] + nums[1]!] : (() => {
        // Direction comes from the cursor; with the cursor still on the start point it
        // falls back to the view's horizontal axis so a typed length is never dropped.
        const dx = cur[0] - last[0]
        const dy = cur[1] - last[1]
        const l = Math.hypot(dx, dy)
        const [ux, uy] = l < 1e-6 ? [1, 0] : [dx / l, dy / l]
        return [last[0] + ux * nums[0]!, last[1] + uy * nums[0]!] as V2
      })()
      if (tool === 'line') {
        finishLine(last, target)
        setDraft({ pts: [target], refs: [] })
      } else setDraft({ pts: [...draft.pts, target], refs: [] })
    } else if (tool === 'rect') {
      const w = nums[0]!
      const h = nums[1] ?? nums[0]!
      const sxn = Math.sign(cur[0] - last[0]) || 1
      const syn = Math.sign(cur[1] - last[1]) || 1
      finishRect(last, [last[0] + w * sxn, last[1] + h * syn])
      setDraft(null)
    } else if (tool === 'circle') {
      finishCircle(last, nums[0]!)
      setDraft(null)
    }
  }

  /* ----------------------------------------------------------- Rendering */
  const paper = paperAt(model.setup.scale, 10 / c.zoom)
  const highlight = React.useMemo(() => {
    if (!data) return []
    const set = new Set(selection)
    return data.prims.filter((p) => set.has(p.sel) || set.has(p.id))
  }, [data, selection])
  const hovered = React.useMemo(() => (hover && data ? data.prims.filter((p) => p.sel === hover) : []), [hover, data])

  const grid = gridSteps(c.zoom, snapSettings.gridSize)
  const showSection = isPlanView(pk) && !!model.structure
  const sectionLine = showSection ? [proj(pk, [-3000, model.views.sectionY, 0]), proj(pk, [model.structure!.width + 3000, model.views.sectionY, 0])] : null
  const detail = model.views.detail
  const showDetailBox = view !== 'detail' && pk === detail.parent

  const preview = renderDraft()
  function renderDraft(): React.ReactNode {
    const cur = cursor?.pt
    if (box) {
      const r = [Math.min(box.a[0], box.b[0]), Math.min(box.a[1], box.b[1]), Math.abs(box.b[0] - box.a[0]), Math.abs(box.b[1] - box.a[1])]
      return <rect x={r[0]} y={r[1]} width={r[2]} height={r[3]} className={cn(box.crossing ? 'fill-success/10 stroke-success' : 'fill-info/10 stroke-info')} strokeDasharray={box.crossing ? '6 4' : undefined} vectorEffect="non-scaling-stroke" strokeWidth={1} />
    }
    if (measure) {
      const b = measure.b ?? cur
      if (!b) return null
      return <polyline points={pts([measure.a, b])} className="stroke-info" strokeWidth={1.5} strokeDasharray="5 3" fill="none" vectorEffect="non-scaling-stroke" />
    }
    if (!draft || !cur) return null
    const all = [...draft.pts, cur]
    const stroke = 'stroke-primary'
    if (tool === 'line' || tool === 'polygon' || (tool === 'annotate' && draft.pts.length) || (tool === 'dimension' && dimMode !== 'angular'))
      return <polyline points={pts(tool === 'polygon' ? [...all, ...(all.length > 2 ? [draft.pts[0]!] : [])] : all)} className={stroke} strokeWidth={1.5} fill="none" strokeDasharray={tool === 'polygon' ? '6 3' : undefined} vectorEffect="non-scaling-stroke" />
    if (tool === 'dimension' && dimMode === 'angular') return <polyline points={pts(all.length >= 3 ? [all[1]!, all[0]!, all[2]!] : all)} className={stroke} strokeWidth={1.2} fill="none" vectorEffect="non-scaling-stroke" />
    if (tool === 'rect') {
      const [a] = draft.pts as [V2]
      return <rect x={Math.min(a[0], cur[0])} y={Math.min(a[1], cur[1])} width={Math.abs(cur[0] - a[0])} height={Math.abs(cur[1] - a[1])} className="fill-primary/10 stroke-primary" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    }
    if (tool === 'circle') {
      const [a] = draft.pts as [V2]
      return <circle cx={a[0]} cy={a[1]} r={dist2(a, cur)} className="fill-primary/10 stroke-primary" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    }
    if (tool === 'arc') {
      const [ctr, a] = draft.pts as [V2, V2 | undefined]
      if (!a) return <polyline points={pts([ctr, cur])} className={stroke} strokeWidth={1} strokeDasharray="4 3" fill="none" vectorEffect="non-scaling-stroke" />
      const r = dist2(ctr, a)
      const s = Math.atan2(a[1] - ctr[1], a[0] - ctr[0])
      let en = Math.atan2(cur[1] - ctr[1], cur[0] - ctr[0])
      while (en <= s) en += Math.PI * 2
      const arc = Array.from({ length: 33 }, (_, i) => [ctr[0] + r * Math.cos(s + ((en - s) * i) / 32), ctr[1] + r * Math.sin(s + ((en - s) * i) / 32)] as V2)
      return <polyline points={pts(arc)} className={stroke} strokeWidth={1.5} fill="none" vectorEffect="non-scaling-stroke" />
    }
    return null
  }

  const liveLabel = (() => {
    const cur = cursor?.pt
    if (measure && (measure.b ?? cur)) {
      const b = measure.b ?? cur!
      const d = sub2(b, measure.a)
      return `${formatLength(Math.hypot(d[0], d[1]), units)} · Δ${VIEW_AXES[pk][0]} ${formatLength(Math.abs(d[0]), units)} · Δ${VIEW_AXES[pk][1]} ${formatLength(Math.abs(d[1]), units)} · ${formatAngle(toDeg(Math.atan2(d[1], d[0])))}`
    }
    if (!draft || !cur) return null
    const last = draft.pts[draft.pts.length - 1]!
    if (tool === 'rect') return `${formatLength(Math.abs(cur[0] - last[0]), units)} × ${formatLength(Math.abs(cur[1] - last[1]), units)}`
    if (tool === 'circle') return `R ${formatLength(dist2(last, cur), units)}`
    if (tool === 'line' || tool === 'polygon') return `${formatLength(dist2(last, cur), units)} at ${formatAngle(toDeg(Math.atan2(cur[1] - last[1], cur[0] - last[0])))}`
    if (tool === 'dimension' && draft.pts.length === 2 && dimMode !== 'angular') {
      const { orient } = linearPlacement(draft.pts[0]!, draft.pts[1]!, cur, dimMode === 'aligned')
      const v = orient === 'h' ? Math.abs(draft.pts[1]![0] - draft.pts[0]![0]) : orient === 'v' ? Math.abs(draft.pts[1]![1] - draft.pts[0]![1]) : dist2(draft.pts[0]!, draft.pts[1]!)
      return formatLength(v, units)
    }
    return null
  })()

  const hint = readOnly && tool !== 'select' && tool !== 'measure' ? readOnly : tool === 'dimension' ? `${dimMode === 'linear' ? 'Linear' : dimMode === 'aligned' ? 'Aligned' : dimMode === 'angular' ? 'Angular' : dimMode === 'radius' ? 'Radius' : 'Diameter'} dimension: ${dimMode === 'angular' ? 'click the vertex, a point on each arm, then the arc position.' : dimMode === 'radius' || dimMode === 'diameter' ? 'click a circle or curved member.' : 'click two points, then where the dimension line goes. Snapped points stay associative.'}` : tool === 'annotate' ? (noteMode === 'text' ? 'Click where the text goes.' : noteMode === 'leader' ? 'Click the arrow point, then the text position.' : 'Click the item, then where the callout bubble goes.') : fmtTool[tool]

  const cursorStyle = spaceDown || gesture.current?.kind === 'pan' ? 'grabbing' : tool === 'select' ? (hover ? 'pointer' : 'default') : 'crosshair'
  const showCursorMarker = cursor && tool !== 'select' && !(tool === 'rotate' || tool === 'scale')

  return (
    <div ref={wrapRef} className={cn('relative h-full min-h-0 w-full overflow-hidden bg-[var(--canvas)] select-none', className)} style={{ ['--canvas' as string]: 'color-mix(in oklab, var(--background) 70%, var(--card))' }}>
      <svg
        ref={svgRef}
        width={size.w}
        height={size.h}
        className="absolute inset-0 touch-none text-foreground outline-none"
        style={{ cursor: cursorStyle }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          setCursor(null)
          setHover(null)
        }}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        role="application"
        aria-label={`${VIEW_LABELS[view]} — 2D drawing view`}
      >
        <defs>
          <pattern id={`g1-${view}`} width={grid.minorPx} height={grid.minorPx} patternUnits="userSpaceOnUse" x={mod(tx, grid.minorPx)} y={mod(ty, grid.minorPx)}>
            <path d={`M ${grid.minorPx} 0 L 0 0 0 ${grid.minorPx}`} fill="none" className="stroke-border" strokeWidth={0.6} />
          </pattern>
          <pattern id={`g2-${view}`} width={grid.majorPx} height={grid.majorPx} patternUnits="userSpaceOnUse" x={mod(tx, grid.majorPx)} y={mod(ty, grid.majorPx)}>
            <path d={`M ${grid.majorPx} 0 L 0 0 0 ${grid.majorPx}`} fill="none" className="stroke-border-strong" strokeWidth={0.8} />
          </pattern>
          <pattern id={`hatch-${view}`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1={0} y1={0} x2={0} y2={6} className="stroke-foreground/45" strokeWidth={1.2} />
          </pattern>
          <clipPath id={`clip-${view}`}>
            <rect x={0} y={0} width={size.w} height={size.h} />
          </clipPath>
        </defs>
        <rect width={size.w} height={size.h} fill={`url(#g1-${view})`} />
        <rect width={size.w} height={size.h} fill={`url(#g2-${view})`} />
        <line x1={tx} y1={0} x2={tx} y2={size.h} className="stroke-info/40" strokeWidth={1} />
        <line x1={0} y1={ty} x2={size.w} y2={ty} className="stroke-danger/35" strokeWidth={1} />
        <g transform={`matrix(${c.zoom} 0 0 ${-c.zoom} ${tx} ${ty})`}>
          {model.setup.boundary.enabled && isPlanView(pk) && <BoundaryRect min={model.setup.boundary.min} max={model.setup.boundary.max} pk={pk} />}
          {data && <GridLines grids={data.grids} paper={paper} />}
          {data && <PrimsLayer prims={data.prims} hatchId={`hatch-${view}`} />}
          {sectionLine && <SectionMarker a={sectionLine[0]!} b={sectionLine[1]!} paper={paper} />}
          {showDetailBox && <rect x={detail.center[0] - detail.size[0] / 2} y={detail.center[1] - detail.size[1] / 2} width={detail.size[0]} height={detail.size[1]} fill="none" className="stroke-info" strokeDasharray="10 5" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />}
          {data && <DimsLayer dims={data.dims} paper={paper} units={units} selection={selection} />}
          <AnnotationsLayer annotations={model.annotations} view={view} paper={paper} selection={selection} />
          {hovered.map((p) => (
            <polygon key={`h-${p.id}`} points={pts(p.outline)} fill="none" className="stroke-primary/60" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          ))}
          {highlight.map((p) => (
            <polygon key={`s-${p.id}`} points={pts(p.outline)} className="fill-primary/15 stroke-primary" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ))}
          {preview}
        </g>
        {showDetailBox && <text x={toScreen([detail.center[0] - detail.size[0] / 2, 0])[0] + 4} y={toScreen([0, detail.center[1] + detail.size[1] / 2])[1] - 6} className="fill-info text-[11px] font-semibold">D1</text>}
        {handles.map((h) => {
          const [x, y] = toScreen(h.pt)
          return <rect key={h.id} x={x - 4.5} y={y - 4.5} width={9} height={9} className="fill-card stroke-primary" strokeWidth={1.5} style={{ cursor: 'move' }} />
        })}
        {showCursorMarker && <SnapMarker at={toScreen(cursor.pt)} kind={cursor.snap.kind} />}
        {liveLabel && cursor && (
          <g transform={`translate(${toScreen(cursor.pt)[0] + 14} ${toScreen(cursor.pt)[1] + 18})`}>
            <rect x={-4} y={-13} width={liveLabel.length * 6.4 + 8} height={18} rx={3} className="fill-popover stroke-border" />
            <text className="fill-foreground font-mono text-[11px] tabular-nums">{liveLabel}</text>
          </g>
        )}
        <Rulers w={size.w} h={size.h} tx={tx} ty={ty} zoom={c.zoom} step={grid.major} pk={pk} units={units} />
        <AxisIndicator pk={pk} h={size.h} />
      </svg>
      {hint && (
        <p className="pointer-events-none absolute top-6 left-7 max-w-[min(34rem,calc(100%-4rem))] rounded-md bg-popover/90 px-2.5 py-1.5 text-[11.5px] leading-snug text-muted-foreground shadow-card backdrop-blur max-md:hidden">
          {hint}
        </p>
      )}
      {typed !== null && cursor && (
        <div className="absolute rounded-md border border-primary bg-popover px-2 py-1 font-mono text-[12px] shadow-overlay" style={{ left: toScreen(cursor.pt)[0] + 14, top: toScreen(cursor.pt)[1] - 34 }} role="status">
          {typed}
          <span className="ml-1 animate-pulse">|</span>
          <span className="ml-2 text-muted-foreground">Enter</span>
        </div>
      )}
      {note && (
        <NoteInput
          at={toScreen(note.at)}
          kind={note.kind}
          onCancel={() => setNote(null)}
          onSubmit={(text) => {
            if (!text.trim()) return setNote(null)
            const base = { id: uid('an'), view, layerId: 'ly-annotations', visible: true, locked: false }
            const nextLabel = String(model.annotations.filter((a) => a.type === 'callout' && a.view === view).length + 1)
            if (note.kind === 'text') addAnnotation({ ...base, type: 'text', at: note.at, text: text.trim(), size: 3.5, rotation: 0 })
            else if (note.kind === 'leader') addAnnotation({ ...base, type: 'leader', tip: note.tip!, at: note.at, text: text.trim() })
            else addAnnotation({ ...base, type: 'callout', tip: note.tip!, at: note.at, label: nextLabel, text: text.trim() })
            setNote(null)
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------ Helpers */
const pts = (p: V2[]) => p.map((q) => `${q[0]},${q[1]}`).join(' ')
const mod = (a: number, n: number) => ((a % n) + n) % n
const normDir = (a: V2, b: V2): V2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
}
function shapeAxis(rot: V3): V3 {
  const r = rot.map((d) => (d * Math.PI) / 180) as V3
  const [ca, sa, cb, sb] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1])]
  return [sb, -sa * cb, ca * cb]
}
function linearPlacement(a: V2, b: V2, p: V2, aligned: boolean): { orient: 'h' | 'v' | 'aligned'; offset: number } {
  if (aligned) {
    const dir = normDir(a, b)
    const n: V2 = [-dir[1], dir[0]]
    return { orient: 'aligned', offset: (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] }
  }
  const mid: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const horizontal = Math.abs(p[1] - mid[1]) >= Math.abs(p[0] - mid[0]) || Math.abs(b[1] - a[1]) < 1e-6
  return horizontal && Math.abs(b[0] - a[0]) > 1e-6 ? { orient: 'h', offset: p[1] - a[1] } : { orient: 'v', offset: -(p[0] - a[0]) }
}
function distToDim(g: DimGeom, p: V2) {
  if (g.kind !== 'linear') return Infinity
  const n: V2 = [-g.dir[1], g.dir[0]]
  const d1: V2 = [g.p1[0] + n[0] * g.offset, g.p1[1] + n[1] * g.offset]
  const k = g.offset - ((g.p2[0] - g.p1[0]) * n[0] + (g.p2[1] - g.p1[1]) * n[1])
  const d2: V2 = [g.p2[0] + n[0] * k, g.p2[1] + n[1] * k]
  const ab = sub2(d2, d1)
  const l2 = ab[0] * ab[0] + ab[1] * ab[1]
  const t = l2 < 1e-9 ? 0 : clamp(((p[0] - d1[0]) * ab[0] + (p[1] - d1[1]) * ab[1]) / l2, 0, 1)
  return dist2(p, [d1[0] + ab[0] * t, d1[1] + ab[1] * t])
}

function gridSteps(zoom: number, base: number) {
  const start = Math.max(1, base)
  let minor = NICE.find((s) => s >= start && s * zoom >= 8) ?? start * Math.ceil(8 / (start * zoom))
  if (minor * zoom < 8) minor = NICE[NICE.length - 1]!
  const major = minor * 5 * zoom >= 40 ? minor * 5 : minor * 10
  return { minor, major, minorPx: minor * zoom, majorPx: major * zoom }
}

const PrimsLayer = React.memo(function PrimsLayer({ prims, hatchId }: { prims: Prim[]; hatchId: string }) {
  return (
    <g>
      {prims.map((p) => {
        const dashed = p.style === 'overhead' || p.style === 'hidden'
        const cut = p.style === 'cut'
        const sheet = p.category === 'roof-sheet' || p.category === 'wall-panel' || p.category === 'skylight'
        return (
          <g key={p.id}>
            {p.circle && !dashed ? (
              <circle cx={p.circle.c[0]} cy={p.circle.c[1]} r={p.circle.r} className={cut ? 'fill-foreground/70' : 'fill-card'} stroke="currentColor" strokeWidth={cut ? 1.4 : 0.9} vectorEffect="non-scaling-stroke" />
            ) : (
              <polygon
                points={pts(p.outline)}
                fill={dashed ? 'none' : cut ? (sheet ? 'currentColor' : `url(#${hatchId})`) : 'var(--card)'}
                fillOpacity={cut && sheet ? 0.55 : 1}
                stroke="currentColor"
                strokeOpacity={dashed ? 0.55 : sheet && !cut ? 0.55 : 0.9}
                strokeWidth={cut ? 1.5 : dashed ? 0.8 : p.category === 'column' || p.category === 'rafter' || p.category === 'truss' ? 1.1 : 0.8}
                strokeDasharray={p.style === 'overhead' ? '8 4' : p.style === 'hidden' ? '4 3' : undefined}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {p.hole && <polygon points={pts(p.hole)} fill="var(--canvas)" stroke="currentColor" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
            {p.lines.map((l, i) => (
              <polyline key={i} points={pts(l)} fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        )
      })}
    </g>
  )
})

function GraphicSvg({ g, arrow, selected }: { g: Graphic; arrow: number; selected?: boolean }) {
  return (
    <g className={selected ? 'text-primary' : 'text-foreground'}>
      {g.lines.map((l, i) => (
        <polyline key={`l${i}`} points={pts(l)} fill="none" stroke="currentColor" strokeWidth={selected ? 1.4 : 0.8} vectorEffect="non-scaling-stroke" />
      ))}
      {g.circles?.map((c, i) => <circle key={`c${i}`} cx={c.c[0]} cy={c.c[1]} r={c.r} fill="var(--card)" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
      {g.arrows.map((a, i) => (
        <polygon key={`a${i}`} points={pts(arrowHead(a.tip, a.dir, arrow))} fill="currentColor" />
      ))}
      {g.texts.map((t, i) => (
        <text
          key={`t${i}`}
          transform={`translate(${t.at[0]} ${t.at[1]}) rotate(${(-t.angle * 180) / Math.PI}) scale(1 -1)`}
          fontSize={t.size}
          textAnchor={t.anchor}
          dominantBaseline={t.baseline === 'middle' ? 'central' : 'text-after-edge'}
          fill="currentColor"
          className="font-mono"
        >
          {t.text}
        </text>
      ))}
    </g>
  )
}

const DimsLayer = React.memo(function DimsLayer({ dims, paper, units, selection }: { dims: DimGeom[]; paper: ReturnType<typeof paperAt>; units: DesignModel['units']['display']; selection: string[] }) {
  return (
    <g>
      {dims.map((d) => (
        <g key={d.id} className={d.dangling ? 'opacity-60' : undefined}>
          <GraphicSvg g={dimGraphic(d, paper, units)} arrow={paper.arrow} selected={selection.includes(d.id)} />
        </g>
      ))}
    </g>
  )
})

function AnnotationsLayer({ annotations, view, paper, selection }: { annotations: Annotation[]; view: ViewKey; paper: ReturnType<typeof paperAt>; selection: string[] }) {
  return (
    <g>
      {annotations.map((a) => {
        if (a.view !== view || !a.visible) return null
        const g = annotationGraphic(a, paper)
        return g ? <GraphicSvg key={a.id} g={g} arrow={paper.arrow} selected={selection.includes(a.id)} /> : null
      })}
    </g>
  )
}

function GridLines({ grids, paper }: { grids: import('../model/views').ViewGridLine[]; paper: ReturnType<typeof paperAt> }) {
  const r = paper.text * 1.3
  return (
    <g className="text-info">
      {grids.map((g) => (
        <g key={`${g.label}-${g.a[0]}-${g.a[1]}`}>
          <line x1={g.a[0]} y1={g.a[1]} x2={g.b[0]} y2={g.b[1]} stroke="currentColor" strokeOpacity={0.55} strokeWidth={0.8} strokeDasharray="16 4 3 4" vectorEffect="non-scaling-stroke" />
          <circle cx={g.bubble[0]} cy={g.bubble[1]} r={r} fill="var(--card)" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <text transform={`translate(${g.bubble[0]} ${g.bubble[1]}) scale(1 -1)`} fontSize={r * 1.05} textAnchor="middle" dominantBaseline="central" fill="currentColor" fontWeight={700}>
            {g.label}
          </text>
        </g>
      ))}
    </g>
  )
}

function SectionMarker({ a, b, paper }: { a: V2; b: V2; paper: ReturnType<typeof paperAt> }) {
  const s = paper.text * 1.6
  return (
    <g className="text-primary">
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="currentColor" strokeWidth={1.2} strokeDasharray="20 5 4 5" vectorEffect="non-scaling-stroke" />
      {[a, b].map((p, i) => (
        <g key={i}>
          <polygon points={pts([[p[0], p[1] - s * 0.35], [p[0], p[1] + s * 0.35], [p[0] + s * 0.9, p[1]]])} fill="currentColor" />
          <text transform={`translate(${p[0] + s * 0.8} ${p[1]}) scale(1 -1)`} fontSize={s} fontWeight={700} dominantBaseline="central" fill="currentColor">
            A
          </text>
        </g>
      ))}
    </g>
  )
}

function BoundaryRect({ min, max, pk }: { min: V2; max: V2; pk: ProjectionKey }) {
  const corners: V3[] = [[min[0], min[1], 0], [max[0], min[1], 0], [max[0], max[1], 0], [min[0], max[1], 0]]
  return <polygon points={pts(corners.map((c) => proj(pk, c)))} fill="none" className="stroke-success" strokeWidth={1.2} strokeDasharray="24 6 4 6" vectorEffect="non-scaling-stroke" />
}

function SnapMarker({ at, kind }: { at: V2; kind: SnapResult['kind'] }) {
  const [x, y] = at
  const cls = 'fill-none stroke-primary'
  return (
    <g pointerEvents="none">
      {kind === 'endpoint' && <rect x={x - 6} y={y - 6} width={12} height={12} className={cls} strokeWidth={1.6} />}
      {kind === 'midpoint' && <polygon points={`${x},${y - 7} ${x + 7},${y + 5} ${x - 7},${y + 5}`} className={cls} strokeWidth={1.6} />}
      {kind === 'center' && <circle cx={x} cy={y} r={6.5} className={cls} strokeWidth={1.6} />}
      {kind === 'intersection' && <path d={`M ${x - 6} ${y - 6} L ${x + 6} ${y + 6} M ${x + 6} ${y - 6} L ${x - 6} ${y + 6}`} className={cls} strokeWidth={1.8} />}
      {kind === 'grid' && <path d={`M ${x - 5} ${y} L ${x + 5} ${y} M ${x} ${y - 5} L ${x} ${y + 5}`} className="stroke-info" strokeWidth={1.4} />}
      {kind === 'none' && <path d={`M ${x - 9} ${y} L ${x + 9} ${y} M ${x} ${y - 9} L ${x} ${y + 9}`} className="stroke-foreground/60" strokeWidth={1} />}
    </g>
  )
}

function Rulers({ w, h, tx, ty, zoom, step, pk, units }: { w: number; h: number; tx: number; ty: number; zoom: number; step: number; pk: ProjectionKey; units: DesignModel['units']['display'] }) {
  const R = 18
  const [ua, va] = VIEW_AXES[pk]
  const su = ua.startsWith('−') ? -1 : 1
  const sv = va.startsWith('−') ? -1 : 1
  const label = (v: number) => (units === 'm' ? String(Math.round(v / 10) / 100) : units === 'ft-in' ? formatLength(v, 'ft-in') : String(Math.round(v)))
  const ticksU: number[] = []
  for (let u = Math.ceil(-tx / zoom / step) * step; u * zoom + tx < w; u += step) ticksU.push(u)
  const ticksV: number[] = []
  for (let v = Math.floor(ty / zoom / step) * step; -v * zoom + ty < h; v -= step) ticksV.push(v)
  return (
    <g className="text-[10px]" pointerEvents="none">
      <rect x={0} y={0} width={w} height={R} className="fill-card/95 stroke-border" />
      <rect x={0} y={0} width={R} height={h} className="fill-card/95 stroke-border" />
      {ticksU.map((u) => {
        const x = u * zoom + tx
        return (
          <g key={`u${u}`}>
            <line x1={x} y1={R - 6} x2={x} y2={R} className="stroke-muted-foreground" />
            {x > R + 6 && <text x={x + 3} y={10} className="fill-muted-foreground tabular-nums">{label(u * su)}</text>}
          </g>
        )
      })}
      {ticksV.map((v) => {
        const y = -v * zoom + ty
        return (
          <g key={`v${v}`}>
            <line x1={R - 6} y1={y} x2={R} y2={y} className="stroke-muted-foreground" />
            {y > R + 6 && <text transform={`translate(11 ${y - 3}) rotate(-90)`} className="fill-muted-foreground tabular-nums">{label(v * sv)}</text>}
          </g>
        )
      })}
      <rect x={0} y={0} width={R} height={R} className="fill-muted stroke-border" />
      <text x={3} y={12} className="fill-muted-foreground font-semibold">{units === 'ft-in' ? 'ft' : units}</text>
    </g>
  )
}

function AxisIndicator({ pk, h }: { pk: ProjectionKey; h: number }) {
  const [ua, va] = VIEW_AXES[pk]
  const ox = 34
  const oy = h - 26
  return (
    <g pointerEvents="none" className="text-[10px] font-bold">
      <line x1={ox} y1={oy} x2={ox + 34} y2={oy} className="stroke-danger" strokeWidth={1.6} />
      <polygon points={`${ox + 38},${oy} ${ox + 31},${oy - 3.5} ${ox + 31},${oy + 3.5}`} className="fill-danger" />
      <text x={ox + 41} y={oy + 3.5} className="fill-danger">{ua}</text>
      <line x1={ox} y1={oy} x2={ox} y2={oy - 34} className="stroke-success" strokeWidth={1.6} />
      <polygon points={`${ox},${oy - 38} ${ox - 3.5},${oy - 31} ${ox + 3.5},${oy - 31}`} className="fill-success" />
      <text x={ox - 5} y={oy - 42} className="fill-success">{va}</text>
    </g>
  )
}

function NoteInput({ at, kind, onSubmit, onCancel }: { at: V2; kind: string; onSubmit: (t: string) => void; onCancel: () => void }) {
  const [v, setV] = React.useState('')
  const done = React.useRef(false)
  const ref = React.useRef<HTMLInputElement>(null)
  // The box opens on pointerdown. Focusing it straight away loses focus again to the click's
  // own mousedown, and the blur would close it empty, so focus once that event has finished.
  React.useEffect(() => {
    const id = requestAnimationFrame(() => ref.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [])
  const finish = (text: string | null) => {
    if (done.current) return
    done.current = true
    if (text === null) onCancel()
    else onSubmit(text)
  }
  return (
    <div className="absolute z-10 flex items-center gap-1.5 rounded-md border border-primary bg-popover p-1.5 shadow-overlay" style={{ left: Math.max(8, at[0]), top: Math.max(8, at[1] - 44) }}>
      <input
        ref={ref}
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') finish(v)
          if (e.key === 'Escape') finish(null)
        }}
        onBlur={() => finish(v)}
        placeholder={kind === 'callout' ? 'Callout note' : kind === 'leader' ? 'Leader text' : 'Text'}
        aria-label={kind === 'callout' ? 'Callout note' : kind === 'leader' ? 'Leader text' : 'Annotation text'}
        className="h-8 w-56 rounded border border-input bg-background px-2 text-[13px] outline-none focus:border-primary"
      />
    </div>
  )
}
