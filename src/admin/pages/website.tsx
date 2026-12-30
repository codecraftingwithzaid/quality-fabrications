import * as React from 'react'
import { toast } from 'sonner'
import { ExternalLink, ImageIcon, Plus, Trash2 } from 'lucide-react'
import type { CompanyProfile, Industry, Machine, SiteContent } from '@/data/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { Checkbox, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Img } from '@/components/media/img'
import { Card, CardContent, CardHeader } from '@/components/ui/surface'
import { useAdminTitle } from '@/lib/seo'
import { cn, slugify, uid } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { DemoNote, PageHeader } from '../components/bits'
import { useUnsavedGuard } from '../components/doc-actions'
import { ImageManager, KeyValueEditor, PhotoPicker, SaveBar, StringListEditor } from '../components/editors'

function TF({ label, value, onChange, multiline, rows = 3, hint, max, className }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; rows?: number; hint?: string; max?: number; className?: string }) {
  const counter = max ? `${value.length}/${max}` : undefined
  return (
    <Field label={label} hint={[hint, counter].filter(Boolean).join(' · ') || undefined} className={className}>
      {multiline ? <Textarea rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} /> : <Input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}

function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="grid gap-2">
      <p className="text-[13px] font-semibold">{label}</p>
      <div className="flex items-center gap-3">
        <Img src={value} alt="" sizes="160px" wrapperClassName="aspect-[4/3] w-32 shrink-0 rounded-md" />
        <div className="grid gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            <ImageIcon /> Change image
          </Button>
          <p className="text-xs text-muted-foreground">Choose from the photo library.</p>
        </div>
      </div>
      <PhotoPicker open={open} onOpenChange={setOpen} onPick={([k]) => k && onChange(k)} />
    </div>
  )
}

type Contact = Pick<CompanyProfile, 'phone' | 'whatsapp' | 'email' | 'address' | 'hours' | 'mapQuery'>

export default function WebsitePage() {
  useAdminTitle('Website Management')
  const store = useContent()
  const pickContact = (c: CompanyProfile): Contact => ({ phone: c.phone, whatsapp: c.whatsapp, email: c.email, address: c.address, hours: c.hours, mapQuery: c.mapQuery })
  const [content, setContent] = React.useState<SiteContent>(store.content)
  const [industries, setIndustries] = React.useState<Industry[]>(store.industries)
  const [machines, setMachines] = React.useState<Machine[]>(store.machines)
  const [contact, setContact] = React.useState<Contact>(pickContact(store.company))
  const original = React.useMemo(() => JSON.stringify([store.content, store.industries, store.machines, pickContact(store.company)]), [store.content, store.industries, store.machines, store.company])
  const dirty = JSON.stringify([content, industries, machines, contact]) !== original
  const guard = useUnsavedGuard(dirty)

  const set = <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => setContent((c) => ({ ...c, [key]: value }))
  const save = () => {
    ;(Object.keys(content) as (keyof SiteContent)[]).forEach((k) => store.setContent(k, content[k] as never))
    industries.forEach((i) => store.upsertIndustry(i))
    store.machines.filter((m) => !machines.some((x) => x.id === m.id)).forEach((m) => store.removeMachine(m.id))
    machines.forEach((m) => store.upsertMachine(m))
    store.updateCompany(contact)
    guard.release()
    toast.success('Website updated', { description: 'Changes are live on the public site.', action: { label: 'View site', onClick: () => window.open('/', '_blank') } })
  }
  const reset = () => {
    setContent(store.content)
    setIndustries(store.industries)
    setMachines(store.machines)
    setContact(pickContact(store.company))
  }
  const hero = content.hero

  return (
    <>
      <PageHeader
        title="Website Management"
        description="Edit the public website’s pages, sections, contact details and search metadata."
        actions={
          <>
            <Button asChild variant="outline">
              <a href="/" target="_blank" rel="noreferrer">
                <ExternalLink /> View website
              </a>
            </Button>
            <Button onClick={save} disabled={!dirty}>
              Publish changes
            </Button>
          </>
        }
      />
      <Tabs defaultValue="home">
        <TabsList className="mb-5">
          {[
            ['home', 'Homepage'],
            ['sections', 'Sections'],
            ['about', 'About page'],
            ['industries', 'Industries'],
            ['gallery', 'Machinery gallery'],
            ['faqs', 'FAQs'],
            ['contact', 'Contact details'],
            ['seo', 'SEO'],
          ].map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="home" className="grid gap-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader title="Hero" description="The first screen of the homepage." />
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <TF label="Eyebrow" value={hero.eyebrow} onChange={(v) => set('hero', { ...hero, eyebrow: v })} max={90} className="sm:col-span-2" />
                <TF label="Headline — first line" value={hero.headlineA} onChange={(v) => set('hero', { ...hero, headlineA: v })} max={40} hint="Shown in bold" />
                <TF label="Headline — second line" value={hero.headlineB} onChange={(v) => set('hero', { ...hero, headlineB: v })} max={40} hint="Shown in light weight" />
                <TF label="Supporting copy" value={hero.copy} onChange={(v) => set('hero', { ...hero, copy: v })} multiline max={220} className="sm:col-span-2" />
                <TF label="Primary button" value={hero.primaryCta} onChange={(v) => set('hero', { ...hero, primaryCta: v })} max={32} />
                <TF label="Secondary button" value={hero.secondaryCta} onChange={(v) => set('hero', { ...hero, secondaryCta: v })} max={32} />
                <ImageField label="Hero photograph" value={hero.image} onChange={(v) => set('hero', { ...hero, image: v })} />
                <TF label="Image caption" value={hero.caption} onChange={(v) => set('hero', { ...hero, caption: v })} max={80} />
              </CardContent>
            </Card>
            <Card className="xl:col-span-5">
              <CardHeader title="Preview" description="Approximate desktop rendering" />
              <CardContent>
                <div className="relative overflow-hidden rounded-md bg-[#0b0c0e] p-5 text-[#f5f3ef]">
                  <Img src={hero.image} alt="" sizes="400px" wrapperClassName="absolute inset-y-0 right-0 w-[55%] opacity-80" />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0b0c0e] via-[#0b0c0e]/80 to-transparent" />
                  <div className="relative">
                    <p className="font-display text-[8px] tracking-[0.16em] text-[#c5c8cc] uppercase">{hero.eyebrow}</p>
                    <p className="mt-3 font-display text-[30px] leading-[0.9] font-semibold tracking-[-0.04em] uppercase">{hero.headlineA}</p>
                    <p className="font-display text-[30px] leading-[0.9] font-light tracking-[-0.04em] text-[#9a9ea5] uppercase">{hero.headlineB}</p>
                    <p className="mt-3 max-w-[60%] text-[10px] leading-relaxed text-[#c5c8cc]">{hero.copy}</p>
                    <div className="mt-3 flex gap-2">
                      <span className="bg-[#b4541c] px-2.5 py-1.5 font-display text-[8px] tracking-[0.12em] uppercase">{hero.primaryCta}</span>
                      <span className="px-2.5 py-1.5 font-display text-[8px] tracking-[0.12em] uppercase ring-1 ring-white/30">{hero.secondaryCta}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader title="Trust figures" description="The four statistics below the hero, also used on the About page." action={<Badge tone="warning" size="sm">Illustrative values</Badge>} />
            <CardContent className="grid gap-4">
              <div className="grid gap-3 lg:grid-cols-2">
                {content.stats.map((s, i) => (
                  <div key={s.id} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[6rem_5rem_minmax(0,1fr)]">
                    <Field label="Value">
                      <Input inputMode="numeric" value={String(s.value)} onChange={(e) => set('stats', content.stats.map((x, j) => (j === i ? { ...x, value: Number(e.target.value.replace(/\D/g, '')) || 0 } : x)))} />
                    </Field>
                    <Field label="Suffix">
                      <Input value={s.suffix} maxLength={6} onChange={(e) => set('stats', content.stats.map((x, j) => (j === i ? { ...x, suffix: e.target.value } : x)))} />
                    </Field>
                    <Field label="Label">
                      <Input value={s.label} onChange={(e) => set('stats', content.stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                    </Field>
                    <Field label="Description" className="sm:col-span-3">
                      <Input value={s.description} onChange={(e) => set('stats', content.stats.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                    </Field>
                  </div>
                ))}
              </div>
              <label className="flex items-start gap-3 rounded-md bg-muted/60 p-3 text-[13px]">
                <Switch checked={content.showSampleLabels} onCheckedChange={(v) => set('showSampleLabels', v)} />
                <span>
                  <span className="block font-semibold">Show “illustrative figures” note on the website</span>
                  <span className="text-muted-foreground">Turn off once the figures above are verified. Sample testimonials stay labelled until you mark them as real.</span>
                </span>
              </label>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sections" className="grid gap-4">
          <Card>
            <CardHeader title="About (homepage section)" />
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <TF label="Heading" value={content.about.heading} onChange={(v) => set('about', { ...content.about, heading: v })} multiline rows={2} className="lg:col-span-2" />
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Paragraphs</p>
                <StringListEditor value={content.about.body} onChange={(body) => set('about', { ...content.about, body })} multiline addLabel="Add paragraph" />
              </div>
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Key points</p>
                <StringListEditor value={content.about.points} onChange={(points) => set('about', { ...content.about, points })} addLabel="Add point" />
              </div>
              <ImageField label="Main image" value={content.about.image} onChange={(image) => set('about', { ...content.about, image })} />
              <ImageField label="Detail image" value={content.about.detailImage} onChange={(detailImage) => set('about', { ...content.about, detailImage })} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Why choose us" description="Six reasons, each with a short proof line." />
            <CardContent className="grid gap-3 lg:grid-cols-2">
              {content.why.map((w, i) => (
                <div key={w.id} className="grid gap-3 rounded-md border border-border p-3">
                  <Field label={`Reason ${String(i + 1).padStart(2, '0')}`}>
                    <Input value={w.title} onChange={(e) => set('why', content.why.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                  </Field>
                  <Textarea aria-label={`Reason ${i + 1} text`} rows={2} value={w.text} onChange={(e) => set('why', content.why.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                  <Input aria-label={`Reason ${i + 1} proof`} value={w.proof} onChange={(e) => set('why', content.why.map((x, j) => (j === i ? { ...x, proof: e.target.value } : x)))} placeholder="Proof line" />
                </div>
              ))}
            </CardContent>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Quality & safety" />
              <CardContent className="grid gap-4">
                <TF label="Introduction" value={content.quality.intro} onChange={(intro) => set('quality', { ...content.quality, intro })} multiline />
                <div className="grid gap-2">
                  <p className="text-[13px] font-semibold">Documents supplied at dispatch</p>
                  <StringListEditor value={content.quality.documents} onChange={(documents) => set('quality', { ...content.quality, documents })} />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader title="Final call to action" />
              <CardContent className="grid gap-4">
                <TF label="Heading" value={content.cta.heading} onChange={(heading) => set('cta', { ...content.cta, heading })} max={48} />
                <TF label="Copy" value={content.cta.copy} onChange={(copy) => set('cta', { ...content.cta, copy })} multiline max={200} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="about" className="grid gap-4">
          <Card>
            <CardHeader title="About Us page" />
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <TF label="Page heading" value={content.aboutPage.heading} onChange={(heading) => set('aboutPage', { ...content.aboutPage, heading })} />
              <TF label="Introduction" value={content.aboutPage.intro} onChange={(intro) => set('aboutPage', { ...content.aboutPage, intro })} multiline />
              <div className="grid gap-2 lg:col-span-2">
                <p className="text-[13px] font-semibold">Our story</p>
                <StringListEditor value={content.aboutPage.story} onChange={(story) => set('aboutPage', { ...content.aboutPage, story })} multiline addLabel="Add paragraph" />
              </div>
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Values</p>
                {content.aboutPage.values.map((v, i) => (
                  <div key={i} className="grid gap-2 rounded-md border border-border p-3">
                    <Input aria-label={`Value ${i + 1}`} value={v.title} onChange={(e) => set('aboutPage', { ...content.aboutPage, values: content.aboutPage.values.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                    <Textarea aria-label={`Value ${i + 1} text`} rows={2} value={v.text} onChange={(e) => set('aboutPage', { ...content.aboutPage, values: content.aboutPage.values.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                  </div>
                ))}
              </div>
              <div className="grid content-start gap-2">
                <p className="text-[13px] font-semibold">How we work</p>
                {content.aboutPage.approach.map((v, i) => (
                  <div key={i} className="grid gap-2 rounded-md border border-border p-3">
                    <Input aria-label={`Step ${i + 1}`} value={v.title} onChange={(e) => set('aboutPage', { ...content.aboutPage, approach: content.aboutPage.approach.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                    <Textarea aria-label={`Step ${i + 1} text`} rows={2} value={v.text} onChange={(e) => set('aboutPage', { ...content.aboutPage, approach: content.aboutPage.approach.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="industries" className="grid gap-4">
          {[...industries]
            .sort((a, b) => a.order - b.order)
            .map((ind, i) => (
              <Card key={ind.id}>
                <CardHeader title={ind.name || 'New industry'} eyebrow={`Industry ${String(i + 1).padStart(2, '0')}`} action={<label className="flex items-center gap-2 text-[13px] font-semibold"><Switch checked={ind.visible} onCheckedChange={(v) => setIndustries(industries.map((x) => (x.id === ind.id ? { ...x, visible: v } : x)))} /> Visible</label>} />
                <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_14rem]">
                  <div className="grid content-start gap-4">
                    <TF label="Name" value={ind.name} onChange={(name) => setIndustries(industries.map((x) => (x.id === ind.id ? { ...x, name, slug: slugify(name) } : x)))} />
                    <TF label="Summary" value={ind.summary} onChange={(summary) => setIndustries(industries.map((x) => (x.id === ind.id ? { ...x, summary } : x)))} multiline rows={2} />
                  </div>
                  <div className="grid content-start gap-4">
                    <TF label="Description" value={ind.description} onChange={(description) => setIndustries(industries.map((x) => (x.id === ind.id ? { ...x, description } : x)))} multiline rows={3} />
                    <div className="grid gap-2">
                      <p className="text-[13px] font-semibold">Typical work</p>
                      <StringListEditor value={ind.work} onChange={(work) => setIndustries(industries.map((x) => (x.id === ind.id ? { ...x, work } : x)))} />
                    </div>
                  </div>
                  <ImageField label="Image" value={ind.image} onChange={(image) => setIndustries(industries.map((x) => (x.id === ind.id ? { ...x, image } : x)))} />
                </CardContent>
              </Card>
            ))}
          <Button variant="outline" className="justify-self-start" onClick={() => setIndustries([...industries, { id: uid('ind'), slug: '', name: '', summary: '', description: '', image: 'factory-hall', work: [], visible: false, order: industries.length + 1 }])}>
            <Plus /> Add industry
          </Button>
        </TabsContent>

        <TabsContent value="gallery" className="grid gap-4">
          <Card>
            <CardHeader title="Infrastructure overview" description="Intro and facility figures on the homepage and infrastructure page." action={<Badge tone="warning" size="sm">Illustrative values</Badge>} />
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <TF label="Introduction" value={content.infrastructure.intro} onChange={(intro) => set('infrastructure', { ...content.infrastructure, intro })} multiline rows={4} />
              <div className="grid gap-2">
                <p className="text-[13px] font-semibold">Facility figures</p>
                <KeyValueEditor value={content.infrastructure.facts} onChange={(facts) => set('infrastructure', { ...content.infrastructure, facts })} />
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {machines.map((m) => (
              <Card key={m.id} className={cn(!m.visible && 'opacity-70')}>
                <CardContent className="grid gap-3 pt-5">
                  <ImageManager images={[m.image]} max={1} onChange={([image]) => setMachines(machines.map((x) => (x.id === m.id ? { ...x, image: image ?? 'factory-hall' } : x)))} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TF label="Name" value={m.name} onChange={(name) => setMachines(machines.map((x) => (x.id === m.id ? { ...x, name } : x)))} />
                    <TF label="Category" value={m.category} onChange={(category) => setMachines(machines.map((x) => (x.id === m.id ? { ...x, category } : x)))} />
                  </div>
                  <TF label="Specification" value={m.spec} onChange={(spec) => setMachines(machines.map((x) => (x.id === m.id ? { ...x, spec } : x)))} />
                  <TF label="Detail" value={m.detail} onChange={(detail) => setMachines(machines.map((x) => (x.id === m.id ? { ...x, detail } : x)))} multiline rows={2} />
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-[13px] font-semibold">
                      <Checkbox checked={m.visible} onCheckedChange={(v) => setMachines(machines.map((x) => (x.id === m.id ? { ...x, visible: !!v } : x)))} /> Show on website
                    </label>
                    <Button variant="ghost" size="sm" className="hover:text-danger" onClick={() => setMachines(machines.filter((x) => x.id !== m.id))}>
                      <Trash2 /> Remove
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Button variant="outline" className="justify-self-start" onClick={() => setMachines([...machines, { id: uid('m'), name: 'New machine', category: 'Cutting', spec: '', detail: '', image: 'factory-hall', visible: true }])}>
            <Plus /> Add machine
          </Button>
        </TabsContent>

        <TabsContent value="faqs">
          <Card>
            <CardHeader title="Frequently asked questions" description="Shown on the services and contact pages." />
            <CardContent className="grid gap-3">
              {content.faqs.map((f, i) => (
                <div key={f.id} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                  <Input aria-label={`Question ${i + 1}`} value={f.question} onChange={(e) => set('faqs', content.faqs.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))} className="font-semibold" />
                  <Input aria-label={`Category ${i + 1}`} value={f.category} onChange={(e) => set('faqs', content.faqs.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))} placeholder="Category" />
                  <Button variant="subtle" size="icon" aria-label="Remove FAQ" className="hover:text-danger" onClick={() => set('faqs', content.faqs.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                  <Textarea aria-label={`Answer ${i + 1}`} rows={2} value={f.answer} onChange={(e) => set('faqs', content.faqs.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} className="sm:col-span-3" />
                </div>
              ))}
              <Button variant="outline" className="justify-self-start" onClick={() => set('faqs', [...content.faqs, { id: uid('faq'), question: '', answer: '', category: 'General' }])}>
                <Plus /> Add FAQ
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contact">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader title="Contact details" description="Used in the header, footer, contact page, WhatsApp and call buttons." action={<Badge tone="warning" size="sm">Placeholders</Badge>} />
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <TF label="Phone" value={contact.phone} onChange={(phone) => setContact({ ...contact, phone })} />
                <TF label="WhatsApp number" value={contact.whatsapp} onChange={(whatsapp) => setContact({ ...contact, whatsapp })} hint="Include the country code." />
                <TF label="Email" value={contact.email} onChange={(email) => setContact({ ...contact, email })} className="sm:col-span-2" />
                <TF label="Address line" value={contact.address.line1} onChange={(line1) => setContact({ ...contact, address: { ...contact.address, line1 } })} className="sm:col-span-2" />
                <TF label="City" value={contact.address.city} onChange={(city) => setContact({ ...contact, address: { ...contact.address, city } })} />
                <TF label="PIN code" value={contact.address.pincode} onChange={(pincode) => setContact({ ...contact, address: { ...contact.address, pincode } })} />
                <TF label="Google Maps search text" value={contact.mapQuery} onChange={(mapQuery) => setContact({ ...contact, mapQuery })} hint="Used for the map embed and directions link." className="sm:col-span-2" />
              </CardContent>
            </Card>
            <Card className="xl:col-span-5">
              <CardHeader title="Working hours" />
              <CardContent className="grid gap-2">
                {contact.hours.map((h, i) => (
                  <div key={h.day} className="grid grid-cols-[6rem_auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 text-[13px]">
                    <span className="font-semibold">{h.day}</span>
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Checkbox checked={!h.closed} onCheckedChange={(v) => setContact({ ...contact, hours: contact.hours.map((x, j) => (j === i ? { ...x, closed: !v, open: x.open || '09:30', close: x.close || '18:30' } : x)) })} aria-label={`${h.day} open`} /> Open
                    </label>
                    <Input type="time" aria-label={`${h.day} opening time`} value={h.open} disabled={h.closed} onChange={(e) => setContact({ ...contact, hours: contact.hours.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)) })} className="h-8" />
                    <Input type="time" aria-label={`${h.day} closing time`} value={h.close} disabled={h.closed} onChange={(e) => setContact({ ...contact, hours: contact.hours.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)) })} className="h-8" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="seo" className="grid gap-4">
          <DemoNote>The site is a single-page app; for best indexing in production, pre-render these pages or serve them from a server-rendered framework. Titles should stay under 60 characters and descriptions under 160.</DemoNote>
          {content.seo.map((s, i) => (
            <Card key={s.path}>
              <CardContent className="grid gap-4 pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="grid gap-3">
                  <p className="flex items-center gap-2 text-[13px] font-semibold">
                    {s.label} <span className="font-normal text-muted-foreground tabular-nums">{s.path}</span>
                  </p>
                  <Field label="Title" hint={`${s.title.length}/60`} error={s.title.length > 60 ? `Title is ${s.title.length - 60} characters too long for search results` : undefined}>
                    <Input value={s.title} onChange={(e) => set('seo', content.seo.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                  </Field>
                  <Field label="Meta description" hint={`${s.description.length}/160`} error={s.description.length > 160 ? 'Shorten the description to 160 characters' : undefined}>
                    <Textarea rows={2} value={s.description} onChange={(e) => set('seo', content.seo.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                  </Field>
                </div>
                <div className="rounded-md border border-border bg-white p-4 text-left dark:bg-[#1f1f1f]" aria-label="Search result preview">
                  <p className="text-[12px] text-[#4d5156] dark:text-[#bdc1c6]">qualityfabrications.in{s.path === '/' ? '' : ` › ${s.path.slice(1)}`}</p>
                  <p className="mt-1 line-clamp-1 text-[18px] leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">{s.title || 'Page title'}</p>
                  <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[#4d5156] dark:text-[#bdc1c6]">{s.description || 'Meta description'}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
      <SaveBar dirty={dirty} onSave={save} onReset={reset} label="Publish changes" />
      {guard.dialog}
    </>
  )
}
