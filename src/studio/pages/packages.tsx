import * as React from 'react'
import { Link } from 'react-router'
import { Archive, ArchiveRestore, Check, Copy, Package, Pencil } from 'lucide-react'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox, Segmented } from '@/components/ui/controls'
import { Sheet, SheetContent } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { DemoNote, Money, PageHeader } from '@/admin/components/bits'
import { DataTable, type Column } from '@/admin/components/data-table'
import { StringListEditor } from '@/admin/components/editors'
import { useClientLookup, useCurrentUser } from '@/admin/lib/session'
import { relativeTime } from '@/lib/dates'
import { invoiceStatusMeta, quotationStatusMeta } from '@/lib/status'
import { useAdminTitle } from '@/lib/seo'
import { orderTotals } from '../commerce'
import { NumberInput } from '../components/fields'
import { StudioGate } from '../components/ui'
import { useCommercialIndex, useRun, useStudioAccess } from '../hooks'
import { VIEW_KEYS, SHEET_SIZES } from '../model/types'
import { VIEW_LABELS } from '../model/views'
import { useStudio } from '../store/studio-store'
import type { DrawingOrder, DrawingPackage } from '../types'

const TIER: Record<DrawingPackage['tier'], string> = { concept: 'Concept', standard: 'Standard', premium: 'Premium', custom: 'Custom' }

export default function PackagesPage() {
  useAdminTitle('Drawing packages & pricing')
  return (
    <StudioGate>
      <Packages />
    </StudioGate>
  )
}

function Packages() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const allPackages = useStudio((s) => s.packages)
  const packages = React.useMemo(() => [...allPackages].sort((a, b) => a.order - b.order), [allPackages])
  const orders = useStudio((s) => s.orders)
  const projects = useStudio((s) => s.projects)
  const clients = useClientLookup()
  const index = useCommercialIndex()
  const [editing, setEditing] = React.useState<DrawingPackage | null>(null)
  const columns: Column<DrawingOrder>[] = [
    { id: 'project', header: 'Project', sort: (o) => projects.find((p) => p.id === o.projectId)?.number ?? '', cell: (o) => { const p = projects.find((x) => x.id === o.projectId); return p ? <Link to={`/admin/studio/projects/${p.id}?tab=commercial`} className="font-semibold hover:underline">{p.number}<span className="block text-xs font-normal text-muted-foreground">{p.title}</span></Link> : '—' } },
    { id: 'package', header: 'Package', cell: (o) => <span>{o.packageName}{o.rush && <Badge size="sm" tone="warning" className="ml-1.5">Rush</Badge>}</span> },
    { id: 'total', header: 'Total', align: 'right', sort: (o) => orderTotals(o, clients.get(projects.find((p) => p.id === o.projectId)?.clientId ?? '')).grandTotal, cell: (o) => <Money value={orderTotals(o, clients.get(projects.find((p) => p.id === o.projectId)?.clientId ?? '')).grandTotal} /> },
    { id: 'status', header: 'Status', cell: (o) => { const cs = index(o.projectId); return o.status === 'cancelled' ? <Badge size="sm" tone="muted">Cancelled</Badge> : cs.order?.id !== o.id ? <Badge size="sm" tone="muted">Superseded</Badge> : cs.invoice ? <StatusBadge meta={invoiceStatusMeta[cs.invoice.status]} size="sm" /> : cs.quotationStatus ? <StatusBadge meta={quotationStatusMeta[cs.quotationStatus]} size="sm" /> : <Badge size="sm" tone={o.status === 'approved' ? 'success' : 'muted'}>{o.status === 'approved' ? 'Approved proposal' : 'Draft'}</Badge> } },
    { id: 'updated', header: 'Updated', align: 'right', hideBelow: 'md', sort: (o) => o.updatedAt, cell: (o) => <span className="text-muted-foreground">{relativeTime(o.updatedAt)}</span> },
  ]
  return (
    <>
      <PageHeader title="Drawing packages & pricing" description="What each drawing package contains and what it costs. Orders turn into normal quotations and invoices; payments are recorded in Payments." />
      <DemoNote className="mb-5">The prices shipped with this prototype are examples. Set your own rates before quoting customers.</DemoNote>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {packages.map((p) => (
          <Card key={p.id} className={p.status === 'archived' ? 'opacity-60' : undefined}>
            <CardHeader eyebrow={TIER[p.tier]} title={p.name} description={p.description} action={p.status === 'archived' ? <Badge size="sm" tone="muted">Archived</Badge> : undefined} />
            <CardContent className="grid gap-3">
              <p className="font-display text-2xl font-semibold tabular-nums">{p.pricing.mode === 'fixed' ? <Money value={p.pricing.price} /> : 'Custom price'}<span className="ml-1 text-xs font-normal text-muted-foreground">+ {p.pricing.taxPct}% GST</span></p>
              <ul className="grid gap-1.5 text-[13px]">
                {p.contents.map((c) => <li key={c} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{c}</li>)}
              </ul>
              <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-[12.5px]">
                <div><dt className="text-muted-foreground">Revisions included</dt><dd className="font-semibold">{p.includedRevisions}</dd></div>
                <div><dt className="text-muted-foreground">Extra revision</dt><dd className="font-semibold"><Money value={p.pricing.revisionCharge} /></dd></div>
                <div><dt className="text-muted-foreground">Rush charge</dt><dd className="font-semibold">{p.pricing.rushPct}%</dd></div>
                <div><dt className="text-muted-foreground">Quote validity</dt><dd className="font-semibold">{p.pricing.validityDays} days</dd></div>
                <div className="col-span-2"><dt className="text-muted-foreground">Views</dt><dd>{p.views.map((v) => VIEW_LABELS[v]).join(', ')}</dd></div>
              </dl>
              {access.can('packages.edit') && (
                <div className="flex gap-1 pt-1">
                  <Button size="sm" variant="outline" onClick={() => setEditing(structuredClone(p))}><Pencil /> Edit</Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Duplicate ${p.name}`} onClick={() => run(() => useStudio.getState().duplicatePackage(p.id, user.id), 'Duplicated')}><Copy /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label={p.status === 'active' ? `Archive ${p.name}` : `Restore ${p.name}`} onClick={() => run(() => useStudio.getState().setPackageStatus(p.id, p.status === 'active' ? 'archived' : 'active', user.id))}>{p.status === 'active' ? <Archive /> : <ArchiveRestore />}</Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardHeader title="Drawing orders" description="Every package ordered for a drawing project, with its live quotation or invoice status." />
        <DataTable rows={orders} columns={columns} rowKey={(o) => o.id} initialSort={{ id: 'updated', dir: 'desc' }} caption="Drawing orders" empty={{ icon: <Package />, title: 'No drawing orders yet', description: 'Create one from a project’s Pricing & payment tab.' }} />
      </Card>
      {editing && <PackageSheet pkg={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function PackageSheet({ pkg, onClose }: { pkg: DrawingPackage; onClose: () => void }) {
  const user = useCurrentUser()
  const run = useRun()
  const [p, setP] = React.useState(pkg)
  const price = (patch: Partial<DrawingPackage['pricing']>) => setP({ ...p, pricing: { ...p.pricing, ...patch } })
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <div className="border-b border-border px-5 py-4 pr-12"><h2 className="font-display text-lg font-semibold">Edit package</h2></div>
        <div className="thin-scrollbar grid flex-1 content-start gap-4 overflow-y-auto p-5">
          <Field label="Name" required><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
          <Field label="Description"><Textarea rows={2} value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} /></Field>
          <Field label="Contents"><StringListEditor value={p.contents} onChange={(v) => setP({ ...p, contents: v })} placeholder="What the customer receives" /></Field>
          <Field label="Pricing"><Segmented ariaLabel="Pricing mode" value={p.pricing.mode} onValueChange={(v) => price({ mode: v })} options={[{ value: 'fixed', label: 'Fixed price' }, { value: 'custom', label: 'Custom per project' }]} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {p.pricing.mode === 'fixed' && <Field label="Price (excl. GST)"><NumberInput unit="₹" value={p.pricing.price} min={0} max={1e8} onCommit={(v) => price({ price: v })} /></Field>}
            <Field label="Extra revision charge"><NumberInput unit="₹" value={p.pricing.revisionCharge} min={0} max={1e7} onCommit={(v) => price({ revisionCharge: v })} /></Field>
            <Field label="Rush surcharge"><NumberInput unit="%" value={p.pricing.rushPct} min={0} max={200} onCommit={(v) => price({ rushPct: v })} /></Field>
            <Field label="GST rate"><NativeSelect value={p.pricing.taxPct} onChange={(e) => price({ taxPct: Number(e.target.value) })}>{[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}</NativeSelect></Field>
            <Field label="Quotation validity"><NumberInput unit="" integer value={p.pricing.validityDays} min={1} max={365} onCommit={(v) => price({ validityDays: v })} /></Field>
            <Field label="Revisions included"><NumberInput unit="" integer value={p.includedRevisions} min={0} max={20} onCommit={(v) => setP({ ...p, includedRevisions: v })} /></Field>
            <Field label="Sheet size"><NativeSelect value={p.sheetSize} onChange={(e) => setP({ ...p, sheetSize: e.target.value as DrawingPackage['sheetSize'] })}>{SHEET_SIZES.map((s) => <option key={s}>{s}</option>)}</NativeSelect></Field>
            <Field label="Isometric illustrations"><NumberInput unit="" integer value={p.illustrations} min={0} max={4} onCommit={(v) => setP({ ...p, illustrations: v })} /></Field>
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-[13px] font-semibold">Views on the sheets</legend>
            <div className="grid grid-cols-2 gap-2">
              {VIEW_KEYS.map((v) => <label key={v} className="flex items-center gap-2 text-[13px]"><Checkbox checked={p.views.includes(v)} onCheckedChange={(c) => setP({ ...p, views: c ? [...p.views, v] : p.views.filter((x) => x !== v) })} /> {VIEW_LABELS[v]}</label>)}
            </div>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-[13px] font-semibold">Deliverable files</legend>
            {([['pdf', 'Vector PDF'], ['dxf', 'DXF views'], ['images', 'Sheet images'], ['model', '3D model files']] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2 text-[13px]"><Checkbox checked={p.deliverables[k]} onCheckedChange={(c) => setP({ ...p, deliverables: { ...p.deliverables, [k]: !!c } })} /> {l}</label>)}
          </fieldset>
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!p.name.trim() || !p.views.length} onClick={() => run(() => useStudio.getState().savePackage(p, user.id), 'Package saved').ok && onClose()}>Save package</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

