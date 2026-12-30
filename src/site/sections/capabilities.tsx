import * as React from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, CalendarClock, Check, ChevronRight, ClipboardCheck, Factory, HardHat, PencilRuler, Wrench } from 'lucide-react'
import { Img } from '@/components/media/img'
import { cn } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'
import { ParallaxImg, Reveal, RevealGroup, RevealItem } from '../components/motion'
import { ArrowLink, Eyebrow } from '../components/primitives'

const whyIcons = [PencilRuler, Factory, ClipboardCheck, HardHat, CalendarClock, Wrench]

export function WhyChooseUs({ index = '04' }: { index?: string }) {
  const why = useContent((s) => s.content.why)
  return (
    <section className="relative bg-paper-100 py-24 sm:py-28 lg:py-40" aria-labelledby="why-heading">
      <div className="container-site grid gap-16 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <Reveal>
              <Eyebrow index={index}>Why Quality Fabrications</Eyebrow>
              <h2 id="why-heading" className="mt-7 max-w-[15ch] font-display text-heading font-medium">
                What you get when you hand us the drawing.
              </h2>
              <p className="mt-6 max-w-md text-[16px] leading-relaxed text-stone-600">Clients choose us for the parts of fabrication that never show up in a brochure: careful reading, honest planning and accountable people.</p>
            </Reveal>
            <Reveal delay={0.1} className="mt-10 hidden lg:block">
              <ParallaxImg src="drawing-pencil" sizes="38vw" className="aspect-[4/3] [--chamfer:32px] chamfer" strength={6} />
              <p className="spec mt-3 text-[10.5px] tracking-[0.12em] text-stone-600 uppercase">
                <span className="text-copper">Fig. 03 — </span>Shop drawing review before release to production
              </p>
            </Reveal>
          </div>
        </div>

        <RevealGroup as="ol" className="border-t border-ink/12 lg:col-span-6 lg:col-start-7">
          {why.map((w, i) => {
            const Icon = whyIcons[i % whyIcons.length]!
            return (
              <RevealItem as="li" key={w.id} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-5 border-b border-ink/12 py-8 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-x-8 sm:py-10">
                <span className="font-display text-[34px] leading-none font-light tracking-tight text-copper sm:text-[44px]">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="flex items-center gap-3 font-display text-[22px] leading-tight font-medium tracking-[-0.02em] sm:text-[26px]">
                    <Icon className="size-5 shrink-0 text-stone-600" strokeWidth={1.5} aria-hidden />
                    {w.title}
                  </h3>
                  <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-600 sm:text-base">{w.text}</p>
                  <p className="spec mt-5 flex items-center gap-2 text-[11px] tracking-[0.12em] text-stone-700 uppercase">
                    <Check className="size-3.5 text-copper" strokeWidth={2.25} aria-hidden />
                    {w.proof}
                  </p>
                </div>
              </RevealItem>
            )
          })}
        </RevealGroup>
      </div>
    </section>
  )
}

export function MachineryGallery({ index = '05', showLink = true }: { index?: string; showLink?: boolean }) {
  const machinesAll = useContent((s) => s.machines)
  const infra = useContent((s) => s.content.infrastructure)
  const machines = React.useMemo(() => machinesAll.filter((m) => m.visible), [machinesAll])
  const track = React.useRef<HTMLUListElement>(null)
  const [progress, setProgress] = React.useState(0)
  const [edges, setEdges] = React.useState({ start: true, end: false })

  const onScroll = React.useCallback(() => {
    const el = track.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setProgress(max > 0 ? el.scrollLeft / max : 0)
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft > max - 8 })
  }, [])
  React.useEffect(() => {
    onScroll()
    window.addEventListener('resize', onScroll)
    return () => window.removeEventListener('resize', onScroll)
  }, [onScroll])

  const scrollBy = (dir: 1 | -1) => {
    const el = track.current
    if (!el) return
    const card = el.querySelector('li')
    el.scrollBy({ left: dir * ((card?.clientWidth ?? 320) + 24), behavior: 'smooth' })
  }

  return (
    <section className="relative overflow-hidden bg-ink py-24 text-paper sm:py-28 lg:py-40" aria-labelledby="machinery-heading">
      <div className="container-site">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8">
          <Reveal className="lg:col-span-6">
            <Eyebrow index={index} tone="light">
              Machinery & infrastructure
            </Eyebrow>
            <h2 id="machinery-heading" className="mt-7 max-w-[17ch] font-display text-heading font-medium">
              A shop floor equipped for heavy, precise work.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-5 lg:col-start-8">
            <p className="text-[16px] leading-relaxed text-steel-300">{infra.intro}</p>
          </Reveal>
        </div>
        <dl className="mt-14 grid grid-cols-2 border-y border-white/10 lg:grid-cols-4">
          {infra.facts.map((f, i) => (
            <div key={f.label} className={cn('min-w-0 py-6 sm:py-8', i % 2 === 1 && 'border-l border-white/10 pl-4 sm:pl-6', i >= 2 && 'border-t border-white/10 lg:border-t-0', i > 0 && 'lg:border-l lg:border-white/10 lg:pl-6', i % 2 === 0 && 'pr-4')}>
              <dt className="eyebrow text-steel-400">{f.label}</dt>
              <dd className="mt-3 font-display text-[22px] leading-tight font-medium tracking-tight sm:text-[28px]">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <ul ref={track} onScroll={onScroll} className="bleed-x no-scrollbar mt-14 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-2" aria-label="Machinery gallery">
        {machines.map((m, i) => (
          <li key={m.id} className="w-[78vw] shrink-0 snap-start xs:w-[70vw] sm:w-[44vw] lg:w-[30vw] 2xl:w-[25vw]">
            <figure className="group">
              <div className="relative aspect-[4/5] overflow-hidden bg-graphite-800">
                <Img src={m.image} sizes="(min-width: 1024px) 30vw, 78vw" wrapperClassName="absolute inset-0" className="transition-transform duration-[1.4s] ease-[var(--ease-brand)] group-hover:scale-[1.05]" />
                <span className="spec absolute top-4 left-4 bg-ink/80 px-2 py-1 text-[10.5px] tracking-[0.14em] text-paper uppercase backdrop-blur">
                  {String(i + 1).padStart(2, '0')} / {String(machines.length).padStart(2, '0')}
                </span>
              </div>
              <figcaption className="mt-5">
                <p className="eyebrow text-copper-400">{m.category}</p>
                <p className="mt-2 font-display text-[22px] leading-tight font-medium tracking-tight">{m.name}</p>
                <p className="spec mt-2 text-[13px] text-steel-300">{m.spec}</p>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-steel-400">{m.detail}</p>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <div className="container-site mt-10 flex items-center gap-6">
        <div className="flex gap-2">
          <button type="button" onClick={() => scrollBy(-1)} disabled={edges.start} aria-label="Previous machines" className="grid size-12 place-items-center ring-1 ring-white/20 transition hover:bg-white/8 disabled:opacity-30">
            <ArrowLeft className="size-5" strokeWidth={1.5} />
          </button>
          <button type="button" onClick={() => scrollBy(1)} disabled={edges.end} aria-label="Next machines" className="grid size-12 place-items-center ring-1 ring-white/20 transition hover:bg-white/8 disabled:opacity-30">
            <ArrowRight className="size-5" strokeWidth={1.5} />
          </button>
        </div>
        <div aria-hidden className="relative h-px flex-1 bg-white/15">
          <div className="absolute inset-y-0 left-0 bg-copper-400 transition-[width] duration-200" style={{ width: `${Math.max(8, progress * 100)}%` }} />
        </div>
        {showLink && (
          <ArrowLink to="/infrastructure" tone="light" className="hidden sm:inline-flex">
            Tour the works
          </ArrowLink>
        )}
      </div>
    </section>
  )
}

export function IndustriesPanels({ index = '06' }: { index?: string }) {
  const all = useContent((s) => s.industries)
  const industries = React.useMemo(() => sortedVisible(all).slice(0, 6), [all])
  const [active, setActive] = React.useState(0)

  return (
    <section className="bg-paper py-24 sm:py-28 lg:py-40" aria-labelledby="industries-heading">
      <div className="container-site">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <Eyebrow index={index}>Industries served</Eyebrow>
            <h2 id="industries-heading" className="mt-7 max-w-[17ch] font-display text-heading font-medium">
              Built for the sectors that keep industry moving.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-3 lg:col-start-10 lg:justify-self-end">
            <ArrowLink to="/industries">All industries</ArrowLink>
          </Reveal>
        </div>

        {/* Desktop: expanding panels */}
        <Reveal className="mt-16 hidden h-[clamp(520px,62vh,640px)] gap-2 lg:flex">
          {industries.map((ind, i) => {
            const on = i === active
            return (
              <Link
                key={ind.id}
                to={`/industries#${ind.slug}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                aria-label={`${ind.name}: ${ind.summary}`}
                className={cn('relative min-w-0 overflow-hidden bg-graphite-800 text-paper outline-none transition-[flex-grow] duration-700 ease-[var(--ease-brand)] focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2', on ? 'grow-[5]' : 'grow')}
                style={{ flexBasis: 0 }}
              >
                <Img src={ind.image} alt="" sizes="50vw" wrapperClassName="absolute inset-0" className={cn('transition-transform duration-[1.2s] ease-[var(--ease-brand)]', on ? 'scale-100' : 'scale-110')} />
                <div aria-hidden className={cn('absolute inset-0 transition-colors duration-700', on ? 'bg-gradient-to-t from-ink/90 via-ink/25 to-transparent' : 'bg-ink/62')} />
                <span className="spec absolute top-5 left-5 text-xs text-copper-300">{String(i + 1).padStart(2, '0')}</span>
                <span className={cn('absolute bottom-6 left-1/2 origin-center -translate-x-1/2 font-display text-lg font-medium tracking-tight whitespace-nowrap transition-opacity duration-300 [writing-mode:vertical-rl] rotate-180', on ? 'opacity-0' : 'opacity-100')}>{ind.name}</span>
                <div className={cn('absolute inset-x-0 bottom-0 w-[min(100%,34rem)] p-8 transition-all duration-500', on ? 'translate-y-0 opacity-100 delay-200' : 'translate-y-4 opacity-0')}>
                  <h3 className="font-display text-[32px] leading-tight font-medium tracking-tight">{ind.name}</h3>
                  <p className="mt-3 max-w-md text-[15px] leading-relaxed text-paper/80">{ind.summary}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {ind.work.map((w) => (
                      <li key={w} className="spec border border-white/25 px-2.5 py-1 text-[10.5px] tracking-[0.1em] uppercase">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              </Link>
            )
          })}
        </Reveal>

        {/* Tablet: two-column cards */}
        <RevealGroup className="mt-14 hidden grid-cols-2 gap-x-6 gap-y-12 md:grid lg:hidden">
          {industries.map((ind, i) => (
            <RevealItem key={ind.id}>
              <Link to={`/industries#${ind.slug}`} className="group block">
                <Img src={ind.image} sizes="48vw" wrapperClassName="aspect-[3/2] bg-graphite-800" className="transition-transform duration-[1.2s] group-hover:scale-[1.04]" />
                <p className="spec mt-4 text-xs text-copper">{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-1 font-display text-2xl font-medium tracking-tight">{ind.name}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-stone-600">{ind.summary}</p>
              </Link>
            </RevealItem>
          ))}
        </RevealGroup>

        {/* Phones: compact list */}
        <RevealGroup as="ul" className="mt-12 border-t border-ink/12 md:hidden">
          {industries.map((ind) => (
            <RevealItem as="li" key={ind.id} className="border-b border-ink/12">
              <Link to={`/industries#${ind.slug}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-4 py-4">
                <Img src={ind.image} alt="" sizes="72px" wrapperClassName="aspect-square bg-graphite-800" />
                <span className="min-w-0">
                  <span className="block font-display text-[19px] leading-tight font-medium tracking-tight">{ind.name}</span>
                  <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-stone-600">{ind.summary}</span>
                </span>
                <ChevronRight className="size-5 text-stone-500" strokeWidth={1.5} aria-hidden />
              </Link>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}

export function QualityProcess({ index = '07', compact = false }: { index?: string; compact?: boolean }) {
  const quality = useContent((s) => s.content.quality)
  return (
    <section className="bg-paper py-24 sm:py-28 lg:py-40" aria-labelledby="quality-heading">
      <div className="container-site">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <Eyebrow index={index}>Quality & safety</Eyebrow>
            <h2 id="quality-heading" className="mt-7 max-w-[16ch] font-display text-heading font-medium">
              Inspected at every stage. Documented at dispatch.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-4 lg:col-start-9">
            <p className="text-[16px] leading-relaxed text-stone-600">{quality.intro}</p>
          </Reveal>
        </div>

        <RevealGroup as="ol" className="relative mt-16 grid gap-0 lg:mt-20 lg:grid-cols-5 lg:gap-6">
          <span aria-hidden className="absolute top-5 right-0 left-0 hidden h-px bg-ink/15 lg:block" />
          <span aria-hidden className="absolute top-0 bottom-0 left-5 w-px bg-ink/15 lg:hidden" />
          {quality.steps.map((step, i) => (
            <RevealItem as="li" key={step.title} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-5 pb-10 last:pb-0 lg:block lg:pb-0">
              <span className="relative z-10 grid size-10 place-items-center rounded-full bg-paper font-display text-sm font-medium text-copper ring-1 ring-copper/50">{String(i + 1).padStart(2, '0')}</span>
              <div className="lg:mt-7">
                <h3 className="font-display text-[21px] leading-tight font-medium tracking-tight">{step.title}</h3>
                <p className="mt-3 text-[14.5px] leading-relaxed text-stone-600">{step.text}</p>
                {!compact && (
                  <ul className="mt-4 grid gap-1.5">
                    {step.checks.map((c) => (
                      <li key={c} className="spec flex items-start gap-2 text-[12px] text-stone-700">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-copper" strokeWidth={2.25} aria-hidden />
                        {c}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </RevealItem>
          ))}
        </RevealGroup>

        <div className="mt-20 grid gap-0 lg:mt-28 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <ParallaxImg src="caliper-lathe" sizes="(min-width: 1024px) 40vw, 100vw" className="aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[520px]" strength={6} />
          </Reveal>
          <Reveal delay={0.1} className="bg-graphite-900 p-8 text-paper sm:p-12 lg:col-span-7 xl:p-16">
            <p className="eyebrow text-copper-400">Safety programme</p>
            <h3 className="mt-5 max-w-[20ch] font-display text-[30px] leading-[1.08] font-medium tracking-[-0.025em] sm:text-[38px]">Safe on the shop floor. Safe on your site.</h3>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {quality.safety.map((s) => (
                <li key={s.title} className="border-t border-white/12 pt-5">
                  <p className="font-display text-[17px] font-medium">{s.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-steel-300">{s.text}</p>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-white/12 pt-8">
              <p className="max-w-sm text-sm leading-relaxed text-steel-300">Inspection documentation is shared with every dispatch.</p>
              <ArrowLink to="/quality-safety" tone="light">
                Quality & safety
              </ArrowLink>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

