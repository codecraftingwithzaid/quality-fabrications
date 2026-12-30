import { create } from 'zustand'
import { uid } from '@/lib/utils'
import { DUPLICATE_OFFSET, translateElement } from '../model/components'
import type { SnapKind, SnapSettings } from '../model/snap'
import type { Annotation, DesignModel, Element, Profile, V2, V3, ViewKey } from '../model/types'

export type Tool = 'select' | 'move' | 'rotate' | 'scale' | 'line' | 'rect' | 'polygon' | 'circle' | 'arc' | 'dimension' | 'measure' | 'annotate'
export type DimMode = 'linear' | 'aligned' | 'angular' | 'radius' | 'diameter'
export type NoteMode = 'text' | 'leader' | 'callout'
export type ViewMode = ViewKey | '3d'
export interface Camera2D {
  cx: number
  cy: number
  /** Screen pixels per millimetre. */
  zoom: number
}
export interface Display3D {
  mode: 'solid' | 'wireframe' | 'xray'
  edges: boolean
  shadows: boolean
  projection: 'perspective' | 'orthographic'
  clip: { axis: 'x' | 'y' | 'z' | null; pos: number }
  explode: number
  grid: boolean
}
export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error'

export const DRAW_TOOLS: Tool[] = ['line', 'rect', 'polygon', 'circle', 'arc']

interface EditorState {
  projectId: string | null
  model: DesignModel | null
  readOnly: string | null
  rev: number
  savedRev: number
  past: DesignModel[]
  future: DesignModel[]
  gestureBase: DesignModel | null
  selection: string[]
  tool: Tool
  dimMode: DimMode
  noteMode: NoteMode
  view: ViewMode
  split: boolean
  cameras: Partial<Record<ViewKey, Camera2D>>
  snap: SnapSettings & { ortho: boolean }
  display: Display3D
  activeProfile: Profile
  activeLayer: string
  cursor: { uv: V2; world: V3; snap: SnapKind } | null
  saveState: SaveState
  savedAt?: string
  saveError?: string
  clipboard: Element[]
  /** Increments to ask viewports to fit the model. */
  fitSignal: number
  /** Camera preset requested for the 3D view. */
  camera3d: { preset: string; n: number }

  load: (projectId: string, model: DesignModel, opts?: { readOnly?: string | null; savedAt?: string }) => void
  unload: () => void
  setReadOnly: (reason: string | null) => void
  commit: (fn: (m: DesignModel) => DesignModel) => void
  beginGesture: () => void
  preview: (fn: (base: DesignModel) => DesignModel) => void
  endGesture: () => void
  cancelGesture: () => void
  replaceModel: (m: DesignModel) => void
  undo: () => void
  redo: () => void
  select: (ids: string[], mode?: 'replace' | 'add' | 'toggle') => void
  setTool: (t: Tool) => void
  setDimMode: (m: DimMode) => void
  setNoteMode: (m: NoteMode) => void
  setView: (v: ViewMode) => void
  setSplit: (s: boolean) => void
  setCamera: (view: ViewKey, cam: Camera2D) => void
  setSnap: (patch: Partial<EditorState['snap']>) => void
  setDisplay: (patch: Partial<Display3D>) => void
  setActiveProfile: (p: Profile) => void
  setActiveLayer: (id: string) => void
  setCursor: (c: EditorState['cursor']) => void
  setSaveState: (s: SaveState, extra?: { savedAt?: string; error?: string; rev?: number }) => void
  requestFit: () => void
  requestCamera: (preset: string) => void
  copy: () => number
  paste: () => number
  duplicate: () => number
  deleteSelection: () => { removed: number; hidden: number }
  group: () => boolean
  ungroup: () => boolean
}

const touch = (m: DesignModel): DesignModel => ({ ...m, meta: { ...m.meta, updatedAt: new Date().toISOString() } })
const HISTORY = 100

/** Expands element selections to whole groups. */
function expandGroups(model: DesignModel, ids: string[]) {
  const groups = new Set(model.elements.filter((e) => ids.includes(e.id) && e.groupId).map((e) => e.groupId!))
  if (!groups.size) return ids
  return [...new Set([...ids, ...model.elements.filter((e) => e.groupId && groups.has(e.groupId)).map((e) => e.id)])]
}

export const useEditor = create<EditorState>()((set, get) => ({
  projectId: null,
  model: null,
  readOnly: null,
  rev: 0,
  savedRev: 0,
  past: [],
  future: [],
  gestureBase: null,
  selection: [],
  tool: 'select',
  dimMode: 'linear',
  noteMode: 'text',
  view: 'floor',
  split: false,
  cameras: {},
  snap: { grid: true, gridSize: 100, endpoints: true, midpoints: true, centers: true, intersections: true, ortho: false },
  display: { mode: 'solid', edges: true, shadows: true, projection: 'perspective', clip: { axis: null, pos: 0.5 }, explode: 0, grid: true },
  activeProfile: { shape: 'RHS', d: 100, b: 100, t: 5 },
  activeLayer: 'ly-custom',
  cursor: null,
  saveState: 'idle',
  clipboard: [],
  fitSignal: 0,
  camera3d: { preset: 'iso', n: 0 },

  load: (projectId, model, opts) =>
    set({ projectId, model, readOnly: opts?.readOnly ?? null, rev: 0, savedRev: 0, past: [], future: [], gestureBase: null, selection: [], tool: 'select', cameras: {}, saveState: 'saved', savedAt: opts?.savedAt, saveError: undefined, fitSignal: get().fitSignal + 1 }),
  unload: () => set({ projectId: null, model: null, past: [], future: [], selection: [], gestureBase: null, cursor: null }),
  setReadOnly: (readOnly) => set({ readOnly }),

  commit: (fn) => {
    const { model, readOnly } = get()
    if (!model || readOnly) return
    const next = fn(model)
    if (next === model) return
    set((s) => ({ model: touch(next), past: [...s.past.slice(-HISTORY + 1), model], future: [], rev: s.rev + 1 }))
  },
  beginGesture: () => {
    const { model, readOnly } = get()
    if (model && !readOnly) set({ gestureBase: model })
  },
  preview: (fn) => {
    const base = get().gestureBase
    if (base) set({ model: fn(base) })
  },
  endGesture: () => {
    const { gestureBase, model } = get()
    if (!gestureBase) return
    if (model && model !== gestureBase) set((s) => ({ model: touch(model), past: [...s.past.slice(-HISTORY + 1), gestureBase], future: [], rev: s.rev + 1, gestureBase: null }))
    else set({ gestureBase: null })
  },
  cancelGesture: () => {
    const { gestureBase } = get()
    if (gestureBase) set({ model: gestureBase, gestureBase: null })
  },
  replaceModel: (m) => {
    const { model, readOnly } = get()
    if (!model || readOnly) return
    set((s) => ({ model: touch(m), past: [...s.past.slice(-HISTORY + 1), model], future: [], rev: s.rev + 1, selection: [] }))
  },
  undo: () => {
    const { past, model, readOnly } = get()
    if (!past.length || !model || readOnly) return
    const prev = past[past.length - 1]!
    set((s) => ({ model: prev, past: s.past.slice(0, -1), future: [model, ...s.future], rev: s.rev + 1, selection: s.selection.filter((id) => idExists(prev, id)) }))
  },
  redo: () => {
    const { future, model, readOnly } = get()
    if (!future.length || !model || readOnly) return
    const next = future[0]!
    set((s) => ({ model: next, past: [...s.past, model], future: s.future.slice(1), rev: s.rev + 1, selection: s.selection.filter((id) => idExists(next, id)) }))
  },

  select: (ids, mode = 'replace') => {
    const model = get().model
    if (!model) return
    const expanded = expandGroups(model, ids)
    const cur = get().selection
    if (mode === 'replace') set({ selection: expanded })
    else if (mode === 'add') set({ selection: [...new Set([...cur, ...expanded])] })
    else {
      const allIn = expanded.every((id) => cur.includes(id))
      set({ selection: allIn ? cur.filter((id) => !expanded.includes(id)) : [...new Set([...cur, ...expanded])] })
    }
  },
  setTool: (tool) => set({ tool }),
  setDimMode: (dimMode) => set({ dimMode, tool: 'dimension' }),
  setNoteMode: (noteMode) => set({ noteMode, tool: 'annotate' }),
  setView: (view) => set({ view }),
  setSplit: (split) => set({ split }),
  setCamera: (view, cam) => set((s) => ({ cameras: { ...s.cameras, [view]: cam } })),
  setSnap: (patch) => set((s) => ({ snap: { ...s.snap, ...patch } })),
  setDisplay: (patch) => set((s) => ({ display: { ...s.display, ...patch } })),
  setActiveProfile: (activeProfile) => set({ activeProfile }),
  setActiveLayer: (activeLayer) => set({ activeLayer }),
  setCursor: (cursor) => set({ cursor }),
  setSaveState: (saveState, extra) => set((s) => ({ saveState, savedAt: extra?.savedAt ?? s.savedAt, saveError: extra?.error, savedRev: extra?.rev ?? s.savedRev })),
  requestFit: () => set((s) => ({ fitSignal: s.fitSignal + 1 })),
  requestCamera: (preset) => set((s) => ({ camera3d: { preset, n: s.camera3d.n + 1 } })),

  copy: () => {
    const { model, selection } = get()
    if (!model) return 0
    const els = model.elements.filter((e) => selection.includes(e.id))
    set({ clipboard: structuredClone(els) })
    return els.length
  },
  paste: () => {
    const { clipboard } = get()
    if (!clipboard.length) return 0
    const groupMap = new Map<string, string>()
    const copies = clipboard.map((e) => {
      const groupId = e.groupId ? (groupMap.get(e.groupId) ?? (groupMap.set(e.groupId, uid('grp')), groupMap.get(e.groupId)!)) : undefined
      return { ...translateElement(structuredClone(e), DUPLICATE_OFFSET), id: uid('el'), groupId, name: e.name }
    })
    get().commit((m) => ({ ...m, elements: [...m.elements, ...copies], groups: [...m.groups, ...[...groupMap.values()].map((id) => ({ id, name: 'Group' }))] }))
    set({ selection: copies.map((c) => c.id), clipboard: copies.map((c) => structuredClone(c)) })
    return copies.length
  },
  duplicate: () => {
    const n = get().copy()
    return n ? get().paste() : 0
  },
  deleteSelection: () => {
    const { model, selection } = get()
    if (!model || !selection.length) return { removed: 0, hidden: 0 }
    const elementIds = new Set(model.elements.filter((e) => selection.includes(e.id) && !e.locked).map((e) => e.id))
    const annIds = new Set(model.annotations.filter((a) => selection.includes(a.id) && !a.locked).map((a) => a.id))
    const generated = selection.filter((id) => !elementIds.has(id) && !annIds.has(id) && !model.elements.some((e) => e.id === id) && !model.annotations.some((a) => a.id === id))
    get().commit((m) => ({
      ...m,
      elements: m.elements.filter((e) => !elementIds.has(e.id)),
      annotations: m.annotations.filter((a) => !annIds.has(a.id)) as Annotation[],
      overrides: generated.length ? { ...m.overrides, ...Object.fromEntries(generated.map((id) => [id, { ...m.overrides[id], hidden: true }])) } : m.overrides,
    }))
    set({ selection: [] })
    return { removed: elementIds.size + annIds.size, hidden: generated.length }
  },
  group: () => {
    const { model, selection } = get()
    if (!model) return false
    const ids = model.elements.filter((e) => selection.includes(e.id)).map((e) => e.id)
    if (ids.length < 2) return false
    const id = uid('grp')
    get().commit((m) => ({ ...m, groups: [...m.groups, { id, name: `Group ${m.groups.length + 1}` }], elements: m.elements.map((e) => (ids.includes(e.id) ? { ...e, groupId: id } : e)) }))
    return true
  },
  ungroup: () => {
    const { model, selection } = get()
    if (!model) return false
    const groups = new Set(model.elements.filter((e) => selection.includes(e.id) && e.groupId).map((e) => e.groupId!))
    if (!groups.size) return false
    get().commit((m) => ({ ...m, groups: m.groups.filter((g) => !groups.has(g.id)), elements: m.elements.map((e) => (e.groupId && groups.has(e.groupId) ? { ...e, groupId: undefined } : e)) }))
    return true
  },
}))

/** Elements and annotations must still exist; generated part ids (they contain ":") are kept. */
function idExists(m: DesignModel, id: string) {
  return m.elements.some((e) => e.id === id) || m.annotations.some((a) => a.id === id) || id.includes(':')
}

export const isDirty = () => {
  const s = useEditor.getState()
  return s.rev !== s.savedRev
}
