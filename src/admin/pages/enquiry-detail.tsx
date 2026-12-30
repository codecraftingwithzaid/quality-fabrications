import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Building2, Check, Download, FileText, Mail, MessageCircle, MoreHorizontal, Paperclip, Phone, Trash2, UserPlus } from 'lucide-react'
import { LEAD_STATUSES, type LeadStatus } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/menu'
import { Avatar, Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { addDaysKey, formatDate, relativeTime, todayKey } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { leadStatusMeta } from '@/lib/status'
import { cn, formatBytes, formatINR, telHref, whatsappHref } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DueText, PageHeader, StatLine, Timeline } from '../components/bits'
import { ClientFormSheet } from '../components/client-form'
import { LeadStatusMenu, toneBar } from '../components/enquiry-bits'
import { useCurrentUser, useTeamLookup } from '../lib/session'
import AdminNotFound from './admin-not-found'

export default function EnquiryDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const enquiry = useBusiness((s) => s.enquiries.find((e) => e.id === id))
  const team = useBusiness((s) => s.team)
  const clients = useBusiness((s) => s.clients)
  const quotations = useBusiness((s) => s.quotations)
  const activities = useBusiness((s) => s.activities)
  const update = useBusiness((s) => s.updateEnquiry)
  const setStatus = useBusiness((s) => s.setEnquiryStatus)
  const addNote = useBusiness((s) => s.addEnquiryNote)
  const remove = useBusiness((s) => s.deleteEnquiry)
  const addClient = useBusiness((s) => s.addClient)
  const user = useCurrentUser()
  const members = useTeamLookup()
  const [note, setNote] = React.useState('')
  const [convertOpen, setConvertOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [lostOpen, setLostOpen] = React.useState(false)
  const [lostReason, setLostReason] = React.useState('Price')
  useAdminTitle(enquiry ? `${enquiry.ref} · ${enquiry.company || enquiry.name}` : 'Enquiry')
  if (!enquiry) return <AdminNotFound />

  const client = clients.find((c) => c.id === enquiry.clientId)
  const linkedQuotes = quotations.filter((q) => q.enquiryId === enquiry.id)
  const history = activities.filter((a) => a.link === `/admin/enquiries/${enquiry.id}` || linkedQuotes.some((q) => a.link === `/admin/quotations/${q.id}`))
  const stageIndex = LEAD_STATUSES.indexOf(enquiry.status)

  const changeStatus = (st: LeadStatus) => {
    if (st === enquiry.status) return
    if (st === 'lost') return setLostOpen(true)
    setStatus(enquiry.id, st, user.id)
    toast.success(`Moved to ${leadStatusMeta[st].label}`)
  }

  const submitNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!note.trim()) return
    addNote(enquiry.id, note.trim(), user.id)
    setNote('')
    toast.success('Note added')
  }

  const createQuotation = () => {
    if (!enquiry.clientId) {
      toast.message('Convert this lead to a client first', { description: 'Quotations need the client’s billing details and GSTIN.' })
      setConvertOpen(true)
      return
    }
    navigate(`/admin/quotations/new?client=${enquiry.clientId}&enquiry=${enquiry.id}`)
  }

  return (
    <>
      <PageHeader
        back={{ to: '/admin/enquiries', label: 'Enquiries & Leads' }}
        title={enquiry.company || enquiry.name}
        meta={
          <>
            <Badge tone="neutral" size="sm" className="tabular-nums">
              {enquiry.ref}
            </Badge>
            <LeadStatusMenu enquiry={enquiry} />
            <span className="text-[13px] text-muted-foreground">
              {enquiry.source} · received {formatDate(enquiry.createdAt, 'datetime')}
            </span>
          </>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <a href={telHref(enquiry.phone)}>
                <Phone /> Call
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={whatsappHref(enquiry.phone, `Hello ${enquiry.name.split(' ')[0]}, this is Quality Fabrications regarding your enquiry ${enquiry.ref}.`)} target="_blank" rel="noreferrer">
                <MessageCircle /> WhatsApp
              </a>
            </Button>
            {client ? (
              <Button variant="outline" onClick={() => navigate(`/admin/clients/${client.id}`)}>
                <Building2 /> View client
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setConvertOpen(true)}>
                <UserPlus /> Convert to client
              </Button>
            )}
            <Button onClick={createQuotation}>
              <FileText /> Create quotation
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {enquiry.email && (
                  <DropdownMenuItem asChild>
                    <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Your enquiry ${enquiry.ref}`)}`}>
                      <Mail /> Email contact
                    </a>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem tone="danger" onSelect={() => setDeleteOpen(true)}>
                  <Trash2 /> Delete enquiry
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid content-start gap-4 lg:col-span-8">
          <Card>
            <CardHeader title="Customer details" action={client && <Badge tone="success" size="sm" dot>Client · {client.code}</Badge>} />
            <CardContent>
              <dl className="grid gap-x-8 sm:grid-cols-2">
                <StatLine label="Contact" value={enquiry.name} className="border-b border-border" />
                <StatLine label="Company" value={enquiry.company || '—'} className="border-b border-border" />
                <StatLine label="Phone" value={<a className="hover:underline" href={telHref(enquiry.phone)}>{enquiry.phone}</a>} className="border-b border-border" />
                <StatLine label="Email" value={enquiry.email ? <a className="break-all hover:underline" href={`mailto:${enquiry.email}`}>{enquiry.email}</a> : '—'} className="border-b border-border" />
                <StatLine label="Project location" value={enquiry.location || '—'} className="border-b border-border sm:border-b-0" />
                <StatLine label="Budget indicated" value={enquiry.budget ?? 'Not shared'} />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Enquiry" eyebrow={enquiry.service} />
            <CardContent>
              <p className="text-[14.5px] leading-relaxed whitespace-pre-line">{enquiry.description}</p>
              {linkedQuotes.length > 0 && (
                <div className="mt-5 rounded-md border border-border bg-muted/50 p-3">
                  <p className="text-xs font-semibold text-muted-foreground">Quotations for this enquiry</p>
                  <ul className="mt-2 grid gap-1.5">
                    {linkedQuotes.map((q) => (
                      <li key={q.id}>
                        <Link to={`/admin/quotations/${q.id}`} className="flex items-center gap-2 text-[13px] font-semibold hover:underline">
                          <FileText className="size-3.5 text-muted-foreground" /> <span className="tabular-nums">{q.number}</span> <span className="font-normal text-muted-foreground">· {q.subject}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Attachments" description={enquiry.attachments.length ? `${enquiry.attachments.length} file(s)` : undefined} />
            <CardContent>
              {enquiry.attachments.length === 0 ? (
                <EmptyState icon={<Paperclip />} title="No attachments" description="Drawings shared on the website form appear here." className="py-8" />
              ) : (
                <ul className="grid gap-2">
                  {enquiry.attachments.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-md border border-border px-3 py-2.5">
                      <span className="grid size-9 place-items-center rounded-md bg-muted text-[10px] font-bold text-muted-foreground uppercase">{a.name.split('.').pop()}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">{a.name}</span>
                        <span className="text-xs text-muted-foreground">{formatBytes(a.size)}</span>
                      </span>
                      {a.url ? (
                        <Button asChild variant="ghost" size="icon-sm">
                          <a href={a.url} download={a.name} aria-label={`Download ${a.name}`}>
                            <Download />
                          </a>
                        </Button>
                      ) : (
                        <span className="text-[11px] text-subtle-foreground" title="Sample attachment: only the file details are stored in this prototype.">Reference only</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Internal notes" description="Visible to your team only" />
            <CardContent className="grid gap-5">
              <form onSubmit={submitNote} className="grid gap-2">
                <label htmlFor="note" className="sr-only">
                  Add a note
                </label>
                <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Call summary, site visit findings, next steps…" />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={!note.trim()}>
                    Add note
                  </Button>
                </div>
              </form>
              {enquiry.notes.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">No notes yet.</p>
              ) : (
                <ul className="grid gap-4">
                  {enquiry.notes.map((n) => {
                    const m = members.get(n.authorId)
                    return (
                      <li key={n.id} className="flex gap-3">
                        <Avatar name={m?.name ?? 'Team'} size="sm" />
                        <div className="min-w-0 flex-1 rounded-md bg-muted/60 px-3 py-2.5">
                          <p className="text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">{m?.name ?? 'Team member'}</span> · {relativeTime(n.createdAt)}
                          </p>
                          <p className="mt-1 text-[13.5px] leading-relaxed whitespace-pre-line">{n.body}</p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4 lg:col-span-4">
          <Card>
            <CardHeader title="Pipeline stage" />
            <CardContent>
              <ol className="grid gap-0.5" aria-label="Lead stages">
                {LEAD_STATUSES.map((st, i) => {
                  const current = st === enquiry.status
                  const passed = enquiry.status !== 'lost' && i < stageIndex
                  return (
                    <li key={st}>
                      <button type="button" onClick={() => changeStatus(st)} aria-current={current ? 'step' : undefined} className={cn('flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-hover', current && 'bg-selected font-semibold')}>
                        <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border text-[10px]', current ? cn('border-transparent text-white', toneBar[leadStatusMeta[st].tone]) : passed ? 'border-success bg-success-soft text-success' : 'border-border-strong text-transparent')}>{(passed || current) && <Check className="size-3" strokeWidth={3} />}</span>
                        <span className="flex-1">{leadStatusMeta[st].label}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
              {enquiry.status === 'lost' && enquiry.lostReason && <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">Lost: {enquiry.lostReason}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Ownership & follow-up" />
            <CardContent className="grid gap-4">
              <Field label="Assigned to">
                <NativeSelect value={enquiry.assigneeId ?? ''} onChange={(e) => { update(enquiry.id, { assigneeId: e.target.value || undefined }); toast.success('Owner updated') }}>
                  <option value="">Unassigned</option>
                  {team
                    .filter((m) => m.status === 'active')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} — {m.title}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
              <Field label="Follow-up date" hint={enquiry.followUp ? undefined : 'Set a date so this lead appears in Upcoming follow-ups.'}>
                <Input type="date" value={enquiry.followUp ?? ''} onChange={(e) => update(enquiry.id, { followUp: e.target.value || undefined })} />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['Tomorrow', 1],
                  ['In 3 days', 3],
                  ['Next week', 7],
                ].map(([label, d]) => (
                  <Button key={label} type="button" variant="secondary" size="xs" onClick={() => { update(enquiry.id, { followUp: addDaysKey(todayKey(), Number(d)) }); toast.success(`Follow-up set for ${formatDate(addDaysKey(todayKey(), Number(d)))}`) }}>
                    {label}
                  </Button>
                ))}
              </div>
              {enquiry.followUp && (
                <p className="text-[13px]">
                  Next follow-up: <DueText date={enquiry.followUp} done={enquiry.status === 'won' || enquiry.status === 'lost'} />
                </p>
              )}
              <EstimatedValue value={enquiry.estimatedValue} onSave={(v) => update(enquiry.id, { estimatedValue: v })} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Activity" />
            <CardContent>
              <Timeline items={history.slice(0, 12)} members={members} empty="No activity recorded yet." />
            </CardContent>
          </Card>
        </div>
      </div>

      <ClientFormSheet
        open={convertOpen}
        onOpenChange={setConvertOpen}
        title="Convert to client"
        submitLabel="Create client"
        initial={{ company: enquiry.company || enquiry.name, contactName: enquiry.name, phone: enquiry.phone, email: enquiry.email, enquiryId: enquiry.id, billing: { line1: '', city: enquiry.location, state: 'Madhya Pradesh', stateCode: '23', pincode: '' } }}
        onSubmit={(draft) => {
          const c = addClient(draft, user.id)
          update(enquiry.id, { clientId: c.id })
          setConvertOpen(false)
          toast.success(`${c.company} added as client ${c.code}`, { action: { label: 'Create quotation', onClick: () => navigate(`/admin/quotations/new?client=${c.id}&enquiry=${enquiry.id}`) } })
        }}
      />

      <Dialog open={lostOpen} onOpenChange={setLostOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Mark as lost</DialogTitle>
            <DialogDescription>Recording why a lead was lost helps spot patterns in pricing and delivery.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Field label="Reason">
              <NativeSelect value={lostReason} onChange={(e) => setLostReason(e.target.value)}>
                {['Price', 'Delivery time', 'Project postponed', 'Chose existing vendor', 'Out of our scope', 'No response'].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </NativeSelect>
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLostOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setStatus(enquiry.id, 'lost', user.id, lostReason)
                setLostOpen(false)
                toast.success('Marked as lost')
              }}
            >
              Mark as lost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this enquiry?"
        description={`${enquiry.ref} and its notes will be removed. Linked quotations and clients are kept.`}
        confirmLabel="Delete enquiry"
        onConfirm={() => {
          remove(enquiry.id)
          toast.success(`${enquiry.ref} deleted`)
          navigate('/admin/enquiries')
        }}
      />
    </>
  )
}

function EstimatedValue({ value, onSave }: { value?: number; onSave: (v: number | undefined) => void }) {
  const [draft, setDraft] = React.useState(value ? String(value) : '')
  React.useEffect(() => setDraft(value ? String(value) : ''), [value])
  return (
    <Field label="Estimated order value (₹)" hint={value ? formatINR(value) : 'Used for pipeline totals.'}>
      <Input
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))}
        onBlur={() => {
          const n = draft ? Number(draft) : undefined
          if (n !== value) {
            onSave(n)
            toast.success('Estimated value saved')
          }
        }}
        placeholder="e.g. 2500000"
      />
    </Field>
  )
}
