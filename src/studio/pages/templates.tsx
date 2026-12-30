import * as React from 'react'
import { Link, useNavigate } from 'react-router'
import { Archive, ArchiveRestore, Copy, Eye, LayoutTemplate, MoreHorizontal, Pencil, Plus, Send, Undo2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { Card, EmptyState } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { FilterSelect, SearchField, StatusTabs, Toolbar } from '@/admin/components/filters'
import { useCurrentUser, useTeamLookup } from '@/admin/lib/session'
import { relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { uid } from '@/lib/utils'
import { ModelPreview, StudioGate, TEMPLATE_CATEGORY_META, metres } from '../components/ui'
import { useRun, useStudioAccess } from '../hooks'
import { deepMerge, defaultStructure } from '../model/defaults'
import type { ViewKey } from '../model/types'
import { VIEW_LABELS } from '../model/views'
import { useStudio } from '../store/studio-store'
import { TEMPLATE_CATEGORIES, type DrawingTemplate, type TemplateStatus } from '../types'

export const TEMPLATE_STATUS: Record<TemplateStatus, { label: string; tone: 'success' | 'muted' | 'warning' }> = { published: { label: 'Published', tone: 'success' }, draft: { label: 'Draft', tone: 'warning' }, archived: { label: 'Archived', tone: 'muted' } }

export default function TemplatesPage() {
  useAdminTitle('Template library')
  return (
    <StudioGate>
      <Templates />
    </StudioGate>
  )
}

function Templates() {
  const navigate = useNavigate()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const templates = useStudio((s) => s.templates)
  const projects = useStudio((s) => s.projects)
  const members = useTeamLookup()
  const [tab, setTab] = React.useState<'all' | TemplateStatus>('published')
  const [category, setCategory] = React.useState('all')
  const [q, setQ] = React.useState('')
  const [preview, setPreview] = React.useState<DrawingTemplate | null>(null)
  const usage = (id: string) => projects.filter((p) => p.templateId === id).length
  const rows = templates.filter((t) => (tab === 'all' || t.status === tab) && (category === 'all' || t.category === category) && (!q.trim() || `${t.name} ${t.description}`.toLowerCase().includes(q.trim().toLowerCase())))
  const create = () => {
    const id = uid('tpl')
    const now = new Date().toISOString()
    const ok = run(() => useStudio.getState().saveTemplate({ id, name: 'New template', category: 'custom', description: '', status: 'draft', version: 1, authorId: user.id, createdAt: now, updatedAt: now, params: defaultStructure(), ranges: { length: [12000, 60000], width: [8000, 30000], eaveHeight: [4000, 12000], bays: [2, 12], pitch: [5, 20] }, roofOptions: ['gable', 'mono'], presets: {}, configurations: [], elements: [] }, user.id))
    if (ok.ok) navigate(`/admin/studio/templates/${id}`)
  }
  return (
    <>
      <PageHeader
        title="Template library"
        description="Parametric starting points for new designs. Each template stores defaults, allowed ranges, roof options and configurations — not drawings."
        actions={access.can('template.edit') && <Button onClick={create}><Plus /> New template</Button>}
      />
      <Card className="mb-5">
        <StatusTabs value={tab} onChange={setTab} tabs={[{ value: 'published', label: 'Published', count: templates.filter((t) => t.status === 'published').length }, { value: 'draft', label: 'Drafts', count: templates.filter((t) => t.status === 'draft').length }, { value: 'archived', label: 'Archived', count: templates.filter((t) => t.status === 'archived').length }, { value: 'all', label: 'All', count: templates.length }]} />
        <Toolbar className="border-t border-b-0">
          <SearchField value={q} onChange={setQ} placeholder="Search templates…" />
          <FilterSelect label="Category" value={category} onChange={setCategory} options={TEMPLATE_CATEGORIES.map((c) => ({ value: c, label: TEMPLATE_CATEGORY_META[c].label }))} />
        </Toolbar>
      </Card>
      {rows.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((t) => {
            const Icon = TEMPLATE_CATEGORY_META[t.category].icon
            return (
              <Card key={t.id} className="flex flex-col overflow-hidden">
                <button type="button" onClick={() => setPreview(t)} className="drafting-grid h-44 border-b border-border bg-muted/40 p-3 text-foreground/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/30" aria-label={`Preview ${t.name}`}>
                  <ModelPreview structure={t.params} elements={t.elements} detail="low" label={`${t.name} preview`} />
                </button>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase"><Icon className="size-3.5" aria-hidden /> {TEMPLATE_CATEGORY_META[t.category].label}</span>
                    <Badge size="sm" tone={TEMPLATE_STATUS[t.status].tone}>{TEMPLATE_STATUS[t.status].label} · v{t.version}</Badge>
                  </div>
                  <h2 className="text-[15px] leading-snug font-semibold">{t.name}</h2>
                  <p className="line-clamp-2 text-[13px] text-muted-foreground">{t.description || 'No description.'}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{metres(t.params.length)} × {metres(t.params.width)} × {metres(t.params.eaveHeight)} · {t.configurations.length} configuration{t.configurations.length === 1 ? '' : 's'} · used by {usage(t.id)}</p>
                  <p className="text-xs text-subtle-foreground">{members.get(t.authorId)?.name ?? 'Unknown'} · updated {relativeTime(t.updatedAt)}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                    {t.status === 'published' && access.can('project.create') && <Button size="sm" asChild><Link to={`/admin/studio/new?template=${t.id}`}>Use template</Link></Button>}
                    <Button size="sm" variant="outline" onClick={() => setPreview(t)}><Eye /> Preview</Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon-sm" variant="ghost" aria-label={`More actions for ${t.name}`}><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-52">
                        {access.can('template.edit') && <DropdownMenuItem onSelect={() => navigate(`/admin/studio/templates/${t.id}`)}><Pencil /> Edit</DropdownMenuItem>}
                        {access.can('template.edit') && <DropdownMenuItem onSelect={() => { const id = run(() => useStudio.getState().duplicateTemplate(t.id, user.id), 'Template duplicated').value; if (id) navigate(`/admin/studio/templates/${id}`) }}><Copy /> Duplicate</DropdownMenuItem>}
                        {access.can('template.publish') && t.status !== 'published' && t.status !== 'archived' && <DropdownMenuItem onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'published', user.id), 'Template published')}><Send /> Publish</DropdownMenuItem>}
                        {access.can('template.edit') && t.status === 'published' && <DropdownMenuItem onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'draft', user.id), 'Moved to drafts')}><Undo2 /> Unpublish</DropdownMenuItem>}
                        <DropdownMenuSeparator />
                        {access.can('template.publish') && (t.status === 'archived' ? <DropdownMenuItem onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'draft', user.id), 'Template restored as draft')}><ArchiveRestore /> Restore</DropdownMenuItem> : <DropdownMenuItem tone="danger" onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'archived', user.id), 'Template archived')}><Archive /> Archive</DropdownMenuItem>)}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card><EmptyState icon={<LayoutTemplate />} title="No templates here" description="Change the filters, or create a template — also possible from any design with Save as → Template." /></Card>
      )}
      {preview && <TemplatePreview template={preview} onClose={() => setPreview(null)} />}
    </>
  )
}

export function TemplatePreview({ template, onClose }: { template: DrawingTemplate; onClose: () => void }) {
  const [view, setView] = React.useState<ViewKey | 'iso'>('iso')
  const [cfg, setCfg] = React.useState('default')
  const params = React.useMemo(() => {
    const c = template.configurations.find((x) => x.id === cfg)
    return c ? deepMerge(structuredClone(template.params), c.patch) : template.params
  }, [template, cfg])
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>{template.name}</DialogTitle>
          <DialogDescription>v{template.version} · {TEMPLATE_CATEGORY_META[template.category].label} · {metres(template.params.length)} × {metres(template.params.width)} × {metres(template.params.eaveHeight)}</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Segmented ariaLabel="Preview view" value={view} onValueChange={setView} options={[{ value: 'iso', label: 'Isometric' }, { value: 'floor', label: VIEW_LABELS.floor }, { value: 'front', label: 'Front' }, { value: 'left', label: 'Side' }, { value: 'section', label: 'Section' }]} />
            {template.configurations.length > 0 && <Segmented ariaLabel="Configuration" value={cfg} onValueChange={setCfg} options={[{ value: 'default', label: 'Default' }, ...template.configurations.map((c) => ({ value: c.id, label: c.name }))]} />}
          </div>
          <div className="drafting-grid h-[min(60vh,32rem)] rounded-lg border border-border bg-muted/30 p-4 text-foreground/80">
            <ModelPreview structure={params} elements={template.elements} view={view} label={`${template.name} ${view}`} />
          </div>
          <p className="text-[13px] text-muted-foreground">{template.description}</p>
          <p className="text-xs text-muted-foreground">Ranges: length {metres(template.ranges.length[0])}–{metres(template.ranges.length[1])}, width {metres(template.ranges.width[0])}–{metres(template.ranges.width[1])}, eave {metres(template.ranges.eaveHeight[0])}–{metres(template.ranges.eaveHeight[1])}, {template.ranges.bays[0]}–{template.ranges.bays[1]} bays. Roof options: {template.roofOptions.join(', ')}.</p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
