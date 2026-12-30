import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Archive, ArchiveRestore, ArrowRight, Copy, GitCompareArrows, Heart, History, LayoutTemplate, Pencil, RotateCcw, Send, Star, StarOff, Undo2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Card, CardContent, CardHeader, EmptyState, Table, TBody, TD, TH, THead, TR } from '@/components/ui/surface'
import { PageHeader } from '@/admin/components/bits'
import { useCurrentUser, useTeamLookup } from '@/admin/lib/session'
import { formatDate, relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { DiffList } from '../components/diff-list'
import { FeaturedBadge, isBlankTemplate, SCALE_LABELS, StartingPointNotice, SUPPORT_META, SupportBadge, templateCacheKey, templateModel, TemplateThumb } from '../components/library-ui'
import { Dimension, metres, ModelPreview, StudioGate, TEMPLATE_CATEGORY_META } from '../components/ui'
import { useRun, useStudioAccess } from '../hooks'
import { canCreateFrom, isFeatured, useFavourites, useTemplateLibrary } from '../library'
import { PRESET_LABELS } from '../model/components'
import { diffModels } from '../model/diff'
import { getFamily } from '../model/families'
import { FEATURE_LABELS, STRUCTURE_TYPE_LABELS } from '../model/families/types'
import { generate } from '../model/generate'
import { componentSchedule } from '../model/schedule'
import type { ParamValue, ViewKey } from '../model/types'
import { VIEW_LABELS } from '../model/views'
import { fileDb } from '../store/model-db'
import { templateVersionKey, useStudio } from '../store/studio-store'
import { allLimitations, fmtParam, normalizeTemplate, parameterValues } from '../templates'
import type { DrawingTemplate, TemplateParameter } from '../types'
import { TEMPLATE_STATUS } from './templates'

export default function TemplateDetailPage() {
  return (
    <StudioGate>
      <Detail />
    </StudioGate>
  )
}

const VIEWS: { value: ViewKey | 'iso'; label: string }[] = [
  { value: 'iso', label: 'Isometric' },
  { value: 'floor', label: 'Plan' },
  { value: 'front', label: 'Front' },
  { value: 'left', label: 'Side' },
  { value: 'section', label: 'Section' },
]

function Detail() {
  const { id = '' } = useParams()
  const { byId } = useTemplateLibrary()
  const t = byId.get(id)
  useAdminTitle(t?.name ?? 'Template')
  if (!t)
    return (
      <EmptyState
        icon={<LayoutTemplate />}
        title="Template not found"
        description="It may have been removed, or it was created in another browser (company templates are stored in this browser)."
        action={
          <Button asChild variant="outline">
            <Link to="/admin/studio/templates">Template library</Link>
          </Button>
        }
      />
    )
  return <TemplateDetail key={`${t.id}@${t.version}:${t.updatedAt}`} t={t} />
}

function TemplateDetail({ t }: { t: DrawingTemplate }) {
  const navigate = useNavigate()
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const members = useTeamLookup()
  const settings = useStudio((s) => s.settings)
  const projects = useStudio((s) => s.projects)
  const materials = useStudio((s) => s.materials)
  const favourites = useFavourites(user.id)
  const { byId } = useTemplateLibrary()
  const [view, setView] = React.useState<ViewKey | 'iso'>('iso')
  const [cfg, setCfg] = React.useState('')
  const [compare, setCompare] = React.useState<{ version: number; old: DrawingTemplate } | null>(null)
  const catalogue = t.support === 'catalogue'
  const company = t.origin === 'company'
  const featured = isFeatured(t, settings)
  const fav = favourites.has(t.id)
  const Icon = TEMPLATE_CATEGORY_META[t.category].icon
  const model = React.useMemo(() => (catalogue ? null : templateModel(t, cfg || undefined)), [t, cfg, catalogue])
  const gen = React.useMemo(() => (model ? generate(model) : null), [model])
  const defaults = React.useMemo(() => (model ? parameterValues(t, model) : {}), [t, model])
  const schedule = React.useMemo(() => (gen ? componentSchedule(gen, new Map(materials.map((m) => [m.id, { name: m.name, density: m.engineering.density, thickness: m.engineering.thickness }]))) : null), [gen, materials])
  const materialNames = React.useMemo(() => (gen ? [...new Set(gen.parts.filter((p) => !p.hidden).map((p) => p.materialId))].map((mid) => materials.find((m) => m.id === mid)?.name ?? mid).sort() : []), [gen, materials])
  const used = projects.filter((p) => p.templateId === t.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const based = t.basedOn ? byId.get(t.basedOn.id) : undefined
  const family = getFamily(t.family)
  const limitations = allLimitations(t)
  const errors = gen?.issues.filter((i) => i.severity === 'error') ?? []
  const size = gen && gen.parts.length ? { l: gen.bounds.max[0] - gen.bounds.min[0], w: gen.bounds.max[1] - gen.bounds.min[1], h: gen.bounds.max[2] - Math.min(0, gen.bounds.min[2]) } : null
  const createUrl = `/admin/studio/new?template=${encodeURIComponent(t.id)}${cfg ? `&config=${encodeURIComponent(cfg)}` : ''}`

  const duplicate = () => {
    const r = run(() => useStudio.getState().duplicateTemplate(t, user.id), 'Template duplicated as a company draft')
    if (r.ok && r.value) navigate(`/admin/studio/templates/${r.value}/edit`)
  }
  const openVersion = async (version: number) => {
    try {
      const f = await fileDb.get(templateVersionKey(t.id, version))
      if (!f) return toast.info(`No stored copy of version ${version} in this browser`, { description: 'Copies are kept for versions published in this browser.' })
      setCompare({ version, old: normalizeTemplate(JSON.parse(await f.blob.text())) })
    } catch {
      toast.error(`Version ${version} could not be read`)
    }
  }

  return (
    <>
      <PageHeader
        back={{ to: '/admin/studio/templates', label: 'Template library' }}
        title={t.name}
        description={t.description}
        meta={
          <>
            <Badge size="sm" tone="neutral">
              <Icon className="inline-block align-[-2px]" aria-hidden /> {TEMPLATE_CATEGORY_META[t.category].label}
            </Badge>
            <SupportBadge template={t} />
            <Badge size="sm" tone={company ? 'info' : 'muted'}>{company ? 'Company template' : 'Built-in template'}</Badge>
            <Badge size="sm" tone={TEMPLATE_STATUS[t.status].tone}>
              {TEMPLATE_STATUS[t.status].label} · v{t.version}
            </Badge>
            {featured && <FeaturedBadge />}
          </>
        }
        actions={
          <>
            <Button variant="outline" aria-pressed={fav} onClick={() => useStudio.getState().toggleFavourite(t.id, user.id)}>
              <Heart className={cn(fav && 'fill-current text-danger')} aria-hidden /> {fav ? 'Favourite' : 'Add to favourites'}
            </Button>
            {access.can('template.edit') && !catalogue && (
              <Button variant="outline" onClick={duplicate}>
                <Copy /> Duplicate
              </Button>
            )}
            {access.can('template.edit') && company && (
              <Button variant="outline" asChild>
                <Link to={`/admin/studio/templates/${t.id}/edit`}>
                  <Pencil /> Edit
                </Link>
              </Button>
            )}
            {access.can('template.publish') && t.status === 'published' && !catalogue && (
              <Button variant="outline" onClick={() => run(() => useStudio.getState().setFeatured(t.id, !featured, user.id), featured ? 'No longer featured' : 'Template featured')}>
                {featured ? <StarOff /> : <Star />} {featured ? 'Unfeature' : 'Feature'}
              </Button>
            )}
            {access.can('template.publish') && company && t.status === 'draft' && (
              <Button variant="outline" onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'published', user.id), 'Template published')}>
                <Send /> Publish
              </Button>
            )}
            {access.can('template.edit') && company && t.status === 'published' && (
              <Button variant="outline" onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'draft', user.id), 'Moved to drafts')}>
                <Undo2 /> Unpublish
              </Button>
            )}
            {access.can('template.publish') && company && (t.status === 'archived' ? (
              <Button variant="outline" onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'draft', user.id), 'Template restored as a draft')}>
                <ArchiveRestore /> Restore
              </Button>
            ) : (
              <Button variant="danger-outline" onClick={() => run(() => useStudio.getState().setTemplateStatus(t.id, 'archived', user.id), 'Template archived')}>
                <Archive /> Archive
              </Button>
            ))}
            {canCreateFrom(t) && access.can('project.create') && (
              <Button asChild>
                <Link to={createUrl}>
                  Create design <ArrowRight />
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="mb-5 grid gap-3">
        <StartingPointNotice />
        {t.support !== 'functional' && (
          <p className={cn('rounded-md px-3 py-2 text-[13px] leading-relaxed', catalogue ? 'bg-muted text-foreground' : 'bg-warning-soft text-warning')}>
            <span className="font-semibold">{SUPPORT_META[t.support].label}: </span>
            {t.supportNote ?? SUPPORT_META[t.support].description}
          </p>
        )}
        {t.status !== 'published' && <p className="rounded-md bg-muted px-3 py-2 text-[13px]">This template is {t.status === 'draft' ? 'a draft' : 'archived'}. New designs can only be created from published templates.</p>}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 content-start gap-5">
          {!catalogue && model && (
          <Card className="overflow-hidden">
              {!isBlankTemplate(t) && <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
                <Segmented ariaLabel="Preview view" value={view} onValueChange={setView} options={VIEWS} size="sm" />
                {t.configurations.length > 0 && <Segmented ariaLabel="Configuration" value={cfg || 'default'} onValueChange={(v) => setCfg(v === 'default' ? '' : v)} options={[{ value: 'default', label: 'Default' }, ...t.configurations.map((c) => ({ value: c.id, label: c.name, title: c.description }))]} size="sm" className="flex-wrap" />}
              </div>}
            <div className="drafting-grid h-[min(60vh,30rem)] bg-muted/30 p-4 text-foreground/80">
              {isBlankTemplate(t) ? <TemplateThumb template={t} /> : <ModelPreview model={model} cacheKey={templateCacheKey(t, cfg)} view={view} label={`${t.name}, ${view === 'iso' ? 'isometric' : VIEW_LABELS[view]}`} />}
            </div>
            {cfg && <p className="border-t border-border px-4 py-2 text-[12.5px] text-muted-foreground">{t.configurations.find((c) => c.id === cfg)?.description}</p>}
          </Card>
          )}

          {!catalogue && (
            <Card>
              <CardHeader title="Parameters" description="What a new design asks for. Values outside the prepared-for range are allowed and flagged for review; limits are geometric and cannot be exceeded." />
              <CardContent className="pt-0">{t.parameters.length ? <ParameterTable parameters={t.parameters} values={defaults} /> : <p className="text-[13px] text-muted-foreground">No parameters. The design starts empty or as drawn and is edited freely in the editor.</p>}</CardContent>
            </Card>
          )}

          {t.rules.length > 0 && (
            <Card>
              <CardHeader title="Template checks" description="Guidance flagged in the editor's validation. These are drafting checks, not structural or code checks." />
              <CardContent className="pt-0">
                <ul className="grid gap-1.5 text-[13px]">
                  {t.rules.map((r) => (
                    <li key={r.id} className="flex gap-2">
                      <Badge size="sm" tone={r.severity === 'warning' ? 'warning' : 'info'}>{r.severity === 'warning' ? 'Warning' : 'Info'}</Badge> {r.message}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader title="Documentation and limitations" />
            <CardContent className="grid gap-4 pt-0 text-[13px] leading-relaxed">
              {t.docs.summary && t.docs.summary !== t.description && <p>{t.docs.summary}</p>}
              {t.docs.uses.length > 0 && (
                <div>
                  <h3 className="mb-1 font-semibold">Typical uses</h3>
                  <ul className="list-disc pl-5 text-muted-foreground">{t.docs.uses.map((u) => <li key={u}>{u}</li>)}</ul>
                </div>
              )}
              {t.docs.notes.length > 0 && (
                <div>
                  <h3 className="mb-1 font-semibold">Notes</h3>
                  <ul className="list-disc pl-5 text-muted-foreground">{t.docs.notes.map((u) => <li key={u}>{u}</li>)}</ul>
                </div>
              )}
              <div>
                <h3 className="mb-1 font-semibold">Limitations</h3>
                {limitations.length ? <ul className="list-disc pl-5 text-muted-foreground">{limitations.map((u) => <li key={u}>{u}</li>)}</ul> : <p className="text-muted-foreground">None listed beyond the starting-point notice.</p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Versions" description={company ? 'Each published version is kept in this browser and can be compared or restored as a draft.' : 'Built-in templates change only with Studio releases. Duplicate one to make your own versions.'} />
            <CardContent className="pt-0">
              <ol className="grid divide-y divide-border">
                {[...t.changelog].reverse().map((c) => (
                  <li key={`${c.version}-${c.date}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
                    <Badge size="sm" tone={c.version === t.version ? 'accent' : 'muted'}>v{c.version}</Badge>
                    <span className="min-w-0 flex-1">{c.notes}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(c.date)}</span>
                    {company && c.version !== t.version && (
                      <Button size="xs" variant="ghost" onClick={() => void openVersion(c.version)}>
                        <GitCompareArrows /> Compare
                      </Button>
                    )}
                  </li>
                ))}
              </ol>
              {company && t.publishedAt && (
                <Button size="xs" variant="ghost" className="mt-2" onClick={() => void openVersion(t.version)}>
                  <History /> Compare the current draft with published v{t.version}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="grid content-start gap-5">
          {!catalogue && (
            <Card>
              <CardHeader title="Default design" description="Measured from the generated model, not stated by the template." />
              <CardContent className="grid gap-4 pt-0">
                {errors.length > 0 ? (
                  <p className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger" role="alert">{errors[0]!.message}</p>
                ) : size ? (
                  <dl className="grid grid-cols-2 gap-3">
                    <Dimension label="Length (X)" value={metres(size.l)} />
                    <Dimension label="Width (Y)" value={metres(size.w)} />
                    <Dimension label="Height" value={metres(size.h)} />
                    <Dimension label="Generated parts" value={gen!.parts.length.toLocaleString('en-IN')} />
                    {gen?.key && <Dimension label="Frames" value={gen.key.frames} />}
                    {gen?.key && <Dimension label="Ridge height" value={metres(gen.key.ridge)} />}
                    {schedule && schedule.totals.weight > 0 && <Dimension label="Steel and sheet mass" value={`≈ ${Math.round(schedule.totals.weight).toLocaleString('en-IN')} kg`} />}
                  </dl>
                ) : (
                  <p className="text-[13px] text-muted-foreground">The design starts empty.</p>
                )}
                {materialNames.length > 0 && (
                  <p className="text-[12.5px] leading-relaxed">
                    <span className="text-muted-foreground">Materials: </span>
                    {materialNames.join(', ')}
                  </p>
                )}
                {schedule && schedule.totals.weight > 0 && <p className="text-[12px] text-muted-foreground">Mass is from nominal geometry and material densities{schedule.totals.weightComplete ? '' : ' (some materials have no density)'}. It is not a fabrication take-off.</p>}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader title="About" />
            <CardContent className="grid gap-3 pt-0 text-[13px]">
              <Row label="Scale">{SCALE_LABELS[t.scale]}</Row>
              <Row label="Structure type">{STRUCTURE_TYPE_LABELS[t.structureType]}</Row>
              <Row label="Generated by">{t.family === 'shed' ? 'Parametric shed generator' : family ? `${family.label} family (v${family.version})` : t.family === 'free' ? 'Free geometry (no generator)' : 'Nothing yet (catalogue only)'}</Row>
              <Row label="Support">{SUPPORT_META[t.support].label}</Row>
              {t.features.length > 0 && (
                <Row label="Features">
                  <span className="flex flex-wrap gap-1">{t.features.map((f) => <Badge key={f} size="sm" tone="muted">{FEATURE_LABELS[f]}</Badge>)}</span>
                </Row>
              )}
              {t.components.length > 0 && <Row label="Components">{t.components.map((c) => PRESET_LABELS[c]).join(', ')}</Row>}
              {t.configurations.length > 0 && <Row label="Configurations">{t.configurations.map((c) => c.name).join(', ')}</Row>}
              {t.tags.length > 0 && <Row label="Tags">{t.tags.join(', ')}</Row>}
              <Row label="Author">{company ? (members.get(t.authorId)?.name ?? 'Unknown') : 'Quality Fabrications Design Studio'}</Row>
              <Row label="Updated">{formatDate(t.updatedAt)}</Row>
              {t.basedOn && (
                <Row label="Based on">
                  {based ? <Link to={`/admin/studio/templates/${based.id}`} className="font-semibold text-primary hover:underline">{based.name}</Link> : t.basedOn.id} v{t.basedOn.version}
                </Row>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Used by" description={used.length ? `${used.length} drawing project${used.length === 1 ? '' : 's'}` : undefined} />
            <CardContent className="pt-0">
              {used.length ? (
                <ul className="grid divide-y divide-border text-[13px]">
                  {used.slice(0, 6).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                      <Link to={`/admin/studio/projects/${p.id}`} className="min-w-0 truncate font-semibold hover:underline">
                        {p.number} · {p.title}
                      </Link>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        v{p.templateVersion ?? 1}
                        {(p.templateVersion ?? 1) < t.version ? ` · v${t.version} available` : ''} · {relativeTime(p.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-muted-foreground">No drawing projects were created from this template yet.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
      {compare && <CompareDialog current={t} old={compare.old} version={compare.version} onClose={() => setCompare(null)} />}
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0">{children}</span>
    </div>
  )
}

function shown(p: TemplateParameter, v: ParamValue | undefined) {
  if (v === undefined) return '—'
  if (p.kind === 'boolean') return v ? 'Yes' : 'No'
  if (p.kind === 'choice') return p.options?.find((o) => o.value === v)?.label ?? String(v)
  return typeof v === 'number' ? fmtParam(p, v) : String(v)
}

export function ParameterTable({ parameters, values }: { parameters: TemplateParameter[]; values: Record<string, ParamValue> }) {
  const groups = [...new Set(parameters.map((p) => p.group))]
  return (
    <div className="-mx-1 overflow-x-auto">
      <Table>
        <THead>
          <TR>
            <TH>Parameter</TH>
            <TH>Default</TH>
            <TH>Prepared for</TH>
            <TH>Limits</TH>
          </TR>
        </THead>
        <TBody>
          {groups.flatMap((g) => [
            groups.length > 1 ? (
              <TR key={`g:${g}`}>
                <TD colSpan={4} className="bg-muted/40 py-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{g}</TD>
              </TR>
            ) : null,
            ...parameters
              .filter((p) => p.group === g)
              .map((p) => (
                <TR key={p.key}>
                  <TD className="font-medium">
                    {p.label}
                    {p.when && parameters.some((x) => x.key === p.when!.key) && <span className="block text-[11.5px] font-normal text-muted-foreground">Shown when {parameters.find((x) => x.key === p.when!.key)?.label.toLowerCase() ?? p.when.key} is {p.when.is.map((v) => shown(parameters.find((x) => x.key === p.when!.key) ?? p, v)).join(' or ')}</span>}
                  </TD>
                  <TD className="whitespace-nowrap tabular-nums">{shown(p, values[p.key])}</TD>
                  <TD className="whitespace-nowrap tabular-nums text-muted-foreground">{p.range ? `${fmtParam(p, p.range[0])} to ${fmtParam(p, p.range[1])}` : p.kind === 'choice' ? `${p.options?.length ?? 0} options` : '—'}</TD>
                  <TD className="whitespace-nowrap tabular-nums text-muted-foreground">{p.limit ? `${fmtParam(p, p.limit[0])} to ${fmtParam(p, p.limit[1])}` : '—'}</TD>
                </TR>
              )),
          ])}
        </TBody>
      </Table>
    </div>
  )
}

/** Differences between a stored version and the current template: fields, parameters and the generated design. */
function CompareDialog({ current, old, version, onClose }: { current: DrawingTemplate; old: DrawingTemplate; version: number; onClose: () => void }) {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const diff = React.useMemo(() => diffModels(templateModel(old), templateModel(current)), [old, current])
  const fields = [
    old.name !== current.name && `Name: "${old.name}" → "${current.name}"`,
    old.category !== current.category && `Category: ${TEMPLATE_CATEGORY_META[old.category].label} → ${TEMPLATE_CATEGORY_META[current.category].label}`,
    old.description !== current.description && 'Description changed',
    JSON.stringify(old.docs) !== JSON.stringify(current.docs) && 'Documentation or limitations changed',
    JSON.stringify(old.configurations) !== JSON.stringify(current.configurations) && `Configurations: ${old.configurations.length} → ${current.configurations.length}`,
  ].filter((x): x is string => !!x)
  const params = [
    ...current.parameters.flatMap((p) => {
      const o = old.parameters.find((x) => x.key === p.key)
      if (!o) return [`Added parameter: ${p.label}`]
      const r = (x?: [number, number]) => (x ? `${fmtParam(p, x[0])} to ${fmtParam(p, x[1])}` : 'none')
      return JSON.stringify(o.range) !== JSON.stringify(p.range) ? [`${p.label}: prepared-for range ${r(o.range)} → ${r(p.range)}`] : []
    }),
    ...old.parameters.filter((o) => !current.parameters.some((p) => p.key === o.key)).map((o) => `Removed parameter: ${o.label}`),
  ]
  const restore = () => {
    const r = run(() => useStudio.getState().saveTemplate({ ...old, id: current.id, status: 'draft', version: current.version, publishedAt: current.publishedAt, createdAt: current.createdAt, authorId: current.authorId, origin: 'company', changelog: current.changelog }, user.id), `Version ${version} restored as a draft`)
    if (r.ok) {
      toast.info(`Publish it to release it as version ${current.publishedAt ? current.version + 1 : current.version}.`)
      onClose()
    }
  }
  const isCurrent = version === current.version
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{isCurrent ? `Published v${version} → current draft` : `Version ${version} → current (v${current.version})`}</DialogTitle>
          <DialogDescription>Changes from the stored version to the template as it is now, including what the generated design looks like.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4 text-[13px]">
          {fields.length + params.length === 0 && diff.same ? (
            <p className="text-muted-foreground">No differences.</p>
          ) : (
            <>
              {(fields.length > 0 || params.length > 0) && (
                <ul className="list-disc pl-5">
                  {[...fields, ...params].map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
              <div>
                <h3 className="mb-2 font-semibold">Default design</h3>
                <DiffList diff={diff} />
              </div>
            </>
          )}
          {!isCurrent && access.can('template.edit') && (
            <div className="flex justify-end">
              <Button variant="outline" onClick={restore}>
                <RotateCcw /> Restore version {version} as a draft
              </Button>
            </div>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
