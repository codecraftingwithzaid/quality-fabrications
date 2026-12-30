import * as React from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { ArchiveRestore, Box, Columns2, GitBranchPlus, LoaderCircle, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/dialog'
import { Tooltip } from '@/components/ui/menu'
import { EmptyState } from '@/components/ui/surface'
import { useCurrentUser } from '@/admin/lib/session'
import { relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { roleLabel } from '../access'
import { StudioGate } from '../components/ui'
import { useStudioAccess } from '../hooks'
import { findTemplate } from '../library'
import { defaultStructure } from '../model/defaults'
import { parseModel } from '../model/serialize'
import { formatLength } from '../model/units'
import { VIEW_KEYS, type DesignModel, type ViewKey } from '../model/types'
import { VIEW_LABELS, VIEW_SHORT } from '../model/views'
import { materialIdsOf, modelFromTemplate } from '../project-factory'
import { DRAW_TOOLS, useEditor, type Tool } from '../store/editor-store'
import { clearRecovery, modelDb, readRecovery, versionKey, workKey, writeRecovery } from '../store/model-db'
import { summarize } from '../model/summary'
import { useStudio } from '../store/studio-store'
import { LeftPanel, ToolRail } from './left-panel'
import { PropertiesPanel } from './properties'
import { EditorToolbar } from './toolbar'
import { useSelectionInfo } from './state'
import { Viewport2D } from './viewport-2d'

const Viewport3D = React.lazy(() => import('./viewport-3d'))

export default function EditorPage() {
  useAdminTitle('Design editor')
  return (
    <StudioGate>
      <EditorLoader />
    </StudioGate>
  )
}

function EditorLoader() {
  const { id = '' } = useParams()
  const project = useStudio((s) => s.projects.find((p) => p.id === id))
  const access = useStudioAccess()
  const user = useCurrentUser()
  const [phase, setPhase] = React.useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = React.useState('')
  const [recovery, setRecovery] = React.useState<{ at: string; model: DesignModel } | null>(null)
  const exists = !!project

  React.useEffect(() => {
    let cancelled = false
    const run = async () => {
      const st = useStudio.getState()
      const p = st.projects.find((x) => x.id === id)
      if (!p) {
        setError('This drawing project does not exist or has been deleted.')
        setPhase('error')
        return
      }
      try {
        const stored = await modelDb.get(workKey(id))
        let model: DesignModel
        if (stored) {
          const r = parseModel(stored.model)
          if (!r.ok) throw new Error(`The saved model could not be read. ${r.error}`)
          model = r.model
        } else {
          const t = findTemplate(p.templateId)
          model = t ? modelFromTemplate(t, st.settings) : modelFromTemplate(undefined, st.settings, { structure: defaultStructure() })
          if (access.can('model.edit')) await modelDb.put(workKey(id), { model, savedAt: new Date().toISOString(), savedBy: user.id })
        }
        const rec = readRecovery(id)
        if (rec && (!stored || rec.at > stored.savedAt)) {
          const r = parseModel(rec.model)
          if (r.ok) setRecovery({ at: rec.at, model: r.model })
        }
        if (cancelled) return
        useEditor.getState().load(id, model, { savedAt: stored?.savedAt })
        setPhase('ready')
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'The model could not be loaded.')
        setPhase('error')
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [id, exists]) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => () => useEditor.getState().unload(), [id])

  if (phase === 'error')
    return (
      <div className="grid h-full place-items-center p-6">
        <EmptyState icon={<TriangleAlert />} title="The design could not be opened" description={error} action={<Button asChild variant="outline"><Link to="/admin/studio/projects">Back to drawing projects</Link></Button>} />
      </div>
    )
  if (phase === 'loading' || !project)
    return (
      <div className="grid h-full place-items-center" role="status" aria-live="polite">
        <div className="grid justify-items-center gap-3 text-[13px] text-muted-foreground">
          <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
          Loading the design model…
        </div>
      </div>
    )
  return <EditorShell projectId={id} recovery={recovery} onRecoveryDone={() => setRecovery(null)} />
}

/* ----------------------------------------------------------------- Shell */
function EditorShell({ projectId, recovery, onRecoveryDone }: { projectId: string; recovery: { at: string; model: DesignModel } | null; onRecoveryDone: () => void }) {
  const project = useStudio((s) => s.projects.find((p) => p.id === projectId))!
  const revisions = useStudio((s) => s.revisions)
  const access = useStudioAccess()
  const user = useCurrentUser()
  const view = useEditor((s) => s.view)
  const split = useEditor((s) => s.split)
  const readOnly = useEditor((s) => s.readOnly)
  const [leftOpen, setLeftOpen] = React.useState(false)
  const [rightOpen, setRightOpen] = React.useState(false)
  const last2d = React.useRef<ViewKey>('floor')
  if (view !== '3d') last2d.current = view

  const latest = [...revisions].filter((r) => r.projectId === projectId).sort((a, b) => b.index - a.index)[0]
  const reason = !access.can('model.edit')
    ? `View only — your Studio role (${roleLabel(access.role)}) cannot edit designs.`
    : project.status === 'archived'
      ? 'Archived projects are read-only. Restore the project to edit it.'
      : project.status === 'awaiting_review'
        ? `Revision ${latest?.label ?? ''} is with the reviewer. Editing is locked until it is decided or withdrawn.`
        : project.status === 'approved' || project.status === 'delivered'
          ? `Revision ${latest?.label ?? ''} is approved${project.status === 'delivered' ? ' and delivered' : ''}. Start a new revision to change the design; the approved revision is preserved.`
          : null
  React.useEffect(() => useEditor.getState().setReadOnly(reason), [reason])
  useAutosave(projectId, user.id)
  useShortcuts(projectId, user.id)

  const studio = useStudio.getState()
  const act = (fn: () => void, ok: string) => {
    try {
      fn()
      toast.success(ok)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <EditorToolbar project={project} onSave={(label) => saveVersion(projectId, user.id, label)} onToggleLeft={() => setLeftOpen(true)} onToggleRight={() => setRightOpen(true)} />
      {(readOnly || recovery) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-warning-soft/60 px-4 py-2 text-[13px]" role="status">
          {recovery ? (
            <>
              <span className="flex items-center gap-2 font-medium text-warning">
                <RotateCcw className="size-4" aria-hidden /> Unsaved changes from {relativeTime(recovery.at)} were found in this browser.
              </span>
              <span className="flex gap-2">
                <Button size="xs" onClick={() => { useEditor.getState().replaceModel(recovery.model); clearRecovery(projectId); onRecoveryDone(); toast.success('Recovered changes restored') }} disabled={!!readOnly}>
                  Restore them
                </Button>
                <Button size="xs" variant="outline" onClick={() => { clearRecovery(projectId); onRecoveryDone() }}>
                  Discard
                </Button>
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-2 font-medium text-warning">
                <TriangleAlert className="size-4 shrink-0" aria-hidden /> {readOnly}
              </span>
              <span className="flex gap-2">
                {project.status === 'awaiting_review' && access.can('review.submit') && (
                  <Button size="xs" variant="outline" onClick={() => act(() => studio.withdrawRevision(projectId, user.id), 'Revision withdrawn — you can edit again')}>
                    <Undo2 /> Withdraw from review
                  </Button>
                )}
                {(project.status === 'approved' || project.status === 'delivered') && access.can('model.edit') && (
                  <Button size="xs" onClick={() => act(() => studio.reopenProject(projectId, user.id), 'New working revision started')}>
                    <GitBranchPlus /> Start new revision
                  </Button>
                )}
                {project.status === 'archived' && access.can('project.archive') && (
                  <Button size="xs" variant="outline" onClick={() => act(() => studio.restoreProject(projectId, user.id), 'Project restored')}>
                    <ArchiveRestore /> Restore project
                  </Button>
                )}
              </span>
            </>
          )}
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <ToolRail />
        <aside className="hidden w-[18.5rem] shrink-0 flex-col border-r border-border bg-card lg:flex" aria-label="Design panels">
          <LeftPanel />
        </aside>
        <main className="flex min-w-0 flex-1 flex-col">
          <ViewTabs />
          <div className={cn('relative min-h-0 flex-1', split && 'grid grid-cols-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1')}>
            {(split || view !== '3d') && <Viewport2D key={last2d.current} view={last2d.current} className={split ? 'border-b border-border md:border-r md:border-b-0' : undefined} />}
            {(split || view === '3d') && (
              <React.Suspense fallback={<ThreeLoading />}>
                <ThreeBoundary>
                  <Viewport3D />
                </ThreeBoundary>
              </React.Suspense>
            )}
          </div>
          <StatusBar />
        </main>
        <aside className="hidden w-[20rem] shrink-0 flex-col border-l border-border bg-card xl:flex" aria-label="Properties">
          <PropertiesPanel />
        </aside>
      </div>
      <Sheet open={leftOpen} onOpenChange={setLeftOpen}>
        <SheetContent side="left" className="w-[min(92vw,20rem)] p-0" aria-describedby={undefined}>
          <span className="sr-only" role="heading" aria-level={2}>
            Design panels
          </span>
          <LeftPanel />
        </SheetContent>
      </Sheet>
      <Sheet open={rightOpen} onOpenChange={setRightOpen}>
        <SheetContent side="right" className="w-[min(92vw,22rem)] p-0" aria-describedby={undefined}>
          <span className="sr-only" role="heading" aria-level={2}>
            Properties
          </span>
          <PropertiesPanel />
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ThreeLoading() {
  return (
    <div className="grid h-full place-items-center bg-muted/30" role="status" aria-live="polite">
      <div className="grid justify-items-center gap-2 text-[13px] text-muted-foreground">
        <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
        Loading the 3D engine…
      </div>
    </div>
  )
}

class ThreeBoundary extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
  render() {
    if (this.state.error)
      return (
        <div className="grid h-full place-items-center p-6">
          <EmptyState icon={<Box />} title="3D view is unavailable" description={`The 3D engine could not start (${this.state.error}). WebGL may be disabled in this browser. The 2D views and documents still work.`} action={<Button variant="outline" onClick={() => { this.setState({ error: null }); useEditor.getState().setView('floor') }}>Open the floor plan</Button>} />
        </div>
      )
    return this.props.children
  }
}

function ViewTabs() {
  const view = useEditor((s) => s.view)
  const split = useEditor((s) => s.split)
  const setView = useEditor((s) => s.setView)
  const setSplit = useEditor((s) => s.setSplit)
  return (
    <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border bg-card px-2">
      <div role="tablist" aria-label="Views" className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
        {[...VIEW_KEYS, '3d' as const].map((v, i) => (
          <Tooltip key={v} content={`${v === '3d' ? '3D view' : VIEW_LABELS[v]} (${i === 8 ? '0' : i + 1})`}>
            <button type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={cn('h-7 shrink-0 rounded px-2.5 text-[12.5px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40', view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-hover hover:text-foreground')}>
              {v === '3d' ? '3D' : VIEW_SHORT[v]}
            </button>
          </Tooltip>
        ))}
      </div>
      <Tooltip content={split ? 'Single view' : 'Split: 2D and 3D side by side'}>
        <Button variant={split ? 'secondary' : 'ghost'} size="icon-sm" onClick={() => setSplit(!split)} aria-pressed={split} aria-label="Split 2D and 3D">
          <Columns2 />
        </Button>
      </Tooltip>
    </div>
  )
}

function StatusBar() {
  const view = useEditor((s) => s.view)
  const tool = useEditor((s) => s.tool)
  const cursor = useEditor((s) => s.cursor)
  const snap = useEditor((s) => s.snap)
  const setSnap = useEditor((s) => s.setSnap)
  const units = useEditor((s) => s.model?.units.display ?? 'mm')
  const scale = useEditor((s) => s.model?.setup.scale ?? 100)
  const cam = useEditor((s) => (s.view === '3d' ? undefined : s.cameras[s.view]))
  const { elements, parts, annotations } = useSelectionInfo()
  const saveState = useEditor((s) => s.saveState)
  const zoomPct = cam ? Math.round((cam.zoom / (3.7795 / scale)) * 100) : null
  const f = (v: number) => formatLength(v, units, { suffix: false, decimals: units === 'm' ? 3 : 0 })
  const toggle = (k: keyof typeof snap, label: string) => (
    <button type="button" onClick={() => setSnap({ [k]: !snap[k] })} aria-pressed={!!snap[k]} className={cn('rounded px-1.5 py-0.5 font-semibold transition-colors', snap[k] ? 'bg-primary-soft text-primary-soft-foreground' : 'text-subtle-foreground hover:text-foreground')}>
      {label}
    </button>
  )
  return (
    <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-t border-border bg-card px-3 text-[11.5px] whitespace-nowrap text-muted-foreground no-scrollbar">
      <span className="font-semibold text-foreground">{view === '3d' ? '3D view' : VIEW_LABELS[view]}</span>
      <span aria-label="Active tool">Tool: {TOOL_NAMES[tool]}</span>
      <span className="tabular-nums" aria-label="Cursor coordinates">{cursor ? `X ${f(cursor.world[0])}  Y ${f(cursor.world[1])}  Z ${f(cursor.world[2])}` : 'X —  Y —  Z —'}</span>
      {cursor && cursor.snap !== 'none' && <span className="text-primary">{cursor.snap}</span>}
      <span>Units: {units === 'ft-in' ? 'ft-in' : units}</span>
      <span className="flex items-center gap-1">
        Grid
        <select value={snap.gridSize} onChange={(e) => setSnap({ gridSize: Number(e.target.value) })} aria-label="Grid size" className="rounded border border-border bg-background px-1 py-0.5 text-[11.5px] tabular-nums">
          {[10, 25, 50, 100, 250, 500, 1000].map((g) => (
            <option key={g} value={g}>
              {formatLength(g, units)}
            </option>
          ))}
        </select>
      </span>
      <span className="flex items-center gap-0.5" aria-label="Snap settings">
        {toggle('grid', 'Grid snap')}
        {toggle('endpoints', 'End')}
        {toggle('midpoints', 'Mid')}
        {toggle('intersections', 'Int')}
        {toggle('centers', 'Cen')}
        {toggle('ortho', 'Ortho')}
      </span>
      {zoomPct !== null && <span className="tabular-nums" title={`Relative to 1:${scale} on screen`}>Zoom {zoomPct}%</span>}
      <span className="ml-auto">{elements.length + parts.length + annotations.length ? `${elements.length + parts.length + annotations.length} selected${parts.length ? ` (${parts.length} generated)` : ''}` : 'Nothing selected'}</span>
      <span className={cn(saveState === 'error' && 'font-semibold text-danger')}>{saveState === 'saving' ? 'Saving…' : saveState === 'pending' ? 'Unsaved changes' : saveState === 'error' ? 'Autosave failed' : 'All changes saved'}</span>
    </div>
  )
}

export const TOOL_NAMES: Record<Tool, string> = { select: 'Select', move: 'Move', rotate: 'Rotate', scale: 'Scale', line: 'Line', rect: 'Rectangle', polygon: 'Polygon', circle: 'Circle', arc: 'Arc', dimension: 'Dimension', measure: 'Measure', annotate: 'Annotation' }

/* --------------------------------------------------------- Persistence */
async function persistWorking(projectId: string, userId: string) {
  const s = useEditor.getState()
  if (!s.model || s.projectId !== projectId) return false
  const { model, rev } = s
  const savedAt = new Date().toISOString()
  s.setSaveState('saving')
  try {
    await modelDb.put(workKey(projectId), { model, savedAt, savedBy: userId })
    useEditor.getState().setSaveState('saved', { savedAt, rev })
    clearRecovery(projectId)
    try {
      useStudio.getState().recordSave(projectId, summarize(model), materialIdsOf(model), userId)
    } catch {
      /* metadata only */
    }
    return true
  } catch (e) {
    useEditor.getState().setSaveState('error', { error: e instanceof Error ? e.message : 'Storage error' })
    writeRecovery(projectId, model)
    return false
  }
}

export async function saveVersion(projectId: string, userId: string, label?: string) {
  const s = useEditor.getState()
  if (!s.model) return
  if (s.readOnly) {
    toast.info(s.readOnly)
    return
  }
  const ok = await persistWorking(projectId, userId)
  if (!ok) {
    toast.error('Could not save to browser storage', { description: 'A recovery copy was kept. Export the design as a file to be safe.' })
    return
  }
  const studio = useStudio.getState()
  const n = studio.nextVersionNumber(projectId)
  const key = versionKey(projectId, n)
  const savedAt = new Date().toISOString()
  try {
    await modelDb.put(key, { model: useEditor.getState().model!, savedAt, savedBy: userId })
    studio.addVersion({ projectId, n, key, savedAt, savedBy: userId, label: label ?? '', kind: 'manual' })
    toast.success(`Saved as version ${n}`)
  } catch {
    toast.error('The version could not be stored, but the working copy was saved.')
  }
}

function useAutosave(projectId: string, userId: string) {
  React.useEffect(() => {
    let timer: number | undefined
    const unsub = useEditor.subscribe((s, prev) => {
      if (s.rev === prev.rev || s.projectId !== projectId || s.readOnly || s.gestureBase) return
      if (s.saveState !== 'pending') useEditor.getState().setSaveState('pending')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void persistWorking(projectId, userId), 1200)
    })
    const flush = () => {
      const s = useEditor.getState()
      if (s.model && s.rev !== s.savedRev && !s.readOnly && s.projectId === projectId) writeRecovery(projectId, s.model)
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', flush)
    return () => {
      unsub()
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', flush)
      const s = useEditor.getState()
      if (s.model && s.rev !== s.savedRev && !s.readOnly && s.projectId === projectId) {
        const model = s.model
        writeRecovery(projectId, model)
        void modelDb.put(workKey(projectId), { model, savedAt: new Date().toISOString(), savedBy: userId }).then(() => {
          clearRecovery(projectId)
          try {
            useStudio.getState().recordSave(projectId, summarize(model), materialIdsOf(model), userId)
          } catch {
            /* ignore */
          }
        })
      }
    }
  }, [projectId, userId])
}

const TOOL_KEYS: Record<string, Tool> = { v: 'select', m: 'move', r: 'rotate', s: 'scale', l: 'line', b: 'rect', p: 'polygon', c: 'circle', a: 'arc', d: 'dimension', q: 'measure', t: 'annotate' }

function useShortcuts(projectId: string, userId: string) {
  React.useEffect(() => {
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || !!t.closest('[role="dialog"],[role="menu"],[role="listbox"]'))
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isField(e.target)) return
      const ed = useEditor.getState()
      const k = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      if (mod && k === 's') {
        e.preventDefault()
        void saveVersion(projectId, userId)
        return
      }
      if (mod && k === 'z') {
        e.preventDefault()
        if (e.shiftKey) ed.redo()
        else ed.undo()
        return
      }
      if (mod && k === 'y') {
        e.preventDefault()
        ed.redo()
        return
      }
      if (mod && k === 'c') {
        const n = ed.copy()
        if (n) toast.success(`${n} element${n === 1 ? '' : 's'} copied`)
        return
      }
      if (mod && (k === 'v' || k === 'd')) {
        e.preventDefault()
        if (ed.readOnly) return void toast.info(ed.readOnly)
        const n = k === 'v' ? ed.paste() : ed.duplicate()
        if (!n) toast.info(k === 'v' ? 'Nothing to paste' : 'Select free elements to duplicate')
        return
      }
      if (mod && k === 'a') {
        e.preventDefault()
        ed.select(ed.model?.elements.map((x) => x.id) ?? [])
        return
      }
      if (mod && k === 'g') {
        e.preventDefault()
        if (ed.readOnly) return
        const ok = e.shiftKey ? ed.ungroup() : ed.group()
        toast[ok ? 'success' : 'info'](ok ? (e.shiftKey ? 'Ungrouped' : 'Grouped') : e.shiftKey ? 'Select a grouped element' : 'Select two or more free elements to group')
        return
      }
      if (mod) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!ed.selection.length) return
        e.preventDefault()
        if (ed.readOnly) return void toast.info(ed.readOnly)
        const r = ed.deleteSelection()
        if (r.hidden) toast.info(`${r.hidden} generated member${r.hidden === 1 ? '' : 's'} hidden`, { description: 'Generated members cannot be deleted; they follow the parameters. Unhide them from the Objects panel.' })
        return
      }
      if (e.key === 'Escape') {
        ed.select([])
        ed.setTool('select')
        return
      }
      if (/^[0-9]$/.test(e.key)) {
        const views = [...VIEW_KEYS]
        ed.setView(e.key === '0' || e.key === '9' ? '3d' : views[Number(e.key) - 1]!)
        return
      }
      if (k === 'f') return ed.requestFit()
      if (k === 'g') return ed.setSnap({ grid: !ed.snap.grid })
      if (k === 'o') return ed.setSnap({ ortho: !ed.snap.ortho })
      if (TOOL_KEYS[k]) {
        const tool = TOOL_KEYS[k]!
        if (ed.view === '3d' && (DRAW_TOOLS.includes(tool) || tool === 'dimension' || tool === 'annotate')) return void toast.info('Drawing, dimension and annotation tools work in the 2D views')
        ed.setTool(tool)
        return
      }
      if (e.key.startsWith('Arrow') && ed.selection.length && ed.view !== '3d' && !ed.readOnly) {
        e.preventDefault()
        nudge(e.key, e.shiftKey ? ed.snap.gridSize * 10 : ed.snap.gridSize)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [projectId, userId])
}

async function nudge(key: string, step: number) {
  const { BASIS, projectionOf } = await import('../model/views')
  const { translateElement } = await import('../model/components')
  const ed = useEditor.getState()
  if (!ed.model || ed.view === '3d') return
  const b = BASIS[projectionOf(ed.view, ed.model)]
  const [du, dv] = key === 'ArrowLeft' ? [-step, 0] : key === 'ArrowRight' ? [step, 0] : key === 'ArrowUp' ? [0, step] : [0, -step]
  const d: [number, number, number] = [b.r[0] * du + b.up[0] * dv, b.r[1] * du + b.up[1] * dv, b.r[2] * du + b.up[2] * dv]
  const ids = new Set(ed.selection)
  ed.commit((m) => ({ ...m, elements: m.elements.map((el) => (ids.has(el.id) && !el.locked ? translateElement(el, d) : el)) }))
}
