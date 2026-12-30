import * as React from 'react'
import { toast } from 'sonner'
import { Pencil, Plus, Quote, Star, Trash2 } from 'lucide-react'
import type { Testimonial } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Checkbox, Switch } from '@/components/ui/controls'
import { Avatar, Card } from '@/components/ui/surface'
import { useAdminTitle } from '@/lib/seo'
import { cn, uid } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { DemoNote, PageHeader } from '../components/bits'

function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <div className="flex gap-0.5" role={onChange ? 'radiogroup' : undefined} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="rounded p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
            <Star className={cn('size-5', n <= value ? 'fill-primary text-primary' : 'text-border-strong')} />
          </button>
        ) : (
          <Star key={n} className={cn('size-3.5', n <= value ? 'fill-primary text-primary' : 'text-border-strong')} aria-hidden />
        ),
      )}
    </div>
  )
}

export default function TestimonialsPage() {
  useAdminTitle('Testimonials')
  const testimonials = useContent((s) => s.testimonials)
  const upsert = useContent((s) => s.upsertTestimonial)
  const patch = useContent((s) => s.patchTestimonial)
  const remove = useContent((s) => s.removeTestimonial)
  const [editing, setEditing] = React.useState<Testimonial | null>(null)
  const [deleteId, setDeleteId] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string>()

  return (
    <>
      <PageHeader
        title="Testimonials"
        description="Client quotes for the homepage carousel. Only published and featured quotes appear on the site."
        actions={
          <Button onClick={() => { setError(undefined); setEditing({ id: uid('t'), quote: '', name: '', role: '', company: '', location: '', rating: 5, published: false, featured: false, sample: false, createdAt: new Date().toISOString() }) }}>
            <Plus /> Add testimonial
          </Button>
        }
      />
      <DemoNote className="mb-4">The quotes shipped with the prototype are samples and are labelled as such on the website. Replace them with real, approved client feedback and untick “Sample”.</DemoNote>
      <ul className="grid gap-4 md:grid-cols-2">
        {testimonials.map((t) => (
          <li key={t.id}>
            <Card className="flex h-full flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <Quote className="size-6 text-primary" strokeWidth={1.5} aria-hidden />
                <div className="flex flex-wrap justify-end gap-1.5">
                  {t.sample && <Badge tone="warning" size="sm">Sample</Badge>}
                  {t.featured && t.published && <Badge tone="accent" size="sm">On homepage</Badge>}
                  {!t.published && <Badge tone="muted" size="sm">Unpublished</Badge>}
                </div>
              </div>
              <blockquote className="mt-3 flex-1 text-[14.5px] leading-relaxed">“{t.quote}”</blockquote>
              <div className="mt-4 flex items-center gap-3">
                <Avatar name={t.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{t.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t.role}, {t.company} · {t.location}
                  </p>
                </div>
                <Stars value={t.rating} />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] font-semibold">
                  <label className="flex items-center gap-2">
                    <Switch checked={t.published} onCheckedChange={(v) => { patch(t.id, { published: v }); toast.success(v ? 'Published' : 'Unpublished') }} /> Published
                  </label>
                  <label className={cn('flex items-center gap-2', !t.published && 'opacity-50')}>
                    <Switch checked={t.featured} disabled={!t.published} onCheckedChange={(v) => patch(t.id, { featured: v })} /> Homepage
                  </label>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => { setError(undefined); setEditing(t) }}>
                    <Pencil /> Edit
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete testimonial" onClick={() => setDeleteId(t.id)} className="hover:text-danger">
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent size="lg">
          {editing && (
            <>
              <DialogHeader>
                <DialogTitle>{testimonials.some((t) => t.id === editing.id) ? 'Edit testimonial' : 'New testimonial'}</DialogTitle>
                <DialogDescription>Only publish quotes the client has approved in writing.</DialogDescription>
              </DialogHeader>
              <DialogBody className="grid gap-4 sm:grid-cols-2">
                <Field label="Quote" required error={error} className="sm:col-span-2">
                  <Textarea rows={4} value={editing.quote} onChange={(e) => setEditing({ ...editing, quote: e.target.value })} />
                </Field>
                <Field label="Name">
                  <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </Field>
                <Field label="Role">
                  <Input value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })} />
                </Field>
                <Field label="Company">
                  <Input value={editing.company} onChange={(e) => setEditing({ ...editing, company: e.target.value })} />
                </Field>
                <Field label="Location">
                  <Input value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} />
                </Field>
                <div className="grid gap-2">
                  <p className="text-[13px] font-semibold">Rating</p>
                  <Stars value={editing.rating} onChange={(rating) => setEditing({ ...editing, rating })} />
                </div>
                <label className="flex items-center gap-2.5 self-end text-[13px] font-semibold">
                  <Checkbox checked={editing.sample} onCheckedChange={(v) => setEditing({ ...editing, sample: !!v })} /> Sample content (labelled on the website)
                </label>
              </DialogBody>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    if (editing.quote.trim().length < 20 || !editing.name.trim()) return setError('Add the quote (20+ characters) and the person’s name')
                    upsert(editing)
                    setEditing(null)
                    toast.success('Testimonial saved')
                  }}
                >
                  Save
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete testimonial?"
        description="It will be removed from the website."
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteId) remove(deleteId)
          setDeleteId(null)
          toast.success('Testimonial deleted')
        }}
      />
    </>
  )
}
