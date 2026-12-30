import * as React from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ChevronLeft, Download, Eye, FileCog, History, Import, Maximize, Minimize, MoreHorizontal, PanelLeft, PanelRight, Redo2, Save, SaveAll, ShieldCheck, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Tooltip } from '@/components/ui/menu'
import { formatDate, todayKey } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { ConceptualBadge, ProjectStatusBadge } from '../components/ui'
import { useEffectiveStatuses, useStudioAccess } from '../hooks'
import { VIEW_LABELS } from '../model/views'
import { DrawingSetDialog } from '../sheets/drawing-set'
import { useEditor } from '../store/editor-store'
import { useStudio } from '../store/studio-store'
import type { DrawingProject } from '../types'
import { HistorySheet, ImportDialog, SaveAsDialog, ValidationSheet } from './dialogs'
import { export3d, exportDxf, exportNative, exportScheduleCsv, exportViewPng, exportViewSvg, fileBase, singleViewDrawing } from './exports'
import { generateCached, useValidation } from './state'

export function EditorToolbar({ project, onSave, onToggleLeft, onToggleRight }: { project: DrawingProject; onSave: (label?: string) => Promise<void> | void; onToggleLeft: () => void; onToggleRight: () => void }) {
  const access = useStudioAccess()
  const statuses = useEffectiveStatuses()
  const revisions = useStudio((s) => s.revisions)
  const settings = useStudio((s) => s.settings)
  const canUndo = useEditor((s) => s.past.length > 0 && !s.readOnly)
  const canRedo = useEditor((s) => s.future.length > 0 && !s.readOnly)
  const readOnly = useEditor((s) => s.readOnly)
  const saveState = useEditor((s) => s.saveState)
  const model = useEditor((s) => s.model)
  const view = useEditor((s) => s.view)
  const issues = useValidation()
  const [dialog, setDialog] = React.useState<null | 'saveas' | 'history' | 'import' | 'validate' | 'preview' | 'generate'>(null)
  const [saving, setSaving] = React.useState(false)
  const [full, setFull] = React.useState(false)
  React.useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const errors = issues.filter((i) => i.severity === 'error').length
  const warnings = issues.filter((i) => i.severity === 'warning').length
  const approved = revisions.some((r) => r.projectId === project.id && r.status === 'approved')
  const status = statuses.get(project.id) ?? project.status
  const save = async () => {
    setSaving(true)
    await onSave()
    setSaving(false)
  }
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      toast.error('Full-screen mode is not available in this browser')
    }
  }
  const view2d = view === '3d' ? 'floor' : view
  const wmInput = { settings, company: useContent.getState().company, watermark: 'preview' as const, issuedOn: formatDate(todayKey()) }
  const exportView = (kind: 'svg' | 'png' | 'dxf') => {
    if (!model) return
    const gen = generateCached(model)
    if (kind === 'dxf') return exportDxf(model, gen, view2d, project, 'preview')
    const d = singleViewDrawing(model, gen, view2d, project, wmInput)
    const name = `${fileBase(project)}-${view2d}-preview`
    if (kind === 'svg') exportViewSvg(d, name)
    else void exportViewPng(d, name)
  }
  const internal = access.can('model.edit') || access.can('deliverable.download')

  const btn = (label: string, icon: React.ReactNode, onClick: () => void, opts: { disabled?: boolean; tip?: string; className?: string; badge?: React.ReactNode; showLabel?: boolean } = {}) => (
    <Tooltip content={opts.tip ?? label}>
      <Button variant="ghost" size="sm" onClick={onClick} disabled={opts.disabled} aria-label={label} className={cn('relative px-2', opts.className)}>
        {icon}
        {opts.showLabel !== false && <span className="hidden 2xl:inline">{label}</span>}
        {opts.badge}
      </Button>
    </Tooltip>
  )

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border bg-card px-2">
      <Tooltip content="Back to the project">
        <Button variant="ghost" size="icon-sm" asChild>
          <Link to={`/admin/studio/projects/${project.id}`} aria-label="Back to the project">
            <ChevronLeft />
          </Link>
        </Button>
      </Tooltip>
      <div className="mr-1 flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
        <div className="min-w-0">
          <p className="truncate text-[13px] leading-tight font-semibold sm:max-w-[16rem] xl:max-w-[22rem]" title={project.title}>{project.title}</p>
          <p className="truncate text-[11px] leading-tight text-muted-foreground tabular-nums">{project.number}</p>
        </div>
        <span className="hidden md:inline-flex"><ProjectStatusBadge status={status} size="sm" /></span>
        <ConceptualBadge approved={approved} className="hidden 2xl:inline-flex" />
      </div>
      <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
      <div className="flex items-center">
        <Tooltip content="Save a version (Ctrl+S). Changes are also autosaved.">
          <Button size="sm" onClick={save} loading={saving} disabled={!!readOnly || saving} className="px-2.5" aria-label="Save">
            {!saving && <Save />}
            <span className="hidden lg:inline">Save</span>
          </Button>
        </Tooltip>
        <span className="hidden md:flex">
          {btn('Save as', <SaveAll />, () => setDialog('saveas'), { tip: 'Save as a new project or a template' })}
        </span>
        {btn('Undo', <Undo2 />, () => useEditor.getState().undo(), { disabled: !canUndo, tip: 'Undo (Ctrl+Z)', showLabel: false })}
        {btn('Redo', <Redo2 />, () => useEditor.getState().redo(), { disabled: !canRedo, tip: 'Redo (Ctrl+Y)', showLabel: false })}
      </div>
      <span className="mx-1 hidden h-6 w-px bg-border md:block" aria-hidden />
      <div className="hidden items-center md:flex">
        {btn('Version history', <History />, () => setDialog('history'))}
        {btn('Import', <Import />, () => setDialog('import'), { disabled: !!readOnly, tip: readOnly ? 'Read-only' : 'Import a design file or DXF' })}
        <DropdownMenu>
          <Tooltip content="Export">
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="px-2" aria-label="Export">
                <Download />
                <span className="hidden 2xl:inline">Export</span>
              </Button>
            </DropdownMenuTrigger>
          </Tooltip>
          <ExportMenu onDrawingSet={() => setDialog('generate')} onView={exportView} view={VIEW_LABELS[view2d]} internal={internal} project={project} />
        </DropdownMenu>
        {btn('Preview', <Eye />, () => setDialog('preview'), { tip: 'Preview the drawing sheets (watermarked)' })}
        {btn('Validate design', <ShieldCheck />, () => setDialog('validate'), {
          tip: `${errors} errors, ${warnings} warnings`,
          badge: (errors || warnings) > 0 ? <span className={cn('absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4 font-bold text-white', errors ? 'bg-danger' : 'bg-warning')}>{errors || warnings}</span> : undefined,
        })}
        <Tooltip content="Set up and generate drawing sheets (PDF, SVG, PNG)">
          <Button variant="outline" size="sm" onClick={() => setDialog('generate')} className="ml-1 px-2.5" aria-label="Generate drawing">
            <FileCog /> <span className="hidden xl:inline">Generate drawing</span>
          </Button>
        </Tooltip>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="More actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          <DropdownMenuItem onSelect={() => setDialog('saveas')}><SaveAll /> Save as…</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('history')}><History /> Version history</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('import')} disabled={!!readOnly}><Import /> Import</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('preview')}><Eye /> Preview sheets</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('validate')}><ShieldCheck /> Validate ({errors} errors)</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('generate')}><FileCog /> Generate drawing</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => model && exportNative(model, project)} disabled={!internal}><Download /> Design file (.json)</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="ml-auto flex items-center gap-0.5">
        <span className={cn('mr-1 hidden text-[11.5px] lg:inline', saveState === 'error' ? 'font-semibold text-danger' : 'text-muted-foreground')} role="status" aria-live="polite">
          {readOnly ? 'Read-only' : saveState === 'saving' ? 'Saving…' : saveState === 'pending' ? 'Unsaved' : saveState === 'error' ? 'Autosave failed' : 'Saved'}
        </span>
        <Tooltip content="Design panels">
          <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={onToggleLeft} aria-label="Open design panels">
            <PanelLeft />
          </Button>
        </Tooltip>
        <Tooltip content="Properties">
          <Button variant="ghost" size="icon-sm" className="xl:hidden" onClick={onToggleRight} aria-label="Open properties">
            <PanelRight />
          </Button>
        </Tooltip>
        <Tooltip content={full ? 'Exit full screen' : 'Full screen'}>
          <Button variant="ghost" size="icon-sm" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'} className="max-sm:hidden">
            {full ? <Minimize /> : <Maximize />}
          </Button>
        </Tooltip>
      </div>
      <SaveAsDialog open={dialog === 'saveas'} onOpenChange={(o) => setDialog(o ? 'saveas' : null)} project={project} />
      <HistorySheet open={dialog === 'history'} onOpenChange={(o) => setDialog(o ? 'history' : null)} project={project} />
      <ImportDialog open={dialog === 'import'} onOpenChange={(o) => setDialog(o ? 'import' : null)} />
      <ValidationSheet open={dialog === 'validate'} onOpenChange={(o) => setDialog(o ? 'validate' : null)} project={project} />
      {model && (dialog === 'preview' || dialog === 'generate') && (
        <DrawingSetDialog
          open
          onOpenChange={(o) => !o && setDialog(null)}
          project={project}
          model={model}
          watermark="preview"
          editable={dialog === 'generate' && !readOnly}
          onSheetsChange={(sheets) => useEditor.getState().commit((m) => ({ ...m, sheets }))}
          heading={dialog === 'preview' ? 'Preview — working copy' : 'Drawing sheets — working copy'}
        />
      )}
    </header>
  )
}

function ExportMenu({ onDrawingSet, onView, view, internal, project }: { onDrawingSet: () => void; onView: (k: 'svg' | 'png' | 'dxf') => void; view: string; internal: boolean; project: DrawingProject }) {
  const model = useEditor((s) => s.model)
  if (!model) return null
  const gen = () => generateCached(model)
  return (
    <DropdownMenuContent className="w-72">
      <DropdownMenuLabel>Drawings (watermarked working copy)</DropdownMenuLabel>
      <DropdownMenuItem onSelect={onDrawingSet}>PDF drawing set…</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => onView('svg')}>{view} — SVG (vector)</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => onView('png')}>{view} — PNG (200 dpi)</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => onView('dxf')}>{view} — DXF (R12)</DropdownMenuItem>
      <DropdownMenuItem onSelect={() => exportScheduleCsv(gen(), project)}>Component schedule — CSV</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>Model files (internal)</DropdownMenuLabel>
      <DropdownMenuItem disabled={!internal} onSelect={() => exportNative(model, project)}>Design file — .qfdesign.json</DropdownMenuItem>
      <DropdownMenuItem disabled={!internal} onSelect={() => void export3d('stl', gen(), project)}>3D mesh — STL</DropdownMenuItem>
      <DropdownMenuItem disabled={!internal} onSelect={() => void export3d('glb', gen(), project)}>3D model — GLB (glTF)</DropdownMenuItem>
      <DropdownMenuItem disabled onSelect={() => undefined}>STEP / IFC — not supported (needs a CAD kernel)</DropdownMenuItem>
      <p className="px-2.5 pt-1 pb-2 text-[11px] leading-snug text-muted-foreground">Unwatermarked customer files are generated from an approved revision after payment, on the project page.</p>
    </DropdownMenuContent>
  )
}
