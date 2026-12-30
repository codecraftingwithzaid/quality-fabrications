import * as React from 'react'
import { Link, useParams } from 'react-router'
import { ArrowUpRight, Check, Phone } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { telHref } from '@/lib/utils'
import { publishedProjects, sortedVisible, useContent } from '@/store/content-store'
import { Img } from '@/components/media/img'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/controls'
import { Reveal, RevealGroup, RevealItem } from '../components/motion'
import { PageHeroDark, SectionHeader } from '../components/page'
import { Eyebrow, PlateLink } from '../components/primitives'
import { ProjectCard } from '../sections/projects'
import { FinalCta } from '../sections/closing'
import NotFoundPage from './not-found'

export default function ServiceDetailPage() {
  const { slug } = useParams()
  const all = useContent((s) => s.services)
  const industries = useContent((s) => s.industries)
  const portfolio = useContent((s) => s.portfolio)
  const company = useContent((s) => s.company)
  const services = React.useMemo(() => sortedVisible(all), [all])
  const service = services.find((s) => s.slug === slug)
  useSeo(`/services/${slug}`, service ? { title: `${service.title} in Indore | Quality Fabrications`, description: service.summary } : undefined)
  if (!service) return <NotFoundPage />

  const related = publishedProjects(portfolio).filter((p) => p.serviceIds.includes(service.id)).slice(0, 3)
  const serviceIndustries = industries.filter((i) => service.industries.includes(i.id))
  const others = services.filter((s) => s.id !== service.id)

  return (
    <>
      <PageHeroDark crumbs={[{ label: 'Services', to: '/services' }, { label: service.title }]} eyebrow={service.shortTitle} index={String(service.order).padStart(2, '0')} title={service.title} image={service.image} intro={<p>{service.summary}</p>}>
        <div className="flex flex-col gap-3 xs:flex-row lg:flex-col xl:flex-row">
          <PlateLink to={`/request-quote?service=${service.slug}`} size="md">
            Quote this service
          </PlateLink>
          <a href={telHref(company.phone)} className="inline-flex h-12 items-center justify-center gap-2 px-5 text-sm font-semibold text-paper ring-1 ring-white/30 ring-inset hover:bg-white/8">
            <Phone className="size-4" strokeWidth={1.75} /> {company.phone}
          </a>
        </div>
      </PageHeroDark>

      <section className="bg-paper py-24 sm:py-28 lg:py-36" aria-labelledby="overview-heading">
        <div className="container-site grid gap-14 lg:grid-cols-12 lg:gap-8">
          <Reveal className="lg:col-span-5">
            <Eyebrow index="01">Overview</Eyebrow>
            <h2 id="overview-heading" className="mt-7 font-display text-[clamp(1.6rem,1.2rem+1.2vw,2.4rem)] leading-[1.2] font-normal tracking-[-0.02em]">
              {service.description}
            </h2>
          </Reveal>
          <div className="lg:col-span-6 lg:col-start-7">
            <Reveal>
              <p className="eyebrow text-stone-600">What we deliver</p>
            </Reveal>
            <RevealGroup as="ul" className="mt-6 grid border-t border-ink/12 sm:grid-cols-2 sm:gap-x-8">
              {service.capabilities.map((c) => (
                <RevealItem as="li" key={c} className="flex items-start gap-3 border-b border-ink/12 py-4 text-[15px] font-medium">
                  <Check className="mt-0.5 size-4 shrink-0 text-copper" strokeWidth={2} aria-hidden />
                  {c}
                </RevealItem>
              ))}
            </RevealGroup>

            <Reveal className="mt-14">
              <div className="flex items-baseline justify-between gap-4">
                <p className="eyebrow text-stone-600">Typical specifications</p>
                <p className="text-[12px] text-stone-500">Indicative — confirmed per project</p>
              </div>
              <dl className="mt-5 border-t border-ink">
                {service.specs.map((sp) => (
                  <div key={sp.label} className="grid grid-cols-1 gap-1 border-b border-ink/12 py-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
                    <dt className="eyebrow text-stone-600">{sp.label}</dt>
                    <dd className="spec text-[15px] text-ink">{sp.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </div>
      </section>

      {service.gallery.length > 0 && (
        <section className="bg-paper pb-24 sm:pb-28 lg:pb-36" aria-label={`${service.title} gallery`}>
          <div className="container-site grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-6">
            {service.gallery.slice(0, 4).map((g, i) => (
              <Reveal key={g} delay={i * 0.06} className={['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-5', 'lg:col-span-7'][i]}>
                <Img src={g} sizes="(min-width: 1024px) 56vw, 50vw" wrapperClassName={['aspect-[16/10]', 'aspect-[4/3] lg:aspect-auto lg:h-full', 'aspect-[4/3]', 'aspect-[16/10]'][i]} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="bg-paper-100 py-24 sm:py-28 lg:py-36" aria-labelledby="related-heading">
          <div className="container-site">
            <SectionHeader index="02" eyebrow="Related projects" title={`${service.shortTitle} in practice.`} id="related-heading" />
            <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-x-8 lg:grid-cols-3">
              {related.map((p, i) => (
                <Reveal key={p.id} delay={i * 0.08} className={i === 1 ? 'md:mt-16' : ''}>
                  <ProjectCard project={p} aspect={i === 1 ? 'aspect-[4/5]' : 'aspect-[4/3]'} sizes="(min-width: 1024px) 32vw, 50vw" />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-paper py-24 sm:py-28 lg:py-36" aria-labelledby="svc-faq-heading">
        <div className="container-site grid gap-14 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <SectionHeader index="03" eyebrow="Industries & questions" title="Where it is used." id="svc-faq-heading" className="lg:grid-cols-1" />
            <ul className="mt-8 flex flex-wrap gap-2">
              {serviceIndustries.map((ind) => (
                <li key={ind.id}>
                  <Link to={`/industries#${ind.slug}`} className="inline-flex items-center gap-1.5 border border-ink/15 px-3 py-2 text-[13px] font-semibold hover:border-copper hover:text-copper">
                    {ind.name} <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <Accordion type="single" collapsible className="border-t border-ink/12">
              {service.faqs.map((f, i) => (
                <AccordionItem key={i} value={String(i)} className="border-ink/12">
                  <AccordionTrigger className="font-display text-[19px] font-medium tracking-tight sm:text-[21px]">{f.q}</AccordionTrigger>
                  <AccordionContent className="max-w-2xl text-[15px] leading-relaxed text-stone-600">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      <section className="border-t border-ink/12 bg-paper py-16" aria-label="Other services">
        <div className="container-site">
          <p className="eyebrow text-stone-600">Other services</p>
          <ul className="mt-6 grid gap-px bg-ink/12 sm:grid-cols-2 lg:grid-cols-5">
            {others.map((o) => (
              <li key={o.id} className="bg-paper">
                <Link to={`/services/${o.slug}`} className="group flex h-full items-center justify-between gap-4 p-5 hover:bg-white">
                  <span className="font-display text-[17px] leading-tight font-medium">{o.title}</span>
                  <ArrowUpRight className="size-4 shrink-0 text-copper transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.75} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <FinalCta index="04" image={service.gallery[0] ?? 'sparks-dark'} />
    </>
  )
}
