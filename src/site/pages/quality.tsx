import { Crosshair, Droplets, FileCheck, Gauge, Layers, Ruler, ScanLine } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { useContent } from '@/store/content-store'
import { Img } from '@/components/media/img'
import { Reveal, RevealGroup, RevealItem } from '../components/motion'
import { PageHeroLight, SectionHeader } from '../components/page'
import { QualityProcess } from '../sections/capabilities'
import { FinalCta } from '../sections/closing'

const tools = [
  { icon: Ruler, name: 'Calipers & micrometers', text: 'Dimensional checks on cut, formed and machined parts.' },
  { icon: Gauge, name: 'Weld gauges', text: 'Fillet size, reinforcement and undercut on finished welds.' },
  { icon: Layers, name: 'DFT meter', text: 'Dry film thickness readings recorded per member.' },
  { icon: ScanLine, name: 'UT thickness gauge', text: 'Plate and section thickness verification on receipt.' },
  { icon: Droplets, name: 'Dye penetrant kits', text: 'Surface crack detection where the specification requires it.' },
  { icon: Crosshair, name: 'Levels & total station support', text: 'Alignment and levels during trial assembly and erection.' },
]

export default function QualityPage() {
  useSeo('/quality-safety')
  const quality = useContent((s) => s.content.quality)
  return (
    <>
      <PageHeroLight crumbs={[{ label: 'Quality & Safety' }]} eyebrow="Quality & safety" index="01" title="Checked, recorded and safe by design." intro={<p>{quality.intro}</p>}>
        <Reveal className="mt-16 grid gap-4 sm:grid-cols-12 lg:mt-24 lg:gap-6">
          <Img src="cmm-probe" priority sizes="(min-width: 640px) 60vw, 100vw" wrapperClassName="aspect-[4/3] sm:col-span-7 sm:aspect-auto sm:h-full" />
          <div className="grid gap-4 sm:col-span-5 lg:gap-6">
            <Img src="caliper-digital" sizes="40vw" wrapperClassName="aspect-[4/3]" />
            <Img src="helmet-rack" sizes="40vw" wrapperClassName="aspect-[4/3]" />
          </div>
        </Reveal>
      </PageHeroLight>

      <QualityProcess index="02" />

      <section className="bg-paper-100 py-24 sm:py-28 lg:py-36" aria-labelledby="tools-heading">
        <div className="container-site">
          <SectionHeader index="03" eyebrow="Inspection equipment" title="The tools behind every report." id="tools-heading" aside="Measurement equipment is maintained and checked regularly, and the readings go into the record that travels with your steel." />
          <RevealGroup className="mt-16 grid gap-px bg-ink/12 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((t) => (
              <RevealItem key={t.name} className="bg-paper-100 p-7 lg:p-9">
                <t.icon className="size-6 text-copper" strokeWidth={1.5} aria-hidden />
                <h3 className="mt-8 font-display text-[21px] font-medium tracking-tight">{t.name}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-stone-600">{t.text}</p>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      <section className="bg-ink py-24 text-paper sm:py-28 lg:py-36" aria-labelledby="docs-heading">
        <div className="container-site grid gap-14 lg:grid-cols-12 lg:gap-8">
          <Reveal className="lg:col-span-5">
            <SectionHeader index="04" eyebrow="Documentation" title="What you receive at dispatch." tone="light" id="docs-heading" className="lg:grid-cols-1" />
            <p className="mt-6 max-w-md text-[16px] leading-relaxed text-steel-300">Ask us for the inspection and test plan for your project. We agree hold points and witness inspections before production begins.</p>
          </Reveal>
          <RevealGroup as="ol" className="lg:col-span-6 lg:col-start-7">
            {quality.documents.map((d, i) => (
              <RevealItem as="li" key={d} className="flex items-center gap-5 border-b border-white/10 py-5 first:border-t">
                <span className="spec w-8 text-xs text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                <FileCheck className="size-5 shrink-0 text-steel-300" strokeWidth={1.5} aria-hidden />
                <span className="text-[16px] font-medium">{d}</span>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      <FinalCta index="05" image="caliper-lathe" />
    </>
  )
}
