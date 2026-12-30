import * as React from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Service } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/controls'
import { Img } from '@/components/media/img'
import { Card } from '@/components/ui/surface'
import { Tooltip } from '@/components/ui/menu'
import { useAdminTitle } from '@/lib/seo'
import { slugify, uid } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { DemoNote, PageHeader } from '../components/bits'
import { ImageManager, KeyValueEditor, StringListEditor } from '../components/editors'

function ServiceSheet({ service, open, onOpenChange }: { service: Service | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const upsert = useContent((s) => s.upsertService)
  const all = useContent((s) => s.services)
  const [draft, setDraft] = React.useState<Service | null>(service)
  const [error, setError] = React.useState<string>()
  React.useEffect(() => {
    setDraft(service)
    setError(undefined)
  }, [service, open])
  if (!draft) return null
  const patch = (p: Partial<Service>) => setDraft((d) => (d ? { ...d, ...p } : d))
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(100vw,40rem)]" aria-describedby={undefined}>
        <div className="border-b border-border px-5 py-4 pr-14">
          <h2 className="font-display text-lg font-semibold tracking-tight">{all.some((s) => s.id === draft.id) ? `Edit ${draft.title || 'service'}` : 'New service'}</h2>
          <p className="text-[13px] text-muted-foreground">Shown on the homepage, the services page and its own detail page.</p>
        </div>
        <div className="thin-scrollbar grid min-h-0 flex-1 content-start gap-5 overflow-y-auto px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required error={error} className="sm:col-span-2">
              <Input value={draft.title} onChange={(e) => patch({ title: e.target.value, slug: all.some((s) => s.id === draft.id) ? draft.slug : slugify(e.target.value) })} />
            </Field>
            <Field label="Short title" hint="Used in compact lists.">
              <Input value={draft.shortTitle} onChange={(e) => patch({ shortTitle: e.target.value })} />
            </Field>
            <Field label="URL slug" hint={`/services/${draft.slug}`}>
              <Input value={draft.slug} onChange={(e) => patch({ slug: slugify(e.target.value) })} />
            </Field>
          </div>
          <Field label="Summary" hint="One or two sentences.">
            <Textarea rows={2} value={draft.summary} onChange={(e) => patch({ summary: e.target.value })} />
          </Field>
          <Field label="Description">
            <Textarea rows={5} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
          </Field>
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold">Main image & gallery</p>
            <ImageManager images={[draft.image, ...draft.gallery].filter(Boolean)} onChange={(imgs) => patch({ image: imgs[0] ?? '', gallery: imgs.slice(1) })} max={6} />
          </div>
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold">Capabilities (what we deliver)</p>
            <StringListEditor value={draft.capabilities} onChange={(capabilities) => patch({ capabilities })} addLabel="Add capability" />
          </div>
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold">Typical specifications</p>
            <KeyValueEditor value={draft.specs} onChange={(specs) => patch({ specs })} />
          </div>
          <div className="grid gap-2">
            <p className="text-[13px] font-semibold">FAQs</p>
            {draft.faqs.map((f, i) => (
              <div key={i} className="grid gap-2 rounded-md border border-border p-3">
                <Input aria-label={`Question ${i + 1}`} value={f.q} placeholder="Question" onChange={(e) => patch({ faqs: draft.faqs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
                <Textarea aria-label={`Answer ${i + 1}`} rows={2} value={f.a} placeholder="Answer" onChange={(e) => patch({ faqs: draft.faqs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
                <Button variant="ghost" size="xs" className="justify-self-end hover:text-danger" onClick={() => patch({ faqs: draft.faqs.filter((_, j) => j !== i) })}>
                  <Trash2 /> Remove
                </Button>
              </div>
            ))}
            <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => patch({ faqs: [...draft.faqs, { q: '', a: '' }] })}>
              <Plus /> Add FAQ
            </Button>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-muted/50 px-5 py-3.5">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (draft.title.trim().length < 3) return setError('Enter a service title')
              upsert({ ...draft, shortTitle: draft.shortTitle || draft.title, capabilities: draft.capabilities.filter(Boolean), specs: draft.specs.filter((s) => s.label && s.value) })
              toast.success(`${draft.title} saved`)
              onOpenChange(false)
            }}
          >
            Save service
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export default function ServicesAdminPage() {
  useAdminTitle('Services')
  const services = useContent((s) => s.services)
  const upsert = useContent((s) => s.upsertService)
  const move = useContent((s) => s.moveService)
  const remove = useContent((s) => s.removeService)
  const [editing, setEditing] = React.useState<Service | null>(null)
  const [deleteId, setDeleteId] = React.useState<string | null>(null)
  const sorted = [...services].sort((a, b) => a.order - b.order)

  return (
    <>
      <PageHeader
        title="Services"
        description="The fabrication services listed across the website, in display order."
        actions={
          <>
            <Button asChild variant="outline">
              <a href="/services" target="_blank" rel="noreferrer">
                <ExternalLink /> View on website
              </a>
            </Button>
            <Button onClick={() => setEditing({ id: uid('svc'), slug: '', title: '', shortTitle: '', summary: '', description: '', image: 'factory-hall', gallery: [], capabilities: [''], specs: [], industries: [], faqs: [], visible: false, order: services.length + 1 })}>
              <Plus /> Add service
            </Button>
          </>
        }
      />
      <DemoNote className="mb-4">Specifications such as cutting capacity and crane tonnage are illustrative placeholders. Confirm them against your actual equipment before launch.</DemoNote>
      <Card>
        <ul className="divide-y divide-border">
          {sorted.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap sm:px-5">
              <div className="flex flex-col gap-0.5">
                <Tooltip content="Move up">
                  <Button variant="subtle" size="icon-xs" disabled={i === 0} onClick={() => move(s.id, -1)} aria-label={`Move ${s.title} up`}>
                    <ArrowUp />
                  </Button>
                </Tooltip>
                <Tooltip content="Move down">
                  <Button variant="subtle" size="icon-xs" disabled={i === sorted.length - 1} onClick={() => move(s.id, 1)} aria-label={`Move ${s.title} down`}>
                    <ArrowDown />
                  </Button>
                </Tooltip>
              </div>
              <Img src={s.image} alt="" sizes="96px" wrapperClassName="aspect-[4/3] w-24 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 basis-60">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  <p className="font-semibold">{s.title || 'Untitled service'}</p>
                  {!s.visible && (
                    <Badge tone="muted" size="sm">
                      Hidden
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{s.summary}</p>
                <p className="mt-1 text-xs text-subtle-foreground">
                  {s.capabilities.length} capabilities · {s.specs.length} specs · {s.gallery.length + 1} images
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-[13px] font-semibold">
                  <Switch
                    checked={s.visible}
                    onCheckedChange={(v) => {
                      upsert({ ...s, visible: v })
                      toast.success(v ? `${s.title} is visible on the website` : `${s.title} hidden`)
                    }}
                  />
                  Visible
                </label>
                <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                  <Pencil /> Edit
                </Button>
                <Button variant="subtle" size="icon-sm" onClick={() => setDeleteId(s.id)} aria-label={`Delete ${s.title}`} className="hover:text-danger">
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <ServiceSheet service={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete this service?"
        description="Its page will be removed from the website. Portfolio projects linked to it are kept."
        confirmLabel="Delete service"
        onConfirm={() => {
          if (deleteId) remove(deleteId)
          setDeleteId(null)
          toast.success('Service deleted')
        }}
      />
    </>
  )
}
