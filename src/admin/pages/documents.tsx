import * as React from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ArrowUpRight, Download, FileArchive, FileImage, FileSpreadsheet, FileText, FolderOpen, Trash2, Upload } from 'lucide-react'
import { DOCUMENT_KINDS, type DocumentFile, type DocumentKind } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/input'
import { Card } from '@/components/ui/surface'
import { formatDate } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { cn, formatBytes, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DemoNote, MemberChip, PageHeader } from '../components/bits'
import { DataTable, type Column } from '../components/data-table'
import { FilterSelect, SearchField, Toolbar } from '../components/filters'
import { useClientLookup, useCurrentUser, useTeamLookup } from '../lib/session'

function FileIcon({ name, className }: { name: string; className?: string }) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  const Icon = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? FileImage : ['zip', 'rar'].includes(ext) ? FileArchive : ['xls', 'xlsx', 'csv'].includes(ext) ? FileSpreadsheet : FileText
  return (
    <span className={cn('grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground', className)}>
      <Icon className="size-4" />
    </span>
  )
}

export default function DocumentsPage() {
  useAdminTitle('Documents')
  const documents = useBusiness((s) => s.documents)
  const projects = useBusiness((s) => s.projects)
  const clientsList = useBusiness((s) => s.clients)
  const addDocuments = useBusiness((s) => s.addDocuments)
  const removeDocument = useBusiness((s) => s.removeDocument)
  const clients = useClientLookup()
  const members = useTeamLookup()
  const user = useCurrentUser()
  const [q, setQ] = React.useState('')
  const [kind, setKind] = React.useState('all')
  const [client, setClient] = React.useState('all')
  const [pending, setPending] = React.useState<File[]>([])
  const [meta, setMeta] = React.useState<{ kind: DocumentKind; clientId: string; projectId: string }>({ kind: 'Drawing', clientId: '', projectId: '' })
  const [over, setOver] = React.useState(false)
  const [deleteId, setDeleteId] = React.useState<string | null>(null)
  const fileRef = React.useRef<HTMLInputElement>(null)

  const filtered = documents
    .filter((d) => kind === 'all' || d.kind === kind)
    .filter((d) => client === 'all' || d.clientId === client)
    .filter((d) => !q.trim() || [d.name, clients.get(d.clientId ?? '')?.company ?? ''].some((v) => v.toLowerCase().includes(q.trim().toLowerCase())))

  const pick = (files: FileList | null) => {
    if (!files?.length) return
    const ok = Array.from(files).filter((f) => f.size <= 25 * 1024 * 1024)
    if (ok.length < files.length) toast.error('Files over 25 MB were skipped')
    if (ok.length) setPending(ok)
  }

  const columns: Column<DocumentFile>[] = [
    { id: 'name', header: 'Document', sort: (d) => d.name, cell: (d) => <div className="flex min-w-0 items-center gap-3"><FileIcon name={d.name} /><div className="min-w-0 leading-tight"><p className="max-w-[22rem] truncate font-semibold">{d.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatBytes(d.size)}</p></div></div> },
    { id: 'kind', header: 'Type', sort: (d) => d.kind, cell: (d) => <Badge tone={d.kind === 'Test certificate' || d.kind === 'Inspection report' ? 'success' : d.kind === 'Purchase order' || d.kind === 'Contract' ? 'info' : 'neutral'} size="sm">{d.kind}</Badge> },
    { id: 'linked', header: 'Linked to', hideBelow: 'lg', cell: (d) => <div className="max-w-[16rem] min-w-0 text-[13px] leading-tight">{d.projectId ? <Link to={`/admin/projects/${d.projectId}`} className="block truncate font-medium hover:underline">{projects.find((p) => p.id === d.projectId)?.name}</Link> : null}{d.clientId ? <Link to={`/admin/clients/${d.clientId}`} className="block truncate text-xs text-muted-foreground hover:underline">{clients.get(d.clientId)?.company}</Link> : <span className="text-subtle-foreground">—</span>}</div> },
    { id: 'by', header: 'Uploaded by', hideBelow: 'xl', cell: (d) => <MemberChip member={members.get(d.uploadedBy)} /> },
    { id: 'date', header: 'Date', sort: (d) => d.uploadedAt, cell: (d) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDate(d.uploadedAt)}</span> },
    {
      id: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (d) => (
        <div className="flex justify-end gap-1">
          {d.studioPath ? (
            <Button asChild variant="ghost" size="icon-sm">
              <Link to={d.studioPath} aria-label={`Open ${d.name} in the Design Studio`} title="Download from the Design Studio, where release rules and the download log apply">
                <ArrowUpRight />
              </Link>
            </Button>
          ) : d.url ? (
            <Button asChild variant="ghost" size="icon-sm">
              <a href={d.url} download={d.name} aria-label={`Download ${d.name}`}>
                <Download />
              </a>
            </Button>
          ) : (
            <Button variant="ghost" size="icon-sm" aria-label={`Download ${d.name}`} onClick={() => toast.message('Sample document', { description: 'Only the file details are stored for seeded documents in this prototype.' })}>
              <Download />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${d.name}`} onClick={() => setDeleteId(d.id)} className="hover:text-danger">
            <Trash2 />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Documents"
        description={`${documents.length} files · ${formatBytes(sum(documents, (d) => d.size))} — drawings, purchase orders, test certificates and inspection reports.`}
        actions={
          <Button onClick={() => fileRef.current?.click()}>
            <Upload /> Upload files
          </Button>
        }
      />
      <input ref={fileRef} type="file" multiple className="sr-only" aria-label="Upload documents" onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          pick(e.dataTransfer.files)
        }}
        className={cn('mb-4 grid place-items-center rounded-lg border border-dashed px-6 py-6 text-center transition-colors', over ? 'border-primary bg-primary-soft/40' : 'border-border-strong bg-card')}
      >
        <p className="flex items-center gap-2 text-[13.5px] font-semibold">
          <FolderOpen className="size-4 text-primary" /> Drop files here to add them to the library
        </p>
        <p className="mt-1 text-xs text-muted-foreground">PDF, DWG, DXF, images or ZIP · up to 25 MB each</p>
      </div>
      <Card>
        <Toolbar>
          <SearchField value={q} onChange={setQ} placeholder="Search file name or client…" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <FilterSelect label="Type" value={kind} onChange={setKind} options={DOCUMENT_KINDS.map((k) => ({ value: k, label: k }))} />
            <FilterSelect label="Client" value={client} onChange={setClient} options={clientsList.map((c) => ({ value: c.id, label: c.company }))} />
          </div>
        </Toolbar>
        <DataTable
          caption="Documents"
          rows={filtered}
          columns={columns}
          rowKey={(d) => d.id}
          initialSort={{ id: 'date', dir: 'desc' }}
          pageSize={20}
          empty={{ icon: <FolderOpen />, title: 'No documents match', description: 'Upload drawings and certificates, or change the filters.' }}
          mobileCard={(d) => (
            <div className="flex items-center gap-3">
              <FileIcon name={d.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold">{d.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {d.kind} · {formatBytes(d.size)} · {formatDate(d.uploadedAt)}
                </p>
              </div>
            </div>
          )}
        />
      </Card>

      <Dialog open={pending.length > 0} onOpenChange={(o) => !o && setPending([])}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>Add {pending.length} file(s)</DialogTitle>
            <DialogDescription>Classify the upload so it shows up on the right client and project.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-4">
            <ul className="grid max-h-40 gap-1.5 overflow-y-auto">
              {pending.map((f) => (
                <li key={f.name} className="flex items-center gap-2 text-[13px]">
                  <FileIcon name={f.name} className="size-7" />
                  <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{formatBytes(f.size)}</span>
                </li>
              ))}
            </ul>
            <Field label="Document type">
              <NativeSelect value={meta.kind} onChange={(e) => setMeta((m) => ({ ...m, kind: e.target.value as DocumentKind }))}>
                {DOCUMENT_KINDS.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </NativeSelect>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Client" optional>
                <NativeSelect value={meta.clientId} onChange={(e) => setMeta((m) => ({ ...m, clientId: e.target.value, projectId: '' }))}>
                  <option value="">None</option>
                  {clientsList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Project" optional>
                <NativeSelect value={meta.projectId} onChange={(e) => setMeta((m) => ({ ...m, projectId: e.target.value }))}>
                  <option value="">None</option>
                  {projects
                    .filter((p) => !meta.clientId || p.clientId === meta.clientId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
            </div>
            <DemoNote>Files stay in this browser session only; a production build would upload them to secure storage.</DemoNote>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending([])}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                addDocuments(pending.map((f) => ({ name: f.name, kind: meta.kind, size: f.size, mime: f.type, uploadedAt: new Date().toISOString(), uploadedBy: user.id, clientId: meta.clientId || undefined, projectId: meta.projectId || undefined, url: URL.createObjectURL(f) })))
                toast.success(`${pending.length} file(s) added`)
                setPending([])
              }}
            >
              Add to library
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete this document?"
        description="It will be removed from the library and any linked client or project."
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteId) removeDocument(deleteId)
          setDeleteId(null)
          toast.success('Document deleted')
        }}
      />
    </>
  )
}
