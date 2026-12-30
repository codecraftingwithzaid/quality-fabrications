import * as React from 'react'
import { CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { Activity, Clock, FileCheck2, FileText, IndianRupee, Inbox, MessageCircle, MousePointerClick, Percent, Phone, Sparkles, Users } from 'lucide-react'
import { Card, CardContent, CardHeader, Table, TBody, TD, TH, THead, TR } from '@/components/ui/surface'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { formatDate, inRange, previousRange } from '@/lib/dates'
import { buildInvoiceRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { formatINRCompact, formatNumber, formatPercent, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { useContent } from '@/store/content-store'
import { DemoNote, KpiCard, PageHeader, pctChange } from '../components/bits'
import { axisProps, BarList, CHART, ChartTooltip, LegendDots, palette } from '../components/charts'
import { DateRangeFilter, rangeLabel, useRangeState } from '../components/filters'
import { devices, formatDuration, geography, topPages, trafficSources, websiteSeries } from '../lib/demo-analytics'
import { bySource, makeBuckets, QUALIFIED } from '../lib/metrics'

export default function AnalyticsPage() {
  useAdminTitle('Analytics')
  const { state, setState, range } = useRangeState('30d')
  const prev = previousRange(range)
  const enquiries = useBusiness((s) => s.enquiries)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const clients = useBusiness((s) => s.clients)
  const payments = useBusiness((s) => s.payments)
  const events = useContent((s) => s.events)

  const web = React.useMemo(() => websiteSeries(range), [range.from, range.to])
  const webPrev = React.useMemo(() => websiteSeries(prev), [prev.from, prev.to])
  const tot = (rows: typeof web) => ({ users: sum(rows, (d) => d.users), sessions: sum(rows, (d) => d.sessions), engaged: sum(rows, (d) => d.engaged), sec: sum(rows, (d) => d.engagementSec), whatsapp: sum(rows, (d) => d.whatsapp), phone: sum(rows, (d) => d.phone) })
  const now = tot(web)
  const before = tot(webPrev)
  const buckets = makeBuckets(range, 31)
  const webChart = buckets.map((b) => {
    const rows = web.filter((d) => d.key >= b.from && d.key <= b.to)
    return { label: b.label, users: sum(rows, (d) => d.users), sessions: sum(rows, (d) => d.sessions) }
  })

  // Business metrics: from the CRM records, plus contact clicks recorded on the website in this browser.
  const local = events.filter((e) => inRange(e.at, range))
  const localWa = local.filter((e) => e.type === 'whatsapp_click').length
  const localPhone = local.filter((e) => e.type === 'phone_click').length
  const enq = enquiries.filter((e) => inRange(e.createdAt, range))
  const enqPrev = enquiries.filter((e) => inRange(e.createdAt, prev))
  const qualified = enq.filter((e) => QUALIFIED.includes(e.status))
  const qGen = quotations.filter((q) => inRange(q.createdAt, range))
  const qAcc = quotations.filter((q) => q.acceptedAt && inRange(q.acceptedAt, range))
  const won = enq.filter((e) => e.status === 'won')
  const iRows = buildInvoiceRows(invoices, clients, payments)
  const trackedClientIds = new Set(enquiries.filter((e) => e.clientId).map((e) => e.clientId))
  const trackedRevenue = sum(iRows.filter((r) => r.invoice.status !== 'draft' && inRange(r.invoice.issueDate, range) && trackedClientIds.has(r.invoice.clientId)), (r) => r.totals.grandTotal)
  const contactChart = buckets.map((b) => {
    const rows = web.filter((d) => d.key >= b.from && d.key <= b.to)
    return { label: b.label, whatsapp: sum(rows, (d) => d.whatsapp), phone: sum(rows, (d) => d.phone) }
  })
  const sources = bySource(enquiries, range)
  const sourceTotal = sum(sources, (s) => s.count) || 1

  return (
    <>
      <PageHeader title="Analytics" description="Website traffic and the business it generates." actions={<DateRangeFilter value={state} onChange={setState} />} />
      <Tabs defaultValue="website">
        <TabsList className="mb-4">
          <TabsTrigger value="website">
            <Activity /> Website
          </TabsTrigger>
          <TabsTrigger value="business">
            <IndianRupee /> Business
          </TabsTrigger>
        </TabsList>

        <TabsContent value="website" className="grid gap-4">
          <DemoNote>
            <span className="font-semibold text-foreground">Demonstration data.</span> Google Analytics is not connected in this prototype; website figures are generated for illustration and do not reflect real visitors.
          </DemoNote>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Total users" value={formatNumber(now.users)} delta={pctChange(now.users, before.users)} sub="vs previous period" hint="People who visited at least once in the period (demo)." icon={<Users />} accent />
            <KpiCard label="Sessions" value={formatNumber(now.sessions)} delta={pctChange(now.sessions, before.sessions)} sub={`${(now.sessions / Math.max(1, now.users)).toFixed(2)} per user`} hint="Visits to the website (demo)." icon={<MousePointerClick />} />
            <KpiCard label="Engagement rate" value={formatPercent((now.engaged / Math.max(1, now.sessions)) * 100, 1)} delta={pctChange(now.engaged / Math.max(1, now.sessions), before.engaged / Math.max(1, before.sessions))} sub="engaged sessions" hint="Sessions lasting 10s+, with 2+ pages or a conversion (GA4 definition, demo)." icon={<Percent />} />
            <KpiCard label="Avg. engagement time" value={formatDuration(now.sec / Math.max(1, now.sessions))} sub="per session" hint="Average active time on the site per session (demo)." icon={<Clock />} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-8">
              <CardHeader title="Users & sessions" description={rangeLabel(state)} action={<LegendDots items={[{ label: 'Users', color: CHART.c1 }, { label: 'Sessions', color: CHART.c2 }]} />} />
              <CardContent>
                <div className="h-64" role="img" aria-label={`${now.users} users and ${now.sessions} sessions`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={webChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid stroke={CHART.grid} vertical={false} />
                      <XAxis dataKey="label" {...axisProps} minTickGap={24} />
                      <YAxis {...axisProps} width={48} />
                      <RTooltip content={<ChartTooltip />} />
                      <Line type="monotone" dataKey="users" name="Users" stroke={CHART.c1} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="sessions" name="Sessions" stroke={CHART.c2} strokeWidth={1.75} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card className="xl:col-span-4">
              <CardHeader title="Traffic sources" description="Share of sessions" />
              <CardContent>
                <BarList items={trafficSources.map((t) => ({ label: t.label, value: Math.round(now.sessions * t.share), sub: formatPercent(t.share * 100, 0) }))} />
              </CardContent>
            </Card>
            <Card className="xl:col-span-8">
              <CardHeader title="Top pages" description="By views" />
              <Table>
                <THead>
                  <tr>
                    <TH>Page</TH>
                    <TH className="text-right">Views</TH>
                    <TH className="hidden text-right sm:table-cell">Avg. time</TH>
                    <TH className="hidden w-40 md:table-cell">Share</TH>
                  </tr>
                </THead>
                <TBody>
                  {topPages.map((p) => (
                    <TR key={p.path}>
                      <TD>
                        <p className="max-w-[18rem] truncate font-semibold">{p.title}</p>
                        <p className="max-w-[18rem] truncate text-xs text-muted-foreground">{p.path}</p>
                      </TD>
                      <TD className="text-right tabular-nums">{formatNumber(Math.round(now.sessions * 1.9 * p.share))}</TD>
                      <TD className="hidden text-right tabular-nums sm:table-cell">{formatDuration(p.avg)}</TD>
                      <TD className="hidden md:table-cell">
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <div className="h-full rounded-full bg-chart-1" style={{ width: `${(p.share / topPages[0]!.share) * 100}%` }} />
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>
            <div className="grid content-start gap-4 xl:col-span-4">
              <Card>
                <CardHeader title="Devices" />
                <CardContent className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4">
                  <div className="size-28" role="img" aria-label="Device breakdown">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={devices.map((d, i) => ({ name: d.label, value: Math.round(d.share * 100), fill: palette[i] }))} dataKey="value" innerRadius={34} outerRadius={54} stroke="var(--card)" strokeWidth={2} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <LegendDots className="flex-col" items={devices.map((d, i) => ({ label: d.label, color: palette[i]!, value: formatPercent(d.share * 100, 0) }))} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader title="Geography" description="Users by city" />
                <CardContent>
                  <BarList items={geography.map((g) => ({ label: g.label, value: Math.round(now.users * g.share) }))} color={CHART.c3} />
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="business" className="grid gap-4">
          <DemoNote>Enquiries, quotations and revenue come from the records in this admin. WhatsApp and phone clicks combine demonstration figures with clicks recorded on the website in this browser{localWa + localPhone ? ` (${localWa + localPhone} in this period)` : ''}.</DemoNote>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KpiCard label="Total enquiries" value={enq.length} delta={pctChange(enq.length, enqPrev.length)} sub="vs previous period" hint="Enquiries created in the period, all sources." icon={<Inbox />} accent />
            <KpiCard label="Qualified leads" value={qualified.length} sub={enq.length ? `${formatPercent((qualified.length / enq.length) * 100, 0)} of enquiries` : '—'} hint="Enquiries that reached requirement discussion or beyond." icon={<Sparkles />} />
            <KpiCard label="WhatsApp clicks" value={now.whatsapp + localWa} sub={localWa ? `${localWa} recorded here` : 'demo + recorded'} hint="Taps on WhatsApp buttons across the website." icon={<MessageCircle />} />
            <KpiCard label="Phone clicks" value={now.phone + localPhone} sub={localPhone ? `${localPhone} recorded here` : 'demo + recorded'} hint="Taps on call buttons across the website." icon={<Phone />} />
            <KpiCard label="Quotations generated" value={qGen.length} sub="created in period" hint="Quotations created (draft or sent) in the period." icon={<FileText />} />
            <KpiCard label="Accepted quotations" value={qAcc.length} sub={formatINRCompact(sum(qAcc, (q) => q.items.reduce((t, i) => t + i.qty * i.rate * (1 - i.discountPct / 100), 0)))} hint="Quotations accepted in the period (value before GST)." icon={<FileCheck2 />} />
            <KpiCard label="Conversion rate" value={enq.length ? formatPercent((won.length / enq.length) * 100, 1) : '—'} sub="enquiry → won" hint="Share of enquiries received in the period that are now marked Won." icon={<Percent />} />
            <KpiCard label="Revenue from tracked leads" value={formatINRCompact(trackedRevenue)} sub="invoiced in period" hint="Invoices issued in the period to clients that came in through a logged enquiry." icon={<IndianRupee />} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader title="Contact actions" description={`WhatsApp and call taps · ${rangeLabel(state)}`} action={<LegendDots items={[{ label: 'WhatsApp', color: CHART.c5 }, { label: 'Phone', color: CHART.c1 }]} />} />
              <CardContent>
                <div className="h-60" role="img" aria-label="WhatsApp and phone clicks over time">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={contactChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke={CHART.grid} vertical={false} />
                      <XAxis dataKey="label" {...axisProps} minTickGap={24} />
                      <YAxis {...axisProps} allowDecimals={false} width={40} />
                      <RTooltip content={<ChartTooltip />} />
                      <Line type="monotone" dataKey="whatsapp" name="WhatsApp" stroke={CHART.c5} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="phone" name="Phone" stroke={CHART.c1} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card className="xl:col-span-5">
              <CardHeader title="Lead funnel" description={rangeLabel(state)} />
              <CardContent>
                <BarList
                  items={[
                    { label: 'Website users (demo)', value: now.users },
                    { label: 'Enquiries', value: enq.length, sub: now.users ? formatPercent((enq.length / now.users) * 100, 1) : undefined },
                    { label: 'Qualified', value: qualified.length, sub: enq.length ? formatPercent((qualified.length / enq.length) * 100, 0) : undefined },
                    { label: 'Quoted', value: enq.filter((e) => ['quoted', 'negotiation', 'won'].includes(e.status)).length },
                    { label: 'Won', value: won.length },
                  ]}
                />
              </CardContent>
            </Card>
            <Card className="xl:col-span-12">
              <CardHeader title="Enquiries by source" description={`${enq.length} enquiries · ${formatDate(range.from)} – ${formatDate(range.to)}`} />
              <CardContent>
                {sources.length ? <div className="grid gap-x-10 gap-y-3 md:grid-cols-2"><BarList items={sources.slice(0, Math.ceil(sources.length / 2)).map((s) => ({ label: s.source, value: s.count, sub: formatPercent((s.count / sourceTotal) * 100, 0) }))} /><BarList items={sources.slice(Math.ceil(sources.length / 2)).map((s) => ({ label: s.source, value: s.count, sub: formatPercent((s.count / sourceTotal) * 100, 0) }))} /></div> : <p className="text-[13px] text-muted-foreground">No enquiries in this period.</p>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}
