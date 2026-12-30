import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Archive, ArchiveRestore, Building, Clock, Copy, Heart, LayoutGrid, LayoutTemplate, MoreHorizontal, Pencil, Plus, Send, Star, StarOff, Undo2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { Card, EmptyState } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { FilterSelect, SearchField, Toolbar } from '@/admin/components/filters'
import { useCurrentUser } from '@/admin/lib/session'
import { useAdminTitle } from '@/lib/seo'
import { cn, uid } from '@/lib/utils'
import { FavouriteButton, FeaturedBadge, SCALE_LABELS, SCALE_SHORT, StartingPointNotice, SupportBadge, TemplateThumb } from '../components/library-ui'
import { StudioGate, TEMPLATE_CATEGORY_META } from '../components/ui'
import { useRun, useStudioAccess } from '../hooks'
import { canCreateFrom, isFeatured, recentTemplateIds, useFavourites, useTemplateLibrary } from '../library'
import { defaultStructure } from '../model/defaults'
import { FEATURE_LABELS, FEATURES, STRUCTURE_TYPE_LABELS, STRUCTURE_TYPES } from '../model/families/types'
import { getFamily } from '../model/families'
import { useStudio } from '../store/studio-store'
import { normalizeTemplate } from '../templates'
import { TEMPLATE_CATEGORIES, TEMPLATE_SCALES, type DrawingTemplate, type TemplateCategory, type TemplateStatus } from '../types'

export const TEMPLATE_STATUS: Record<TemplateStatus, { label: string; tone: 'success' | 'muted' | 'warning' }> = { published: { label: 'Published', tone: 'success' }, draft: { label: 'Draft', tone: 'warning' }, archived: { label: 'Archived', tone: 'muted' } }

const COLLECTIONS = [
  { id: 'all', label: 'All templates', icon: LayoutGrid },
  { id: 'featured', label: 'Featured', icon: Star },
  { id: 'favourites', label: 'Favourites', icon: Heart },
  { id: 'recent', label: 'Recently used', icon: Clock },
  { id: 'company', label: 'Company templates', icon: Building },
] as const
type Collection = (typeof COLLECTIONS)[number]['id'] | TemplateCategory
const PAGE = 24

export default function TemplatesPage() {
  useAdminTitle('Template library')
  return (
    <StudioGate>
      <Templates />
    </StudioGate>
  )
}

/** A blank company template: a draft shed with default sizes, ranges and parameters. */
export function blankTemplate(authorId: string): DrawingTemplate {
  const now = new Date().toISOString()
  return normalizeTemplate({ id: uid('tpl'), name: 'New template', category: 'sheds-warehouses', description: '', status: 'draft', version: 1, authorId, createdAt: now, updatedAt: now, params: defaultStructure(), ranges: { length: [12000, 60000], width: [8000, 30000], eaveHeight: [4000, 12000], bays: [2, 12], pitch: [5, 20] }, roofOptions: ['gable', 'mono'], origin: 'company', changelog: [{ version: 1, date: now, notes: 'Created.' }] })
}

function Templates() {
  const navigate = useNavigate()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const { all } = useTemplateLibrary()
  const projects = useStudio((s) => s.projects)
  const settings = useStudio((s) => s.settings)
  const favourites = useFavourites(user.id)
  const [sp, setSp] = useSearchParams()
  const param = (k: string, d = 'all') => sp.get(k) ?? d
  const setParam = (k: string, v: string, d = 'all') =>
    setSp(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (v === d || !v) next.delete(k)
        else next.set(k, v)
        return next
      },
      { replace: true },
    )
  const collection = param('c') as Collection
  const q = param('q', '')
  const scale = param('scale')
  const type = param('type')
  const feature = param('feature')
  const support = param('support')
  const status = param('status', 'active')
  const sort = param('sort', 'featured')
  const [limit, setLimit] = React.useState(PAGE)
  React.useEffect(() => setLimit(PAGE), [collection, q, scale, type, feature, support, status, sort])

  const canEdit = access.can('template.edit')
  const usage = React.useMemo(() => {
    const m = new Map<string, number>()
    for (const p of projects) if (p.templateId) m.set(p.templateId, (m.get(p.templateId) ?? 0) + 1)
    return m
  }, [projects])
  const recent = React.useMemo(() => recentTemplateIds(projects, user.id, 12), [projects, user.id])
  // Status decides what exists for this member; the rail counts are taken after it.
  const pool = React.useMemo(() => all.filter((t) => (status === 'active' ? t.status === 'published' || (t.status === 'draft' && canEdit) : t.status === status)), [all, status, canEdit])
  const inCollection = (t: DrawingTemplate, c: Collection) =>
    c === 'all' ? true : c === 'featured' ? isFeatured(t, settings) : c === 'favourites' ? favourites.has(t.id) : c === 'recent' ? recent.includes(t.id) : c === 'company' ? t.origin === 'company' : t.category === c
  const needle = q.trim().toLowerCase()
  const rows = React.useMemo(() => {
    const list = pool.filter(
      (t) =>
        inCollection(t, collection) &&
        (scale === 'all' || t.scale === scale) &&
        (type === 'all' || t.structureType === type) &&
        (feature === 'all' || t.features.includes(feature as never)) &&
        (support === 'all' || t.support === support) &&
        (!needle || searchText(t).includes(needle)),
    )
    const order = (t: DrawingTemplate) => TEMPLATE_CATEGORIES.indexOf(t.category)
    if (collection === 'recent' && sort === 'featured') return list.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id))
    return list.sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : sort === 'updated' ? b.updatedAt.localeCompare(a.updatedAt) : sort === 'used' ? (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || a.name.localeCompare(b.name) : Number(isFeatured(b, settings)) - Number(isFeatured(a, settings)) || order(a) - order(b) || Number(a.support === 'catalogue') - Number(b.support === 'catalogue'),
    )
  }, [pool, collection, scale, type, feature, support, needle, sort, recent, usage, settings, favourites]) // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = scale !== 'all' || type !== 'all' || feature !== 'all' || support !== 'all' || !!needle
  const clear = () => setSp((prev) => { const next = new URLSearchParams(); if (prev.get('c')) next.set('c', prev.get('c')!); if (prev.get('status')) next.set('status', prev.get('status')!); return next }, { replace: true })

  const create = () => {
    const t = blankTemplate(user.id)
    if (run(() => useStudio.getState().saveTemplate(t, user.id)).ok) navigate(`/admin/studio/templates/${t.id}/edit`)
  }
  const heading = collection === 'all' ? 'All templates' : (COLLECTIONS.find((c) => c.id === collection)?.label ?? TEMPLATE_CATEGORY_META[collection as TemplateCategory]?.label ?? 'Templates')
  const counts = { functional: pool.filter((t) => t.support === 'functional').length, partial: pool.filter((t) => t.support === 'partial').length, catalogue: pool.filter((t) => t.support === 'catalogue').length }

  return (
    <>
      <PageHeader
        title="Template library"
        description={`${pool.length} parametric starting points: ${counts.functional} functional, ${counts.partial} partial and ${counts.catalogue} catalogue-only. Built-in templates are read-only; duplicate one to make a company version.`}
        actions={canEdit && <Button onClick={create}><Plus /> New template</Button>}
      />
      <StartingPointNotice className="mb-5" />
      <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Template collections and categories" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-24 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0">
          {COLLECTIONS.map((c) => (
            <RailItem key={c.id} active={collection === c.id} onClick={() => setParam('c', c.id)} icon={c.icon} label={c.label} count={pool.filter((t) => inCollection(t, c.id)).length} />
          ))}
          <p className="hidden px-2.5 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-subtle-foreground uppercase lg:block">Categories</p>
          {TEMPLATE_CATEGORIES.map((c) => (
            <RailItem key={c} active={collection === c} onClick={() => setParam('c', c)} icon={TEMPLATE_CATEGORY_META[c].icon} label={TEMPLATE_CATEGORY_META[c].label} count={pool.filter((t) => t.category === c).length} />
          ))}
        </nav>
        <div className="grid min-w-0 content-start gap-4">
          <Card>
            <Toolbar className="border-b-0">
              <SearchField value={q} onChange={(v) => setParam('q', v, '')} placeholder="Search templates…" />
              <FilterSelect label="Scale" value={scale} onChange={(v) => setParam('scale', v)} options={TEMPLATE_SCALES.map((s) => ({ value: s, label: SCALE_LABELS[s] }))} />
              <FilterSelect label="Type" value={type} onChange={(v) => setParam('type', v)} options={STRUCTURE_TYPES.filter((s) => all.some((t) => t.structureType === s)).map((s) => ({ value: s, label: STRUCTURE_TYPE_LABELS[s] }))} />
              <FilterSelect label="Feature" value={feature} onChange={(v) => setParam('feature', v)} options={FEATURES.filter((f) => all.some((t) => t.features.includes(f))).map((f) => ({ value: f, label: FEATURE_LABELS[f] }))} />
              <FilterSelect label="Support" value={support} onChange={(v) => setParam('support', v)} options={[{ value: 'functional', label: 'Functional' }, { value: 'partial', label: 'Partial' }, { value: 'catalogue', label: 'Catalogue only' }]} />
              <FilterSelect label="Status" value={status === 'active' ? 'all' : status} allLabel={canEdit ? 'Published and drafts' : 'Published'} onChange={(v) => setParam('status', v === 'all' ? 'active' : v, 'active')} options={[{ value: 'published', label: 'Published' }, ...(canEdit ? [{ value: 'draft', label: 'Drafts' }] : []), { value: 'archived', label: 'Archived' }]} />
              <FilterSelect label="Sort" value={sort === 'featured' ? 'all' : sort} allLabel="Featured first" onChange={(v) => setParam('sort', v === 'all' ? 'featured' : v, 'featured')} options={[{ value: 'name', label: 'Name' }, { value: 'updated', label: 'Recently updated' }, { value: 'used', label: 'Most used' }]} />
              {filtered && <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}
            </Toolbar>
          </Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold">{heading}</h2>
            <p className="text-[12.5px] text-muted-foreground tabular-nums" role="status" aria-live="polite">
              {rows.length ? `Showing ${Math.min(limit, rows.length)} of ${rows.length}` : 'No templates match'}
            </p>
          </div>
          {collection !== 'all' && collection in TEMPLATE_CATEGORY_META && <p className="-mt-2 text-[13px] text-muted-foreground">{TEMPLATE_CATEGORY_META[collection as TemplateCategory].description}</p>}
          {rows.length ? (
            <>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-label={heading}>
                {rows.slice(0, limit).map((t) => (
                  <li key={t.id} className="flex">
                    <TemplateCard template={t} used={usage.get(t.id) ?? 0} featured={isFeatured(t, settings)} />
                  </li>
                ))}
              </ul>
              {rows.length > limit && (
                <div className="flex justify-center">
                  <Button variant="outline" onClick={() => setLimit((n) => n + PAGE)}>
                    Show {Math.min(PAGE, rows.length - limit)} more
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Card>
              <EmptyState
                icon={collection === 'favourites' ? <Heart /> : collection === 'recent' ? <Clock /> : <LayoutTemplate />}
                title={collection === 'favourites' && !filtered ? 'No favourites yet' : collection === 'recent' && !filtered ? 'Nothing used yet' : 'No templates here'}
                description={collection === 'favourites' && !filtered ? 'Use the heart on a template to keep it here.' : collection === 'recent' && !filtered ? 'Templates you create designs from appear here.' : 'Change the filters or the search. Any design can also become a template with Save as → Template.'}
                action={filtered ? <Button variant="outline" onClick={clear}>Clear filters</Button> : undefined}
              />
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

function searchText(t: DrawingTemplate) {
  return [t.name, t.description, t.tags.join(' '), TEMPLATE_CATEGORY_META[t.category].label, STRUCTURE_TYPE_LABELS[t.structureType], getFamily(t.family)?.label ?? '', t.docs.uses.join(' ')].join(' ').toLowerCase()
}

function RailItem({ active, onClick, icon: Icon, label, count }: { active: boolean; onClick: () => void; icon: React.ComponentType<{ className?: string }>; label: string; count: number }) {
  const ref = React.useRef<HTMLButtonElement>(null)
  // On narrow screens the rail scrolls sideways: keep the active entry in view.
  React.useEffect(() => {
    const el = ref.current
    const rail = el?.parentElement
    if (!active || !el || !rail || rail.scrollWidth <= rail.clientWidth) return
    rail.scrollLeft = Math.max(0, el.offsetLeft - rail.offsetLeft - 16)
  }, [active])
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex min-h-9 shrink-0 items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-[13px] leading-tight font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/30 lg:border-transparent',
        active ? 'border-primary bg-primary-soft text-primary-soft-foreground lg:border-transparent' : 'border-border text-muted-foreground hover:bg-hover hover:text-foreground',
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="whitespace-nowrap lg:flex-1 lg:whitespace-normal">{label}</span>
      <span className={cn('rounded-full px-1.5 text-[11px] leading-5 tabular-nums', active ? 'bg-card/70' : 'bg-muted')}>{count}</span>
    </button>
  )
}

export function TemplateCard({ template: t, used, featured }: { template: DrawingTemplate; used: number; featured: boolean }) {
  const navigate = useNavigate()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const Icon = TEMPLATE_CATEGORY_META[t.category].icon
  const company = t.origin === 'company'
  const detail = `/admin/studio/templates/${t.id}`
  const duplicate = () => {
    const r = run(() => useStudio.getState().duplicateTemplate(t, user.id), 'Template duplicated as a company draft')
    if (r.ok && r.value) navigate(`/admin/studio/templates/${r.value}/edit`)
  }
  const menu = [
    access.can('template.edit') && t.support !== 'catalogue' && <DropdownMenuItem key="dup" onSelect={duplicate}><Copy /> Duplicate</DropdownMenuItem>,
    access.can('template.edit') && company && <DropdownMenuItem key="edit" onSelect={() => navigate(`${detail}/edit`)}><Pencil /> Edit</DropdownMenuItem>,
    access.can('template.publish') && company && t.status === 'draft' && <DropdownMenuItem key="pub" onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'published', user.id), 'Template published')}><Send /> Publish</DropdownMenuItem>,
    access.can('template.edit') && company && t.status === 'published' && <DropdownMenuItem key="unpub" onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'draft', user.id), 'Moved to drafts')}><Undo2 /> Unpublish</DropdownMenuItem>,
    access.can('template.publish') && t.status === 'published' && <DropdownMenuItem key="feat" onSelect={() => run(() => useStudio.getState().setFeatured(t.id, !featured, user.id), featured ? 'No longer featured' : 'Template featured')}>{featured ? <StarOff /> : <Star />} {featured ? 'Remove from featured' : 'Feature'}</DropdownMenuItem>,
  ].filter(Boolean)
  const lifecycle = access.can('template.publish') && company ? (t.status === 'archived' ? <DropdownMenuItem onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'draft', user.id), 'Template restored as a draft')}><ArchiveRestore /> Restore</DropdownMenuItem> : <DropdownMenuItem tone="danger" onSelect={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'archived', user.id), 'Template archived')}><Archive /> Archive</DropdownMenuItem>) : null
  return (
    <Card className="flex w-full flex-col overflow-hidden">
      <div className="relative">
        <Link to={detail} className="drafting-grid block h-44 border-b border-border bg-muted/40 p-3 text-foreground/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/30" aria-label={`${t.name}: details`} tabIndex={-1}>
          <TemplateThumb template={t} />
        </Link>
        <FavouriteButton template={t} className="absolute top-1.5 right-1.5 bg-card/80 backdrop-blur hover:bg-card" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-auto flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase">
            <Icon className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{TEMPLATE_CATEGORY_META[t.category].label}</span>
          </span>
          {featured && <FeaturedBadge />}
          {t.support !== 'functional' && <SupportBadge template={t} />}
          {company && <Badge size="sm" tone={TEMPLATE_STATUS[t.status].tone}>{TEMPLATE_STATUS[t.status].label} · v{t.version}</Badge>}
        </div>
        <h3 className="text-[15px] leading-snug font-semibold">
          <Link to={detail} className="outline-none hover:underline focus-visible:underline">{t.name}</Link>
        </h3>
        <p className="line-clamp-2 text-[13px] text-muted-foreground">{t.description || 'No description.'}</p>
        <p className="text-xs text-muted-foreground">
          {SCALE_SHORT[t.scale]} · {STRUCTURE_TYPE_LABELS[t.structureType]} · {t.support === 'catalogue' ? 'documentation only' : `${t.parameters.length} parameter${t.parameters.length === 1 ? '' : 's'}`}{used ? ` · used by ${used}` : ''}
          {company ? ' · company' : ''}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
          {canCreateFrom(t) && access.can('project.create') && (
            <Button size="sm" asChild>
              <Link to={`/admin/studio/new?template=${encodeURIComponent(t.id)}`}>Create design</Link>
            </Button>
          )}
          <Button size="sm" variant="outline" asChild>
            <Link to={detail}>Details</Link>
          </Button>
          {(menu.length > 0 || lifecycle) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label={`More actions for ${t.name}`} className="ml-auto">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                {menu}
                {lifecycle && menu.length > 0 && <DropdownMenuSeparator />}
                {lifecycle}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </Card>
  )
}
