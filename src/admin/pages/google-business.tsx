import * as React from 'react'
import { toast } from 'sonner'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { BadgeCheck, Clock, Globe, Hourglass, Link2Off, MapPin, MousePointerClick, Navigation, Phone, PlugZap, Search, Star } from 'lucide-react'
import type { GoogleConnection } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { NativeSelect } from '@/components/ui/input'
import { Img } from '@/components/media/img'
import { Avatar, Card, CardContent, CardHeader } from '@/components/ui/surface'
import { addDaysKey, formatDate, todayKey } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { cn, mulberry32 } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { DemoNote, KpiCard, PageHeader } from '../components/bits'
import { axisProps, CHART, ChartTooltip, LegendDots } from '../components/charts'
import { mapsEmbedUrl } from '@/site/layout/site-footer'

const sampleReviews = [
  { name: 'Harsh Vardhan', rating: 5, when: 6, text: 'Delivered our mezzanine structure on time and the erection team was very disciplined about safety.' },
  { name: 'Shruti Agrawal', rating: 5, when: 19, text: 'Good fabrication quality for SS tanks. Documentation was complete and helpful for our audit.' },
  { name: 'Yogesh C.', rating: 4, when: 34, text: 'Reasonable pricing and responsive team. Small delay in dispatch due to galvanising but communicated in advance.' },
]

function metricsSeries() {
  const r = mulberry32(7)
  const out = []
  for (let i = 27; i >= 0; i--) {
    const k = addDaysKey(todayKey(), -i)
    const weekday = new Date(`${k}T06:00:00Z`).getUTCDay()
    const base = weekday === 0 ? 0.55 : 1
    out.push({ label: formatDate(k, 'short'), search: Math.round((38 + r() * 22) * base), maps: Math.round((24 + r() * 16) * base) })
  }
  return out
}

export default function GoogleBusinessPage() {
  useAdminTitle('Google Business')
  const google = useContent((s) => s.google)
  const setGoogle = useContent((s) => s.setGoogle)
  const company = useContent((s) => s.company)
  const series = React.useMemo(metricsSeries, [])
  const states: { value: GoogleConnection; label: string }[] = [
    { value: 'not_connected', label: 'Not connected' },
    { value: 'pending', label: 'Verification pending' },
    { value: 'connected', label: 'Connected' },
  ]
  const views = series.reduce((t, d) => t + d.search + d.maps, 0)

  return (
    <>
      <PageHeader
        title="Google Business"
        description="Your Business Profile on Google Search and Maps: information, hours, photos, reviews and interactions."
        actions={
          <div className="grid w-full gap-1 xl:w-auto">
            <span className="text-[11px] font-semibold text-muted-foreground">Preview connection state</span>
            <Segmented ariaLabel="Preview connection state" size="sm" value={google.connection} onValueChange={(v) => setGoogle({ connection: v })} options={states} className="hidden xl:inline-flex" />
            <NativeSelect aria-label="Preview connection state" value={google.connection} onChange={(e) => setGoogle({ connection: e.target.value as GoogleConnection })} className="xl:hidden">
              {states.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </NativeSelect>
          </div>
        }
      />
      <DemoNote className="mb-4">
        Prototype screen. No Google account is connected and no data is sent to Google. Use the switch above to preview each connection state; figures and reviews shown in the connected state are demonstration data.
      </DemoNote>

      {google.connection === 'not_connected' && (
        <Card>
          <CardContent className="grid gap-8 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:px-10">
            <div>
              <span className="grid size-12 place-items-center rounded-lg bg-muted text-muted-foreground">
                <Link2Off className="size-6" />
              </span>
              <h2 className="mt-5 font-display text-2xl font-semibold tracking-tight">Connect your Business Profile</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Linking Google Business lets you keep hours and contact details in sync with this website, reply to reviews and see how people find you on Search and Maps.</p>
              <ol className="mt-6 grid gap-3 text-[13px]">
                {['Sign in with the Google account that manages the profile', 'Choose the “Quality Fabrications” location', 'Approve read access to insights and reviews'].map((s, i) => (
                  <li key={s} className="flex items-center gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-bold text-primary-soft-foreground">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
              <Button className="mt-7" onClick={() => toast.message('Google sign-in is not available in this prototype', { description: 'A production build would use Google’s OAuth consent screen here.' })}>
                <PlugZap /> Connect Google Business Profile
              </Button>
            </div>
            <div className="relative overflow-hidden rounded-lg border border-border">
              <iframe title="Business location on Google Maps" src={mapsEmbedUrl(company.mapQuery)} loading="lazy" className="aspect-[4/3] w-full border-0 grayscale" />
            </div>
          </CardContent>
        </Card>
      )}

      {google.connection === 'pending' && (
        <Card>
          <CardContent className="grid gap-6 py-10 md:px-10">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-warning-soft text-warning">
                <Hourglass className="size-6" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight">Verification pending</h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Google is verifying that you manage this business. Verification can take up to a few days; insights and review replies unlock once it completes.</p>
              </div>
            </div>
            <ol className="grid gap-3 sm:grid-cols-3">
              {[
                ['Profile created', 'Business details submitted', true],
                ['Verification requested', 'Video or postcard verification', true],
                ['Verified', 'Profile goes live on Search and Maps', false],
              ].map(([t, d, done]) => (
                <li key={String(t)} className={cn('rounded-lg border p-4', done ? 'border-success/40 bg-success-soft/50' : 'border-dashed border-border-strong')}>
                  <p className="flex items-center gap-2 text-[13.5px] font-semibold">{done ? <BadgeCheck className="size-4 text-success" /> : <Clock className="size-4 text-muted-foreground" />} {t}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{d}</p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {google.connection === 'connected' && (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Profile views" value={views.toLocaleString('en-IN')} sub="last 28 days · demo" hint="Times your profile was viewed on Search and Maps (demonstration data)." icon={<Search />} accent />
            <KpiCard label="Website clicks" value="186" sub="last 28 days · demo" hint="Clicks from the profile to your website." icon={<MousePointerClick />} />
            <KpiCard label="Calls" value="97" sub="last 28 days · demo" hint="Calls placed from the profile." icon={<Phone />} />
            <KpiCard label="Direction requests" value="64" sub="last 28 days · demo" hint="Requests for directions to your works." icon={<Navigation />} />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-8">
              <CardHeader title="Search & Maps interactions" description="Last 28 days · demonstration data" action={<LegendDots items={[{ label: 'Search', color: CHART.c1 }, { label: 'Maps', color: CHART.c2 }]} />} />
              <CardContent>
                <div className="h-60" role="img" aria-label="Profile views from Search and Maps">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke={CHART.grid} vertical={false} />
                      <XAxis dataKey="label" {...axisProps} minTickGap={28} />
                      <YAxis {...axisProps} width={44} />
                      <RTooltip content={<ChartTooltip />} />
                      <Area type="monotone" dataKey="search" name="Search" stroke={CHART.c1} fill={CHART.c1} fillOpacity={0.12} strokeWidth={2} />
                      <Area type="monotone" dataKey="maps" name="Maps" stroke={CHART.c2} fill={CHART.c2} fillOpacity={0.06} strokeWidth={1.75} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card className="xl:col-span-4">
              <CardHeader title="Reviews" description="Sample reviews for illustration" />
              <CardContent className="grid gap-4">
                <div className="flex items-center gap-4">
                  <p className="font-display text-5xl font-semibold tabular-nums">4.8</p>
                  <div>
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className={cn('size-4', n <= 5 ? 'fill-primary text-primary' : '')} aria-hidden />
                      ))}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">42 reviews · demo</p>
                  </div>
                </div>
                <ul className="grid gap-1">
                  {[
                    [5, 34],
                    [4, 6],
                    [3, 1],
                    [2, 1],
                    [1, 0],
                  ].map(([stars, n]) => (
                    <li key={stars} className="grid grid-cols-[1rem_minmax(0,1fr)_1.5rem] items-center gap-2 text-xs">
                      <span className="tabular-nums">{stars}</span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${(n / 42) * 100}%` }} />
                      </span>
                      <span className="text-right text-muted-foreground tabular-nums">{n}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-5">
              <CardHeader title="Business information" action={<Badge tone="success" size="sm" dot>Verified (demo)</Badge>} />
              <CardContent>
                <dl className="grid gap-3 text-[13px]">
                  <div className="grid gap-0.5">
                    <dt className="text-xs text-muted-foreground">Name & category</dt>
                    <dd className="font-semibold">
                      {google.businessName} · {google.category}
                    </dd>
                    <dd className="text-xs text-muted-foreground">{google.additionalCategories.join(' · ')}</dd>
                  </div>
                  <div className="flex gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <dd>{google.address}</dd>
                  </div>
                  <div className="flex gap-2">
                    <Phone className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <dd className="tabular-nums">{google.phone}</dd>
                  </div>
                  <div className="flex gap-2">
                    <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <dd>{google.website}</dd>
                  </div>
                  <div className="grid gap-1 border-t border-border pt-3">
                    <dt className="text-xs text-muted-foreground">Hours</dt>
                    {google.hours.map((h) => (
                      <dd key={h.day} className="flex justify-between">
                        <span>{h.day}</span>
                        <span className="tabular-nums">{h.closed ? 'Closed' : `${h.open} – ${h.close}`}</span>
                      </dd>
                    ))}
                  </div>
                  <div className="grid gap-1 border-t border-border pt-3">
                    <dt className="text-xs text-muted-foreground">Service area</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {google.serviceArea.map((a) => (
                        <Badge key={a} tone="neutral" size="sm">
                          {a}
                        </Badge>
                      ))}
                    </dd>
                  </div>
                </dl>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => { setGoogle({ phone: company.phone, hours: company.hours, address: `${company.address.line1}, ${company.address.city}, ${company.address.state} ${company.address.pincode}` }); toast.success('Profile details aligned with Company Settings', { description: 'In production this would push the update to Google.' }) }}>
                  Sync from Company Settings
                </Button>
              </CardContent>
            </Card>
            <Card className="xl:col-span-7">
              <CardHeader title="Recent reviews" description="Sample content" />
              <ul className="divide-y divide-border border-t border-border">
                {sampleReviews.map((r) => (
                  <li key={r.name} className="flex gap-3 px-5 py-4">
                    <Avatar name={r.name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="font-semibold">{r.name}</span>
                        <span className="flex">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn('size-3', n <= r.rating ? 'fill-primary text-primary' : 'text-border-strong')} aria-hidden />)}</span>
                        <span className="text-xs text-muted-foreground">{r.when} days ago</span>
                      </p>
                      <p className="mt-1 text-[13.5px] leading-relaxed">{r.text}</p>
                      <Button variant="link" size="xs" className="mt-1" onClick={() => toast.message('Replying to reviews requires a connected profile')}>
                        Reply
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <Card>
            <CardHeader title="Business photographs" description={`${google.photos.length} photos`} />
            <CardContent>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {google.photos.map((p) => (
                  <li key={p}>
                    <Img src={p} alt="" sizes="200px" wrapperClassName="aspect-square rounded-md" />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Location on Google Maps" />
            <CardContent>
              <iframe title="Business location on Google Maps" src={mapsEmbedUrl(company.mapQuery)} loading="lazy" className="aspect-[21/9] min-h-64 w-full rounded-md border-0 grayscale-[0.4]" />
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
