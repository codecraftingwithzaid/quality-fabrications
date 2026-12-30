import * as React from 'react'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { Img } from '@/components/media/img'
import { Reveal, RevealGroup, RevealItem } from '../components/motion'
import { PageHeroDark, SectionHeader } from '../components/page'
import { DimensionLine } from '../components/primitives'
import { FinalCta } from '../sections/closing'

const flow = ['Material yard', 'Cutting', 'Forming', 'Welding & assembly', 'Blasting & painting', 'Inspection', 'Dispatch']

export default function InfrastructurePage() {
  useSeo('/infrastructure')
  const infra = useContent((s) => s.content.infrastructure)
  const machinesAll = useContent((s) => s.machines)
  const machines = React.useMemo(() => machinesAll.filter((m) => m.visible), [machinesAll])
  const groups = React.useMemo(() => {
    const map = new Map<string, typeof machines>()
    machines.forEach((m) => map.set(m.category, [...(map.get(m.category) ?? []), m]))
    return [...map.entries()]
  }, [machines])

  return (
    <>
      <PageHeroDark crumbs={[{ label: 'Machinery & Infrastructure' }]} eyebrow="Machinery & infrastructure" index="01" title="The works behind every structure." image="factory-skylight" focal="50% 45%" intro={<p>{infra.intro}</p>} />

      <section className="bg-ink text-paper" aria-label="Facility figures">
        <div className="container-site">
          <dl className="grid grid-cols-2 border-t border-white/10 lg:grid-cols-4">
            {infra.facts.map((f, i) => (
              <div key={f.label} className={cn('min-w-0 py-8 sm:py-12', i % 2 === 1 && 'border-l border-white/10 pl-4 sm:pl-8', i >= 2 && 'border-t border-white/10 lg:border-t-0', i > 0 && 'lg:border-l lg:pl-8', i % 2 === 0 && 'pr-4')}>
                <dt className="eyebrow text-steel-400">{f.label}</dt>
                <dd className="mt-3 font-display text-[clamp(1.5rem,1rem+2vw,2.75rem)] leading-tight font-light tracking-[-0.03em]">{f.value}</dd>
              </div>
            ))}
          </dl>
          <p className="pb-8 text-[11px] text-steel-400">Capacities shown are illustrative and editable in Website Management.</p>
        </div>
      </section>

      <section className="bg-paper py-24 sm:py-28 lg:py-36" aria-labelledby="flow-heading">
        <div className="container-site">
          <SectionHeader index="02" eyebrow="Material flow" title="Steel moves one way through the shop." id="flow-heading" aside="The layout follows the process, so material never doubles back. That keeps handling safe and lead times short." />
          <ol className="mt-16 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:grid-cols-7">
            {flow.map((f, i) => (
              <Reveal as="li" key={f} delay={i * 0.05}>
                <DimensionLine label={String(i + 1).padStart(2, '0')} className="text-copper" />
                <p className="mt-5 font-display text-[18px] leading-tight font-medium">{f}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-paper pb-24 sm:pb-28 lg:pb-36" aria-label="Equipment">
        <div className="container-site grid gap-20 lg:gap-28">
          {groups.map(([category, items], gi) => (
            <div key={category} className="grid gap-8 border-t border-ink/12 pt-10 lg:grid-cols-12 lg:gap-8">
              <Reveal className="lg:col-span-3">
                <p className="spec text-sm text-copper">{String(gi + 1).padStart(2, '0')}</p>
                <h2 className="mt-3 font-display text-[30px] leading-tight font-medium tracking-tight">{category}</h2>
              </Reveal>
              <RevealGroup className="grid gap-10 sm:grid-cols-2 lg:col-span-9">
                {items.map((m) => (
                  <RevealItem key={m.id}>
                    <figure>
                      <Img src={m.image} sizes="(min-width: 1024px) 36vw, (min-width: 640px) 46vw, 100vw" wrapperClassName="aspect-[4/3] bg-graphite-800" />
                      <figcaption className="mt-5 grid gap-2">
                        <p className="font-display text-[22px] leading-tight font-medium tracking-tight">{m.name}</p>
                        <p className="spec text-[14px] text-ink">{m.spec}</p>
                        <p className="text-[15px] leading-relaxed text-stone-600">{m.detail}</p>
                      </figcaption>
                    </figure>
                  </RevealItem>
                ))}
              </RevealGroup>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-ink py-24 text-paper sm:py-28" aria-labelledby="gallery-heading">
        <div className="container-site">
          <SectionHeader index="03" eyebrow="On the floor" title="A working day at the works." tone="light" id="gallery-heading" />
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-6">
            {[
              ['factory-hall', 'lg:col-span-7', 'aspect-[16/10]'],
              ['spreader-beam', 'lg:col-span-5', 'aspect-[4/3] lg:aspect-auto lg:h-full'],
              ['steel-angles', 'lg:col-span-4', 'aspect-square'],
              ['grinding-sparks', 'lg:col-span-4', 'aspect-square'],
              ['truck-dispatch', 'sm:col-span-2 lg:col-span-4', 'aspect-[16/10] lg:aspect-square'],
            ].map(([src, span, aspect], i) => (
              <Reveal key={src} delay={i * 0.05} className={span}>
                <Img src={src!} sizes="(min-width: 1024px) 50vw, 100vw" wrapperClassName={aspect} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <FinalCta index="04" image="plasma-dark" />
    </>
  )
}
