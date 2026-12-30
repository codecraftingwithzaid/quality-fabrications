import * as React from 'react'
import { Link, useNavigate } from 'react-router'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, CalendarClock, FileText, Inbox, IndianRupee, ReceiptText, Send, Users } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui/surface'
import { Progress } from '@/components/ui/controls'
import { PROJECT_STAGES } from '@/data/types'
import { addDaysKey, formatDate, inRange, previousRange, relativeTime, todayKey } from '@/lib/dates'
import { buildInvoiceRows, buildQuotationRows } from '@/lib/finance'
import { useAdminTitle } from '@/lib/seo'
import { leadStatusMeta, projectHealthMeta } from '@/lib/status'
import { cn, formatINRCompact, formatPercent, sum } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DueText, KpiCard, MemberChip, Money, PageHeader, pctChange, Timeline } from '../components/bits'
import { axisProps, BarList, CHART, ChartTooltip, LegendDots, palette } from '../components/charts'
import { DateRangeFilter, rangeLabel, useRangeState } from '../components/filters'
import { activeClientIds, bySource, conversion, enquiryTrend, OPEN_LEAD, revenueTrend } from '../lib/metrics'
import { greeting, useCurrentUser, useTeamLookup } from '../lib/session'

export default function DashboardPage() {
  useAdminTitle('Dashboard')
  const navigate = useNavigate()
  const user = useCurrentUser()
  const members = useTeamLookup()
  const { state, setState, range } = useRangeState('30d')
  const prev = previousRange(range)
  const enquiries = useBusiness((s) => s.enquiries)
  const clients = useBusiness((s) => s.clients)
  const quotations = useBusiness((s) => s.quotations)
  const invoices = useBusiness((s) => s.invoices)
  const payments = useBusiness((s) => s.payments)
  const projects = useBusiness((s) => s.projects)
  const activities = useBusiness((s) => s.activities)

  const qRows = React.useMemo(() => buildQuotationRows(quotations, clients), [quotations, clients])
  const iRows = React.useMemo(() => buildInvoiceRows(invoices, clients, payments), [invoices, clients, payments])
  const data = { enquiries, quotations, invoices, payments, projects }
  const inR = (iso: string | undefined, r = range) => inRange(iso, r)

  const kpi = React.useMemo(() => {
    const enqNow = enquiries.filter((e) => inR(e.createdAt)).length
    const enqPrev = enquiries.filter((e) => inR(e.createdAt, prev)).length
    const clientsNow = activeClientIds(range, data).size
    const clientsPrev = activeClientIds(prev, data).size
    const sentNow = qRows.filter((r) => inR(r.quotation.sentAt)).length
    const sentPrev = qRows.filter((r) => inR(r.quotation.sentAt, prev)).length
    const pending = qRows.filter((r) => r.status === 'sent')
    const invNow = sum(iRows.filter((r) => r.invoice.status !== 'draft' && inR(r.invoice.issueDate)), (r) => r.totals.grandTotal)
    const invPrev = sum(iRows.filter((r) => r.invoice.status !== 'draft' && inR(r.invoice.issueDate, prev)), (r) => r.totals.grandTotal)
    const outstanding = sum(iRows, (r) => r.balance)
    const overdue = sum(iRows.filter((r) => r.status === 'overdue'), (r) => r.balance)
    return { enqNow, enqPrev, clientsNow, clientsPrev, sentNow, sentPrev, pending, invNow, invPrev, outstanding, overdue }
  }, [enquiries, qRows, iRows, range.from, range.to, projects, payments])

  // "Today" is too short for a trend; show the last 7 days for context.
  const trendRange = state.preset === 'today' ? { from: addDaysKey(todayKey(), -6), to: todayKey() } : range
  const trend = React.useMemo(() => enquiryTrend(enquiries, trendRange), [enquiries, trendRange.from, trendRange.to])
  const revenue = React.useMemo(() => revenueTrend(iRows, payments, trendRange), [iRows, payments, trendRange.from, trendRange.to])
  const sources = React.useMemo(() => bySource(enquiries, range), [enquiries, range.from, range.to])
  const conv = React.useMemo(() => conversion(enquiries, qRows, range), [enquiries, qRows, range.from, range.to])
  const totalSources = sum(sources, (s) => s.count)

  const recent = [...enquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6)
  const followUps = enquiries.filter((e) => e.followUp && OPEN_LEAD.includes(e.status)).sort((a, b) => a.followUp!.localeCompare(b.followUp!)).slice(0, 6)
  const active = projects.filter((p) => p.stage < 7).sort((a, b) => a.expectedCompletion.localeCompare(b.expectedCompletion))
  const clientName = (id: string) => clients.find((c) => c.id === id)?.company ?? '—'

  const paymentMix = [
    { label: 'Collected', value: sum(payments, (p) => p.amount), color: CHART.c5 },
    { label: 'Due, not yet overdue', value: sum(iRows.filter((r) => r.status === 'sent' || r.status === 'partial'), (r) => r.balance), color: CHART.c3 },
    { label: 'Overdue', value: kpi.overdue, color: CHART.c1 },
  ]
  const mixTotal = sum(paymentMix, (m) => m.value) || 1
  const overdueList = iRows.filter((r) => r.status === 'overdue').sort((a, b) => b.balance - a.balance).slice(0, 3)
  const weekly = trendRange.from < addDaysKey(trendRange.to, -13)
  const periodNote = state.preset === 'today' ? 'Last 7 days shown for context' : `${rangeLabel(state)}${weekly ? ' · weekly' : ' · daily'}`

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        description={`Here is how the business is doing — ${formatDate(new Date(), 'long')}.`}
        actions={<DateRangeFilter value={state} onChange={setState} />}
      />

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        <KpiCard label="Total enquiries" icon={<Inbox />} accent value={kpi.enqNow} delta={pctChange(kpi.enqNow, kpi.enqPrev)} sub={<span>vs previous period</span>} hint="Enquiries received from every source (website, WhatsApp, phone, Google, referrals) in the selected period." href="/admin/enquiries" />
        <KpiCard label="Active clients" icon={<Users />} value={kpi.clientsNow} delta={pctChange(kpi.clientsNow, kpi.clientsPrev)} sub={<span>{clients.length} on record</span>} hint="Clients with an enquiry, quotation, invoice, payment or running project in the selected period." href="/admin/clients" />
        <KpiCard label="Quotations sent" icon={<Send />} value={kpi.sentNow} delta={pctChange(kpi.sentNow, kpi.sentPrev)} sub={<span>in period</span>} hint="Quotations marked as sent to clients during the selected period." href="/admin/quotations" />
        <KpiCard label="Pending quotations" icon={<FileText />} value={kpi.pending.length} sub={<span><Money value={sum(kpi.pending, (r) => r.totals.grandTotal)} compact /> awaiting decision</span>} hint="Sent quotations still within their validity date, waiting for the client's decision. A current snapshot, not affected by the date filter." href="/admin/quotations" />
        <KpiCard label="Total invoiced" icon={<ReceiptText />} value={formatINRCompact(kpi.invNow)} delta={pctChange(kpi.invNow, kpi.invPrev)} sub={<span>incl. GST</span>} hint="Value of invoices issued in the selected period, including GST. Drafts are excluded." href="/admin/invoices" />
        <KpiCard label="Outstanding payments" icon={<IndianRupee />} value={formatINRCompact(kpi.outstanding)} sub={<span className={kpi.overdue ? 'font-semibold text-danger' : ''}>{formatINRCompact(kpi.overdue)} overdue</span>} hint="Unpaid balance across all issued invoices right now. Overdue means the due date has passed." href="/admin/payments" />
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader title="Enquiry trends" description={periodNote} action={<LegendDots items={[{ label: 'Received', color: CHART.c1 }, { label: 'Qualified', color: CHART.c2 }]} />} />
          <CardContent>
            <div className="h-64" role="img" aria-label={`Enquiry trend: ${sum(trend, (t) => t.enquiries)} received, ${sum(trend, (t) => t.qualified)} qualified`}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="enqFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART.c1} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={CHART.c1} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="label" {...axisProps} minTickGap={24} />
                  <YAxis {...axisProps} allowDecimals={false} width={44} />
                  <RTooltip content={<ChartTooltip />} cursor={{ stroke: CHART.grid }} />
                  <Area type="monotone" dataKey="enquiries" name="Received" stroke={CHART.c1} strokeWidth={2} fill="url(#enqFill)" />
                  <Area type="monotone" dataKey="qualified" name="Qualified" stroke={CHART.c2} strokeWidth={1.75} strokeDasharray="4 3" fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Lead sources" description={`${totalSources} enquiries · ${rangeLabel(state)}`} />
          <CardContent>
            {totalSources === 0 ? (
              <EmptyState title="No enquiries in this period" description="Widen the date range to see where leads come from." className="py-10" />
            ) : (
              <div className="grid items-center gap-4 sm:grid-cols-[9rem_minmax(0,1fr)] xl:grid-cols-1 2xl:grid-cols-[9rem_minmax(0,1fr)]">
                <div className="mx-auto size-36" role="img" aria-label="Lead source breakdown">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={sources.map((s, i) => ({ ...s, fill: palette[i % palette.length] }))} dataKey="count" nameKey="source" innerRadius={44} outerRadius={68} paddingAngle={2} stroke="var(--card)" strokeWidth={2} />
                      <RTooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="grid gap-1.5">
                  {sources.slice(0, 6).map((s, i) => (
                    <li key={s.source} className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="size-2 shrink-0 rounded-[2px]" style={{ background: palette[i % palette.length] }} aria-hidden />
                        <span className="truncate">{s.source}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="font-semibold">{s.count}</span>
                        <span className="ml-1.5 text-xs text-muted-foreground">{formatPercent((s.count / totalSources) * 100, 0)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-8">
          <CardHeader title="Revenue overview" description={`Invoiced vs collected · ${periodNote}`} action={<LegendDots items={[{ label: 'Invoiced', color: CHART.c2 }, { label: 'Collected', color: CHART.c1 }]} />} />
          <CardContent>
            <div className="h-64" role="img" aria-label={`Invoiced ${formatINRCompact(sum(revenue, (r) => r.invoiced))}, collected ${formatINRCompact(sum(revenue, (r) => r.collected))}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenue} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="label" {...axisProps} minTickGap={16} />
                  <YAxis {...axisProps} tickFormatter={(v) => formatINRCompact(v)} width={64} />
                  <RTooltip content={<ChartTooltip money />} cursor={{ fill: 'var(--hover)' }} />
                  <Bar dataKey="invoiced" name="Invoiced" fill={CHART.c2} radius={[3, 3, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="collected" name="Collected" fill={CHART.c1} radius={[3, 3, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Quotation conversion" description={rangeLabel(state)} />
          <CardContent className="grid gap-5">
            <BarList
              items={[
                { label: 'Enquiries received', value: conv.received },
                { label: 'Quotations sent', value: conv.sent, sub: formatINRCompact(conv.sentValue) },
                { label: 'Quotations accepted', value: conv.accepted, sub: formatINRCompact(conv.acceptedValue) },
              ]}
            />
            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4">
              <div>
                <dt className="text-xs text-muted-foreground">Enquiry → quote</dt>
                <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{conv.received ? formatPercent((conv.sent / conv.received) * 100, 0) : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Win rate on decisions</dt>
                <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{conv.winRate === null ? '—' : formatPercent(conv.winRate, 0)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader title="Recent enquiries" action={<Button variant="ghost" size="sm" onClick={() => navigate('/admin/enquiries')}>View all <ArrowUpRight /></Button>} />
          <ul className="divide-y divide-border border-t border-border">
            {recent.map((e) => (
              <li key={e.id}>
                <Link to={`/admin/enquiries/${e.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-hover/60 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-semibold">{e.company || e.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {e.service} · {e.source}
                    </span>
                  </span>
                  <span className="hidden sm:block">
                    <StatusBadge meta={leadStatusMeta[e.status]} size="sm" />
                  </span>
                  <span className="text-right text-xs text-muted-foreground">{relativeTime(e.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader title="Upcoming follow-ups" description="Open leads ordered by follow-up date" />
          {followUps.length === 0 ? (
            <EmptyState icon={<CalendarClock />} title="No follow-ups scheduled" className="py-10" />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {followUps.map((e) => (
                <li key={e.id}>
                  <Link to={`/admin/enquiries/${e.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-hover/60">
                    <MemberChip member={e.assigneeId ? members.get(e.assigneeId) : undefined} showName={false} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold">{e.company || e.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{leadStatusMeta[e.status].label}</span>
                    </span>
                    <span className="text-[13px]">
                      <DueText date={e.followUp} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader title="Active projects" description={`${active.length} in progress`} action={<Button variant="ghost" size="sm" onClick={() => navigate('/admin/projects')}>All projects <ArrowUpRight /></Button>} />
          <ul className="divide-y divide-border border-t border-border">
            {active.slice(0, 6).map((p) => (
              <li key={p.id}>
                <Link to={`/admin/projects/${p.id}`} className="grid gap-2 px-5 py-3.5 transition-colors hover:bg-hover/60 sm:grid-cols-[minmax(0,1fr)_11rem_7rem] sm:items-center sm:gap-4">
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-semibold">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{clientName(p.clientId)}</span>
                  </span>
                  <span className="grid gap-1.5">
                    <span className="flex justify-between text-[11.5px] text-muted-foreground">
                      <span className="truncate">{PROJECT_STAGES[p.stage]}</span>
                      <span className="tabular-nums">{Math.round((p.stage / 7) * 100)}%</span>
                    </span>
                    <Progress value={(p.stage / 7) * 100} label={`${p.name} progress`} indicatorClassName={p.health === 'delayed' ? 'bg-danger' : p.health === 'at_risk' ? 'bg-warning' : undefined} />
                  </span>
                  <span className="flex items-center justify-between gap-2 sm:justify-end">
                    <StatusBadge meta={projectHealthMeta[p.health]} size="sm" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader title="Payment status" description="All issued invoices, current position" />
          <CardContent className="grid gap-5">
            <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={paymentMix.map((m) => `${m.label} ${formatINRCompact(m.value)}`).join(', ')}>
              {paymentMix.map((m) => (
                <div key={m.label} style={{ width: `${(m.value / mixTotal) * 100}%`, background: m.color }} className="h-full first:rounded-l-full last:rounded-r-full" />
              ))}
            </div>
            <LegendDots className="flex-col gap-y-2 sm:flex-row" items={paymentMix.map((m) => ({ label: m.label, color: m.color, value: formatINRCompact(m.value) }))} />
            <div className="border-t border-border pt-4">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Largest overdue balances</p>
              {overdueList.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">Nothing overdue. Well done.</p>
              ) : (
                <ul className="grid gap-2">
                  {overdueList.map((r) => (
                    <li key={r.invoice.id}>
                      <Link to={`/admin/invoices/${r.invoice.id}`} className="flex items-center justify-between gap-3 rounded-md text-[13px] hover:underline">
                        <span className="min-w-0 truncate">
                          <span className="font-semibold">{r.client?.company}</span> <span className="text-muted-foreground tabular-nums">· {r.invoice.number}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-danger tabular-nums">{formatINRCompact(r.balance)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-12">
          <CardHeader title="Recent activity" description="Across enquiries, quotations, invoices, payments and projects" />
          <CardContent className={cn('grid gap-x-10 md:grid-cols-2')}>
            <Timeline items={activities.slice(0, 5)} members={members} />
            <div className="hidden md:block">
              <Timeline items={activities.slice(5, 10)} members={members} />
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
