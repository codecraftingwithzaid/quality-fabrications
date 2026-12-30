import * as React from 'react'
import { toast } from 'sonner'
import { Check, Database, ImageUp, RotateCcw, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Card, CardContent, CardHeader, Table, TBody, TD, TH, THead, TR } from '@/components/ui/surface'
import { DemoNote, PageHeader } from '@/admin/components/bits'
import { StringListEditor } from '@/admin/components/editors'
import { useCurrentUser } from '@/admin/lib/session'
import { formatDate, todayKey } from '@/lib/dates'
import { roleMeta } from '@/lib/status'
import { useAdminTitle } from '@/lib/seo'
import { formatBytes } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { CAPABILITIES, CAPABILITY_LABELS, CAPABILITY_LIST, defaultStudioRole, roleLabel, STUDIO_ROLE_META, studioRoleOf } from '../access'
import { NumberInput } from '../components/fields'
import { StudioGate } from '../components/ui'
import { useRun, useStudioAccess } from '../hooks'
import { defaultStructure, newModel } from '../model/defaults'
import { generate } from '../model/generate'
import { DISPLAY_UNITS, scaleLabel, STANDARD_SCALES } from '../model/units'
import { SHEET_SIZES } from '../model/types'
import { toSvg } from '../sheets/display'
import { buildSheet } from '../sheets/layout'
import { downloadBlob, storageEstimate } from '../store/model-db'
import { useStudio } from '../store/studio-store'
import { STUDIO_ROLES, type StudioRole, type StudioSettings } from '../types'

export default function StudioSettingsPage() {
  useAdminTitle('Studio settings')
  return (
    <StudioGate>
      <Settings />
    </StudioGate>
  )
}

function Settings() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const stored = useStudio((s) => s.settings)
  const [s, setS] = React.useState(stored)
  const [tab, setTab] = React.useState(() => new URLSearchParams(location.search).get('tab') ?? 'general')
  React.useEffect(() => setS(stored), [stored])
  const dirty = JSON.stringify({ ...s, access: undefined }) !== JSON.stringify({ ...stored, access: undefined })
  const canEdit = access.can('settings.edit')
  const patch = <K extends keyof StudioSettings>(k: K, v: Partial<StudioSettings[K]>) => setS((x) => ({ ...x, [k]: typeof v === 'object' && !Array.isArray(v) ? { ...(x[k] as object), ...v } : v }))
  const save = () => run(() => useStudio.getState().updateSettings({ ...s, access: stored.access }, user.id), 'Studio settings saved')
  return (
    <>
      <PageHeader title="Studio settings" description="Numbering, document branding, watermark policy, company design rules, delivery rules and Studio roles." actions={canEdit && <><Button variant="outline" disabled={!dirty} onClick={() => setS(stored)}>Discard</Button><Button disabled={!dirty} onClick={save}>Save settings</Button></>} />
      {!canEdit && <DemoNote className="mb-5">Only Studio Administrators can change these settings. You are viewing them read-only.</DemoNote>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-5 flex w-full justify-start overflow-x-auto no-scrollbar sm:w-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="titleblock">Title block</TabsTrigger>
          <TabsTrigger value="watermark">Watermark</TabsTrigger>
          <TabsTrigger value="rules">Design rules</TabsTrigger>
          <TabsTrigger value="delivery">Delivery</TabsTrigger>
          <TabsTrigger value="access">Access</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>
        <fieldset disabled={!canEdit} className="contents">
          <TabsContent value="general">
            <Card>
              <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 xl:grid-cols-3">
                <Field label="Project number prefix" hint={`Next number looks like ${s.numberPrefix}/26-27/0003`}><Input value={s.numberPrefix} onChange={(e) => patch('numberPrefix', e.target.value.toUpperCase() as never)} maxLength={16} /></Field>
                <Field label="Revision labels"><Segmented ariaLabel="Revision labels" value={s.revisionScheme} onValueChange={(v) => setS({ ...s, revisionScheme: v })} options={[{ value: 'letters', label: 'A, B, C' }, { value: 'numbers', label: 'R0, R1, R2' }]} /></Field>
                <Field label="Default display units"><NativeSelect value={s.defaultUnits} onChange={(e) => setS({ ...s, defaultUnits: e.target.value as StudioSettings['defaultUnits'] })}>{DISPLAY_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}</NativeSelect></Field>
                <Field label="Default sheet size"><NativeSelect value={s.defaultSheetSize} onChange={(e) => setS({ ...s, defaultSheetSize: e.target.value as StudioSettings['defaultSheetSize'] })}>{SHEET_SIZES.map((x) => <option key={x}>{x}</option>)}</NativeSelect></Field>
                <Field label="Default drawing scale"><NativeSelect value={s.defaultScale} onChange={(e) => setS({ ...s, defaultScale: Number(e.target.value) })}>{STANDARD_SCALES.filter((x) => x >= 20).map((x) => <option key={x} value={x}>{scaleLabel(x)}</option>)}</NativeSelect></Field>
                <Field label="SAC / HSN code for drawing services" hint="Printed on quotation and invoice lines."><Input value={s.sacCode} onChange={(e) => setS({ ...s, sacCode: e.target.value })} placeholder="Enter your SAC code" /></Field>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="titleblock">
            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader title="Branding" description="Title blocks use the company profile from Company Settings (name, address, GSTIN)." />
                <CardContent className="grid gap-4">
                  <label className="flex items-center justify-between text-[13px] font-medium">Show logo in title blocks<Switch checked={s.titleBlock.showLogo} onCheckedChange={(v) => patch('titleBlock', { showLogo: v })} /></label>
                  <LogoField value={s.titleBlock.logo} onChange={(logo, px) => patch('titleBlock', { logo, logoPx: px })} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader title="General notes" description="Printed on every drawing set. Keep the conceptual-design disclaimer." />
                <CardContent><StringListEditor value={s.titleBlock.notes} onChange={(v) => patch('titleBlock', { notes: v })} addLabel="Add note" multiline /></CardContent>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value="watermark">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
              <Card>
                <CardHeader title="Watermark" description="Added to the drawing content during generation (PDF, SVG, PNG, DXF), not as a screen overlay." />
                <CardContent className="grid gap-4">
                  <Field label="Text lines"><StringListEditor value={s.watermark.lines} onChange={(v) => patch('watermark', { lines: v })} addLabel="Add line" /></Field>
                  <Field label="Repetition"><Segmented ariaLabel="Repetition" value={s.watermark.mode} onValueChange={(v) => patch('watermark', { mode: v })} options={[{ value: 'tile', label: 'Tiled' }, { value: 'single', label: 'Single, centred' }]} /></Field>
                  <div className="grid grid-cols-3 gap-3">
                    <Field label="Opacity"><NumberInput unit="" value={s.watermark.opacity} min={0.04} max={0.6} step={0.02} decimals={2} onCommit={(v) => patch('watermark', { opacity: v })} /></Field>
                    <Field label="Angle"><NumberInput unit="°" value={s.watermark.angle} min={-90} max={90} step={5} onCommit={(v) => patch('watermark', { angle: v })} /></Field>
                    <Field label="Text size"><NumberInput unit="mm" value={s.watermark.size} min={3} max={30} onCommit={(v) => patch('watermark', { size: v })} /></Field>
                  </div>
                  <label className="flex items-center justify-between text-[13px] font-medium">Include logo<Switch checked={s.watermark.showLogo} onCheckedChange={(v) => patch('watermark', { showLogo: v })} /></label>
                  <Field label="Paid and approved deliverables" hint="Previews and anything unpaid or unapproved always carry the full watermark.">
                    <NativeSelect value={s.watermark.paidPolicy} onChange={(e) => patch('watermark', { paidPolicy: e.target.value as StudioSettings['watermark']['paidPolicy'] })}>
                      <option value="none">No watermark</option>
                      <option value="company">Small "Issued by" company line</option>
                      <option value="keep">Keep the full watermark</option>
                    </NativeSelect>
                  </Field>
                </CardContent>
              </Card>
              <WatermarkPreview settings={s} />
            </div>
          </TabsContent>
          <TabsContent value="rules">
            <Card>
              <CardHeader title="Company design rules" description="Configurable checks shown as warnings in Validate design. They are company preferences, not structural design codes." action={<Switch checked={s.rules.enabled} onCheckedChange={(v) => patch('rules', { enabled: v })} aria-label="Enable company rules" />} />
              <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Max bay spacing"><NumberInput unit="mm" value={s.rules.maxBaySpacing} min={1000} max={30000} onCommit={(v) => patch('rules', { maxBaySpacing: v })} /></Field>
                <Field label="Max purlin spacing"><NumberInput unit="mm" value={s.rules.maxPurlinSpacing} min={300} max={5000} onCommit={(v) => patch('rules', { maxPurlinSpacing: v })} /></Field>
                <Field label="Max girt spacing"><NumberInput unit="mm" value={s.rules.maxGirtSpacing} min={300} max={5000} onCommit={(v) => patch('rules', { maxGirtSpacing: v })} /></Field>
                <Field label="Max eave height"><NumberInput unit="mm" value={s.rules.maxEaveHeight} min={2000} max={60000} onCommit={(v) => patch('rules', { maxEaveHeight: v })} /></Field>
                <Field label="Max span"><NumberInput unit="mm" value={s.rules.maxSpan} min={3000} max={150000} onCommit={(v) => patch('rules', { maxSpan: v })} /></Field>
                <Field label="Min roof pitch"><NumberInput unit="°" value={s.rules.minPitch} min={0} max={45} step={0.5} onCommit={(v) => patch('rules', { minPitch: v })} /></Field>
                <Field label="Max roof pitch"><NumberInput unit="°" value={s.rules.maxPitch} min={1} max={60} step={0.5} onCommit={(v) => patch('rules', { maxPitch: v })} /></Field>
                <label className="flex items-center justify-between gap-3 self-end pb-2 text-[13px] font-medium">Reviewer must differ from author<Switch checked={s.rules.requireDifferentReviewer} onCheckedChange={(v) => patch('rules', { requireDifferentReviewer: v })} /></label>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="delivery">
            <Card>
              <CardHeader title="Release rules" description="Unwatermarked files are generated and released only when these conditions hold." />
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-3 text-[13px] font-medium">Require an approved revision<Switch checked={s.delivery.requireApproval} onCheckedChange={(v) => patch('delivery', { requireApproval: v })} /></label>
                <label className="flex items-center justify-between gap-3 text-[13px] font-medium">Require a fully paid invoice<Switch checked={s.delivery.requirePayment} onCheckedChange={(v) => patch('delivery', { requirePayment: v })} /></label>
                <label className="flex items-center justify-between gap-3 text-[13px] font-medium">Allow administrator override (with a logged reason)<Switch checked={s.delivery.allowOverride} onCheckedChange={(v) => patch('delivery', { allowOverride: v })} /></label>
                <Field label="Default download window"><NumberInput unit="" integer value={s.delivery.expiryDays} min={1} max={365} onCommit={(v) => patch('delivery', { expiryDays: v })} /></Field>
              </CardContent>
            </Card>
          </TabsContent>
        </fieldset>
        <TabsContent value="access">
          <AccessTab />
        </TabsContent>
        <TabsContent value="data">
          <DataTab />
        </TabsContent>
      </Tabs>
    </>
  )
}

function LogoField({ value, onChange }: { value?: string; onChange: (logo: string | undefined, px: [number, number] | undefined) => void }) {
  const ref = React.useRef<HTMLInputElement>(null)
  const pick = async (file: File) => {
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file')
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      await new Promise<void>((res, rej) => {
        img.onload = () => res()
        img.onerror = () => rej(new Error('The image could not be read'))
        img.src = url
      })
      const k = Math.min(1, 600 / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      const g = c.getContext('2d')!
      g.fillStyle = '#ffffff'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(img, 0, 0, c.width, c.height)
      onChange(c.toDataURL('image/jpeg', 0.9), [c.width, c.height])
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Logo upload failed')
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-3">
        <div className="grid size-16 place-items-center overflow-hidden rounded-md border border-border bg-white">{value ? <img src={value} alt="Uploaded logo" className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-muted-foreground">Brand mark</span>}</div>
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = '' }} />
        <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()}><ImageUp /> Upload logo</Button>
        {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(undefined, undefined)}><Trash2 /> Use brand mark</Button>}
      </div>
      <p className="text-xs text-muted-foreground">Without an upload, sheets use the current brand mark. Logos are stored as JPEG so they embed in PDFs.</p>
    </div>
  )
}

function WatermarkPreview({ settings }: { settings: StudioSettings }) {
  const company = useContent((c) => c.company)
  const svg = React.useMemo(() => {
    const model = newModel(defaultStructure())
    const gen = generate(model)
    const d = buildSheet(model.sheets[1] ?? model.sheets[0]!, 1, { model, gen, project: { number: `${settings.numberPrefix}/26-27/0000`, title: 'Watermark preview', customerNotes: '' }, clientName: 'Sample customer', company, settings, revision: { label: 'A', date: formatDate(todayKey()), approved: false, status: 'For review' }, revisions: [], preparedBy: 'Designer', reviewedBy: '', watermark: 'preview', materials: new Map(), issuedOn: formatDate(todayKey()) })
    return toSvg(d).replace(/^<\?xml[^>]*>\s*/, '')
  }, [settings, company])
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Preview" description="Sample A3 sheet generated with these settings." />
      <div className="bg-muted/60 p-4">
        <div className="bg-white shadow-card [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label="Watermark preview" dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
    </Card>
  )
}

function AccessTab() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const team = useBusiness((s) => s.team)
  const map = useStudio((s) => s.settings.access)
  const can = access.can('access.manage')
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader title="Studio roles" description="Each team member's Studio role. Defaults follow the business role from Team & Permissions; set a different role here." />
        <Table>
          <THead>
            <tr>
              <TH>Member</TH>
              <TH>Business role</TH>
              <TH>Studio role</TH>
            </tr>
          </THead>
          <TBody>
            {team.map((m) => {
              const role = studioRoleOf(m, map)
              const def = defaultStudioRole(m.role)
              return (
                <TR key={m.id}>
                  <TD><p className="font-semibold">{m.name}</p><p className="text-xs text-muted-foreground">{m.title}{m.status !== 'active' ? ` · ${m.status}` : ''}</p></TD>
                  <TD>{roleMeta[m.role].label}</TD>
                  <TD>
                    <div className="flex flex-wrap items-center gap-2">
                      <NativeSelect value={map[m.id] ?? 'default'} disabled={!can || m.status !== 'active'} onChange={(e) => run(() => useStudio.getState().setAccess(m.id, e.target.value === 'default' ? def : (e.target.value as StudioRole | 'none'), user.id), 'Studio role updated')} className="h-8 w-56 text-[13px]" aria-label={`Studio role for ${m.name}`}>
                        <option value="default">Default — {roleLabel(def)}</option>
                        {STUDIO_ROLES.map((r) => <option key={r} value={r}>{STUDIO_ROLE_META[r].label}</option>)}
                        <option value="none">No Studio access</option>
                      </NativeSelect>
                      {m.status !== 'active' && <Badge size="sm" tone="muted">Inactive — no access</Badge>}
                      {m.status === 'active' && role !== def && <Badge size="sm" tone="info">Custom</Badge>}
                    </div>
                  </TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      </Card>
      <Card>
        <CardHeader title="What each role can do" description="Enforced by the Studio pages and store actions in this app. Without a server this is not a security boundary." />
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr>
                <TH>Capability</TH>
                {STUDIO_ROLES.map((r) => <TH key={r} className="text-center">{STUDIO_ROLE_META[r].label}</TH>)}
              </tr>
            </THead>
            <TBody>
              {CAPABILITY_LIST.map((c) => (
                <TR key={c}>
                  <TD>{CAPABILITY_LABELS[c]}</TD>
                  {STUDIO_ROLES.map((r) => <TD key={r} className="text-center">{CAPABILITIES[r].includes(c) ? <Check className="mx-auto size-4 text-success" aria-label="Allowed" /> : <span className="text-subtle-foreground" aria-label="Not allowed">—</span>}</TD>)}
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </Card>
    </div>
  )
}

function DataTab() {
  const access = useStudioAccess()
  const user = useCurrentUser()
  const run = useRun()
  const state = useStudio()
  const [estimate, setEstimate] = React.useState<{ usage: number; quota: number } | null>(null)
  const [confirm, setConfirm] = React.useState(false)
  React.useEffect(() => void storageEstimate().then(setEstimate), [])
  const backup = () => {
    const data = { format: 'qf-studio-backup', exportedAt: new Date().toISOString(), projects: state.projects, templates: state.templates, components: state.components, materials: state.materials, packages: state.packages, orders: state.orders, deliverables: state.deliverables, revisions: state.revisions, reviews: state.reviews, versions: state.versions, activity: state.activity, settings: state.settings }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `studio-backup-${todayKey()}.json`)
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader title="Storage" description="Studio metadata lives in localStorage; models, revision snapshots and generated files live in IndexedDB." />
        <CardContent className="grid gap-2 text-[13px]">
          <p className="flex items-center gap-2"><Database className="size-4 text-muted-foreground" /> {estimate ? `${formatBytes(estimate.usage)} used of about ${formatBytes(estimate.quota)} available to this site` : 'Storage estimate not available in this browser'}</p>
          <p>{state.projects.length} projects · {state.revisions.length} revisions · {state.versions.length} saved versions · {state.deliverables.length} deliverables · {state.activity.length} audit entries</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" onClick={backup}>Download metadata backup (JSON)</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="Reset" description="Restores the shipped templates, components, materials, packages and sample projects. Clients, quotations and invoices are not touched." />
        <CardContent>
          <Button variant="danger-outline" disabled={!access.can('settings.edit')} onClick={() => setConfirm(true)}><RotateCcw /> Reset Studio data</Button>
        </CardContent>
      </Card>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Reset Studio data?" description="All drawing projects, revisions, orders, deliverables and Studio settings in this browser are replaced by the samples. Linked quotations and invoices stay in Sales and Finance." confirmLabel="Reset" onConfirm={() => run(() => useStudio.getState().resetStudio(user.id), 'Studio data reset')} />
    </div>
  )
}
