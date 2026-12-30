import * as React from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Check } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'
import { Img } from '@/components/media/img'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/controls'
import { Reveal } from '../components/motion'
import { PageHeroDark, SectionHeader } from '../components/page'
import { ArrowLink, PlateLink } from '../components/primitives'
import { FinalCta } from '../sections/closing'

const processSteps = [
  ['Enquiry & drawings', 'Share drawings, sketches or site photographs with your requirement.'],
  ['Review & site visit', 'An engineer studies the scope and visits the site where needed.'],
  ['Quotation', 'A clear commercial offer with scope, exclusions and schedule.'],
  ['Shop drawings', 'Detailing and connection drawings issued for your approval.'],
  ['Fabrication & QC', 'Production with stage-wise inspection and progress updates.'],
  ['Dispatch & erection', 'Marked, packed and erected by our supervised crews.'],
]

export default function ServicesPage() {
  useSeo('/services')
  const all = useContent((s) => s.services)
  const faqs = useContent((s) => s.content.faqs)
  const services = React.useMemo(() => sortedVisible(all), [all])

  return (
    <>
      <PageHeroDark
        crumbs={[{ label: 'Services' }]}
        eyebrow="Services"
        index="01"
        title="Fabrication capabilities, end to end."
        image="torch-cutting"
        focal="50% 60%"
        intro={<p>Six disciplines, one workshop and one accountable team, from cutting the first plate to tightening the last bolt on site.</p>}
      >
        <div className="flex flex-col gap-3 xs:flex-row">
          <PlateLink to="/request-quote" size="md">
            Request a quote
          </PlateLink>
        </div>
      </PageHeroDark>

      <section className="bg-paper py-24 sm:py-28 lg:py-36" aria-label="All services">
        <div className="container-site grid gap-24 lg:gap-36">
          {services.map((s, i) => {
            const flip = i % 2 === 1
            return (
              <article key={s.id} className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8" aria-labelledby={`svc-${s.slug}`}>
                <Reveal className={cn('lg:col-span-7', flip && 'lg:order-2 lg:col-start-6')}>
                  <Link to={`/services/${s.slug}`} className="group block overflow-hidden" tabIndex={-1} aria-hidden>
                    <Img src={s.image} sizes="(min-width: 1024px) 56vw, 100vw" wrapperClassName={cn('aspect-[4/3] lg:aspect-[16/11]', flip ? 'chamfer-br' : '[--chamfer:44px] chamfer')} className="transition-transform duration-[1.4s] ease-[var(--ease-brand)] group-hover:scale-[1.04]" />
                  </Link>
                </Reveal>
                <Reveal delay={0.1} className={cn('lg:col-span-5', flip ? 'lg:order-1 lg:col-span-4' : 'lg:col-start-9 lg:col-span-4')}>
                  <p className="spec text-sm text-copper">{String(i + 1).padStart(2, '0')}</p>
                  <h2 id={`svc-${s.slug}`} className="mt-4 font-display text-[clamp(1.9rem,1.3rem+1.6vw,2.9rem)] leading-[1.04] font-medium tracking-[-0.03em]">
                    {s.title}
                  </h2>
                  <p className="mt-5 text-[16px] leading-relaxed text-stone-600">{s.summary}</p>
                  <ul className="mt-7 grid gap-2.5 border-t border-ink/12 pt-6">
                    {s.capabilities.slice(0, 4).map((c) => (
                      <li key={c} className="flex items-start gap-3 text-[15px] text-ink">
                        <Check className="mt-1 size-4 shrink-0 text-copper" strokeWidth={2} aria-hidden />
                        {c}
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-ink/12 pt-6">
                    {s.specs.slice(0, 2).map((sp) => (
                      <div key={sp.label}>
                        <dt className="eyebrow text-stone-600">{sp.label}</dt>
                        <dd className="spec mt-1.5 text-[14px] text-ink">{sp.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-9 flex flex-wrap items-center gap-6">
                    <ArrowLink to={`/services/${s.slug}`}>Explore service</ArrowLink>
                    <Link to={`/request-quote?service=${s.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-copper">
                      Get a quote <ArrowUpRight className="size-4" strokeWidth={1.75} />
                    </Link>
                  </div>
                </Reveal>
              </article>
            )
          })}
        </div>
      </section>

      <section className="bg-graphite-900 py-24 text-paper sm:py-28 lg:py-36" aria-labelledby="process-heading">
        <div className="container-site">
          <SectionHeader index="02" eyebrow="Process" tone="light" id="process-heading" title="From enquiry to erection." aside="A predictable sequence, with an approval at every step that matters to you." />
          <ol className="mt-16 grid gap-px overflow-hidden bg-white/10 sm:grid-cols-2 lg:grid-cols-6">
            {processSteps.map(([t, d], i) => (
              <Reveal as="li" key={t} delay={i * 0.06} className="bg-graphite-900 p-6 lg:p-7">
                <span className="spec text-xs text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-10 font-display text-[19px] leading-tight font-medium">{t}</h3>
                <p className="mt-3 text-sm leading-relaxed text-steel-300">{d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-paper py-24 sm:py-28 lg:py-36" aria-labelledby="faq-heading">
        <div className="container-site grid gap-12 lg:grid-cols-12 lg:gap-8">
          <Reveal className="lg:col-span-4">
            <SectionHeader index="03" eyebrow="FAQ" title="Questions we hear often." id="faq-heading" className="lg:grid-cols-1" />
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-7 lg:col-start-6">
            <Accordion type="single" collapsible className="border-t border-ink/12">
              {faqs.map((f) => (
                <AccordionItem key={f.id} value={f.id} className="border-ink/12">
                  <AccordionTrigger className="font-display text-[19px] font-medium tracking-tight text-ink sm:text-[21px]">{f.question}</AccordionTrigger>
                  <AccordionContent className="max-w-2xl text-[15px] leading-relaxed text-stone-600">{f.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </section>

      <FinalCta index="04" />
    </>
  )
}
