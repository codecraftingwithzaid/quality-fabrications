import * as React from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { ArrowUpRight, ExternalLink, Save, Trash2 } from 'lucide-react'
import type { PortfolioProject } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Checkbox, Switch } from '@/components/ui/controls'
import { Img } from '@/components/media/img'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { useAdminTitle } from '@/lib/seo'
import { slugify, uid } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { PageHeader } from '../components/bits'
import { useUnsavedGuard } from '../components/doc-actions'
import { ImageManager, KeyValueEditor, StringListEditor, TagInput } from '../components/editors'
import AdminNotFound from './admin-not-found'

function blank(order: number): PortfolioProject {
  return { id: uid('pf'), slug: '', title: '', category: 'Structural Steel', location: '', year: String(new Date().getFullYear()), client: '', summary: '', description: '', scope: [''], materials: [], specs: [{ label: 'Steel tonnage', value: '' }], images: [], featured: false, published: false, serviceIds: [], order, updatedAt: new Date().toISOString(), sample: false }
}

export default function PortfolioEditorPage() {
  const { id = 'new' } = useParams()
  const navigate = useNavigate()
  const portfolio = useContent((s) => s.portfolio)
  const services = useContent((s) => s.services)
  const industries = useContent((s) => s.industries)
  const upsert = useContent((s) => s.upsertProject)
  const removeProject = useContent((s) => s.removeProject)
  const stored = portfolio.find((p) => p.id === id)
  const [draft, setDraft] = React.useState<PortfolioProject | null>(() => stored ?? (id === 'new' ? blank(portfolio.length + 1) : null))
  const [dirty, setDirty] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [slugTouched, setSlugTouched] = React.useState(!!stored)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const guard = useUnsavedGuard(dirty)
  useAdminTitle(stored ? `Edit ${stored.title}` : 'New portfolio project')
  if (!draft) return <AdminNotFound />

  const categories = Array.from(new Set(['Structural Steel', 'Industrial Fabrication', 'MS & SS Fabrication', 'Custom Fabrication', 'CNC Cutting & Bending', 'Infrastructure', ...portfolio.map((p) => p.category)]))
  const patch = (p: Partial<PortfolioProject>) => {
    setDraft((d) => (d ? { ...d, ...p, ...(p.title !== undefined && !slugTouched ? { slug: slugify(p.title) } : {}) } : d))
    setDirty(true)
  }

  const save = () => {
    const e: Record<string, string> = {}
    if (draft.title.trim().length < 3) e.title = 'Give the project a title'
    if (!draft.slug) e.slug = 'Add a URL slug'
    else if (portfolio.some((p) => p.slug === draft.slug && p.id !== draft.id)) e.slug = 'Another project already uses this URL'
    if (!draft.location.trim()) e.location = 'Add the project location'
    if (draft.summary.trim().length < 20) e.summary = 'Write a short summary (at least 20 characters)'
    if (draft.published && draft.images.length === 0) e.images = 'Published projects need at least one image'
    setErrors(e)
    if (Object.keys(e).length) return toast.error('Please fix the highlighted fields', { description: Object.values(e)[0] })
    upsert({ ...draft, scope: draft.scope.filter(Boolean), specs: draft.specs.filter((s) => s.label && s.value) })
    setDirty(false)
    guard.release()
    toast.success(draft.published ? 'Saved — live on the website' : 'Saved as unpublished', { action: draft.published ? { label: 'View', onClick: () => window.open(`/projects/${draft.slug}`, '_blank') } : undefined })
    if (!stored) navigate(`/admin/portfolio/${draft.id}`, { replace: true })
  }

  return (
    <>
      <PageHeader
        back={{ to: '/admin/portfolio', label: 'Portfolio' }}
        title={stored ? draft.title || 'Untitled project' : 'New portfolio project'}
        meta={
          <>
            <Badge tone={draft.published ? 'success' : 'neutral'} size="sm" dot>
              {draft.published ? 'Published' : 'Unpublished'}
            </Badge>
            {draft.featured && (
              <Badge tone="accent" size="sm">
                Featured on homepage
              </Badge>
            )}
            {dirty && (
              <Badge tone="warning" size="sm" dot>
                Unsaved changes
              </Badge>
            )}
          </>
        }
        actions={
          <>
            {stored?.published && (
              <Button asChild variant="outline">
                <a href={`/projects/${stored.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink /> Open on website
                </a>
              </Button>
            )}
            {stored && (
              <Button variant="ghost" size="icon" aria-label="Delete project" onClick={() => setDeleteOpen(true)}>
                <Trash2 />
              </Button>
            )}
            <Button onClick={save}>
              <Save /> Save project
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid content-start gap-4 xl:col-span-8">
          <Card>
            <CardHeader title="Basics" />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Project title" required error={errors.title} className="sm:col-span-2">
                <Input value={draft.title} onChange={(e) => patch({ title: e.target.value })} placeholder="e.g. Pre-engineered Warehouse" />
              </Field>
              <Field label="URL slug" required error={errors.slug} hint={`qualityfabrications.in/projects/${draft.slug || '…'}`} className="sm:col-span-2">
                <Input
                  value={draft.slug}
                  onChange={(e) => {
                    setSlugTouched(true)
                    patch({ slug: slugify(e.target.value) })
                  }}
                />
              </Field>
              <Field label="Category" required>
                <NativeSelect value={draft.category} onChange={(e) => patch({ category: e.target.value })}>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Industry" optional>
                <NativeSelect value={draft.industryId ?? ''} onChange={(e) => patch({ industryId: e.target.value || undefined })}>
                  <option value="">Not set</option>
                  {industries.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Location" required error={errors.location}>
                <Input value={draft.location} onChange={(e) => patch({ location: e.target.value })} placeholder="City, State" />
              </Field>
              <Field label="Year">
                <Input inputMode="numeric" maxLength={4} value={draft.year} onChange={(e) => patch({ year: e.target.value.replace(/\D/g, '') })} />
              </Field>
              <Field label="Client (as shown publicly)" hint="Use a description such as “Food processing plant” if the client prefers confidentiality." className="sm:col-span-2">
                <Input value={draft.client} onChange={(e) => patch({ client: e.target.value })} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Story" />
            <CardContent className="grid gap-4">
              <Field label="Short description" required error={errors.summary} hint={`${draft.summary.length}/160 · shown on project cards`}>
                <Textarea rows={2} maxLength={160} value={draft.summary} onChange={(e) => patch({ summary: e.target.value })} />
              </Field>
              <Field label="Full description" hint="The brief, constraints and how the job was delivered.">
                <Textarea rows={6} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
              </Field>
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Scope of work</p>
                <StringListEditor value={draft.scope} onChange={(scope) => patch({ scope })} placeholder="e.g. Shop drawings and erection drawings" addLabel="Add scope item" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Materials & technical specifications" />
            <CardContent className="grid gap-6">
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Materials used</p>
                <TagInput label="Add material" value={draft.materials} onChange={(materials) => patch({ materials })} placeholder="e.g. IS 2062 E350 plates" />
              </div>
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Technical specifications</p>
                <KeyValueEditor value={draft.specs} onChange={(specs) => patch({ specs })} keyLabel="Specification" valueLabel="Value" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Images" description="Upload several photographs. The first one is used as the cover." />
            <CardContent>
              {errors.images && <p className="mb-3 text-[13px] font-medium text-danger">{errors.images}</p>}
              <ImageManager images={draft.images} onChange={(images) => patch({ images })} />
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4 xl:col-span-4">
          <Card>
            <CardHeader title="Visibility" />
            <CardContent className="grid gap-4">
              <label className="flex items-start justify-between gap-4">
                <span>
                  <span className="block text-[13.5px] font-semibold">Published</span>
                  <span className="text-xs text-muted-foreground">Visible on /projects and in search results.</span>
                </span>
                <Switch checked={draft.published} onCheckedChange={(v) => patch({ published: v, featured: v ? draft.featured : false })} />
              </label>
              <label className="flex items-start justify-between gap-4">
                <span>
                  <span className="block text-[13.5px] font-semibold">Featured</span>
                  <span className="text-xs text-muted-foreground">Shown in “Selected work” on the homepage.</span>
                </span>
                <Switch checked={draft.featured} disabled={!draft.published} onCheckedChange={(v) => patch({ featured: v })} />
              </label>
              <div className="grid gap-2 border-t border-border pt-4">
                <p className="text-[13px] font-semibold">Related services</p>
                {services.map((s) => (
                  <label key={s.id} className="flex items-center gap-2.5 text-[13px]">
                    <Checkbox checked={draft.serviceIds.includes(s.id)} onCheckedChange={(v) => patch({ serviceIds: v ? [...draft.serviceIds, s.id] : draft.serviceIds.filter((x) => x !== s.id) })} />
                    {s.title}
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="xl:sticky xl:top-20">
            <CardHeader title="Website preview" description="How the card appears on the site" />
            <CardContent>
              <div className="rounded-md bg-[#f5f3ef] p-4 text-[#0b0c0e]">
                <div className="relative overflow-hidden">
                  <Img src={draft.images[0] ?? 'factory-hall'} alt="" sizes="360px" wrapperClassName="aspect-[4/3]" />
                  <span className="absolute top-3 left-3 bg-[#f5f3ef]/92 px-2 py-1 font-display text-[9.5px] font-medium tracking-[0.14em] uppercase">{draft.category}</span>
                </div>
                <p className="mt-4 font-display text-[10px] tracking-[0.16em] text-[#6b675f] uppercase">
                  {draft.location || 'Location'} · {draft.year}
                </p>
                <p className="mt-1.5 font-display text-[20px] leading-tight font-medium tracking-tight">{draft.title || 'Project title'}</p>
                <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#6b675f]">{draft.summary || 'Short description of the project.'}</p>
                <p className="mt-2 inline-flex items-center gap-1.5 font-display text-[10.5px] font-medium tracking-[0.12em] text-[#b4541c] uppercase">
                  View project <ArrowUpRight className="size-3.5" />
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this project?"
        description="It will be removed from the website and the portfolio."
        confirmLabel="Delete project"
        onConfirm={() => {
          guard.release()
          removeProject(draft.id)
          toast.success('Project deleted')
          navigate('/admin/portfolio')
        }}
      />
      {guard.dialog}
    </>
  )
}
