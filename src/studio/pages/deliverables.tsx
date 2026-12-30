import * as React from 'react'
import { FileOutput } from 'lucide-react'
import { Card, CardContent, EmptyState } from '@/components/ui/surface'
import { DemoNote, KpiCard, PageHeader } from '@/admin/components/bits'
import { FilterSelect, SearchField, StatusTabs, Toolbar } from '@/admin/components/filters'
import { todayKey } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { StudioGate } from '../components/ui'
import { useStudio } from '../store/studio-store'
import { DeliverableList } from './project-detail'

export default function DeliverablesPage() {
  useAdminTitle('Customer deliverables')
  return (
    <StudioGate>
      <Deliverables />
    </StudioGate>
  )
}

function Deliverables() {
  const deliverables = useStudio((s) => s.deliverables)
  const projects = useStudio((s) => s.projects)
  const [tab, setTab] = React.useState<'all' | 'generated' | 'released' | 'revoked' | 'expired'>('all')
  const [wm, setWm] = React.useState('all')
  const [q, setQ] = React.useState('')
  const today = todayKey()
  const stateOf = (d: (typeof deliverables)[number]) => (d.state === 'released' && d.expiresAt && d.expiresAt < today ? 'expired' : d.state)
  const rows = deliverables.filter((d) => {
    const p = projects.find((x) => x.id === d.projectId)
    return (tab === 'all' || stateOf(d) === tab) && (wm === 'all' || d.watermark === wm) && (!q.trim() || `${d.title} ${p?.number} ${p?.title} ${d.recipient ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  })
  const count = (s: string) => deliverables.filter((d) => stateOf(d) === s).length
  return (
    <>
      <PageHeader title="Customer deliverables" description="Generated drawing files, their watermark status, release records and download history." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Generated" value={deliverables.length} hint="All generated deliverables, previews included." />
        <KpiCard label="Released" value={count('released')} hint="Released to customers and still within their download window." />
        <KpiCard label="Watermarked previews" value={deliverables.filter((d) => d.watermark === 'preview').length} hint="Concept previews carry the configured watermark in every file." />
        <KpiCard label="Downloads" value={deliverables.reduce((t, d) => t + d.downloads.length, 0)} hint="Downloads recorded in this console." />
      </div>
      <DemoNote className="mb-5">Files are stored in this browser's IndexedDB. There is no server, so customers cannot open a sharing link — release a deliverable here, then send the downloaded files yourself. Expiry and download permissions are enforced inside the console.</DemoNote>
      <Card>
        <StatusTabs value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All', count: deliverables.length }, { value: 'generated', label: 'Generated', count: count('generated') }, { value: 'released', label: 'Released', count: count('released') }, { value: 'expired', label: 'Expired', count: count('expired') }, { value: 'revoked', label: 'Revoked', count: count('revoked') }]} />
        <Toolbar className="border-t">
          <SearchField value={q} onChange={setQ} placeholder="Search project, title, recipient…" />
          <FilterSelect label="Watermark" value={wm} onChange={setWm} options={[{ value: 'preview', label: 'Watermarked preview' }, { value: 'clean', label: 'Clean' }, { value: 'company', label: 'Company mark' }]} />
        </Toolbar>
        <CardContent className="pt-4">{rows.length ? <DeliverableList items={rows} showProject /> : <EmptyState icon={<FileOutput />} title={deliverables.length ? 'Nothing matches' : 'No deliverables yet'} description="Generate files from a submitted or approved revision on the project page (Deliverables tab)." />}</CardContent>
      </Card>
    </>
  )
}
