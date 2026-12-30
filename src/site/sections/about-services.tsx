import * as React from 'react'
import { Link } from 'react-router'
import { AnimatePresence, m as motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { Img } from '@/components/media/img'
import { cn } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'
import { EASE, ParallaxImg, Reveal, RevealGroup, RevealItem } from '../components/motion'
import { ArrowLink, Eyebrow } from '../components/primitives'

export function AboutSplit() {
  const about = useContent((s) => s.content.about)
  return (
    <section className="relative overflow-hidden bg-paper py-24 sm:py-28 lg:py-40" aria-labelledby="about-heading">
      <div className="container-site grid gap-16 lg:grid-cols-12 lg:gap-8">
        <div className="relative pb-16 lg:col-span-6 lg:pb-0">
          <Reveal>
            <ParallaxImg src={about.image} sizes="(min-width: 1024px) 44vw, 86vw" className="aspect-[4/5] w-[84%] [--chamfer:40px] chamfer" />
          </Reveal>
          <Reveal delay={0.15} className="absolute right-0 bottom-0 w-[46%] lg:-bottom-10">
            <div className="border-[10px] border-paper bg-paper sm:border-[14px]">
              <Img src={about.detailImage} sizes="(min-width: 1024px) 22vw, 42vw" wrapperClassName="aspect-square" />
            </div>
          </Reveal>
          <p className="spec absolute bottom-2 left-0 max-w-[40%] text-[10.5px] leading-relaxed tracking-[0.12em] text-stone-600 uppercase lg:-bottom-8">
            <span className="text-copper">Fig. 02 — </span>Fabrication bay & material stock
          </p>
        </div>

        <div className="flex flex-col justify-center lg:col-span-5 lg:col-start-8">
          <Reveal>
            <Eyebrow index="01">About Quality Fabrications</Eyebrow>
            <h2 id="about-heading" className="mt-7 font-display text-heading font-medium text-ink">
              {about.heading}
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-8 grid gap-5 text-[16px] leading-relaxed text-stone-600 sm:text-[17px]">
            {about.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </Reveal>
          <RevealGroup as="ul" className="mt-10 border-t border-ink/12">
            {about.points.map((p, i) => (
              <RevealItem as="li" key={p} className="flex items-baseline gap-5 border-b border-ink/12 py-4 text-[15px] font-semibold text-ink">
                <span className="spec text-xs font-normal text-copper">{String(i + 1).padStart(2, '0')}</span>
                {p}
              </RevealItem>
            ))}
          </RevealGroup>
          <Reveal className="mt-10">
            <ArrowLink to="/about">Discover our story</ArrowLink>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function ServicesShowcase({ index = '02' }: { index?: string }) {
  const all = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(all), [all])
  const [active, setActive] = React.useState(0)
  const reduce = useReducedMotion()
  const current = services[active] ?? services[0]
  if (!current) return null

  return (
    <section className="relative bg-graphite-900 py-24 text-paper sm:py-28 lg:py-40" aria-labelledby="services-heading">
      <div className="container-site">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <Eyebrow index={index} tone="light">
              Capabilities
            </Eyebrow>
            <h2 id="services-heading" className="mt-7 max-w-[16ch] font-display text-heading font-medium">
              Every discipline, under one roof.
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="grid gap-6 lg:col-span-4 lg:col-start-9">
            <p className="text-[16px] leading-relaxed text-steel-300">From the first cut to the final bolt, each stage is planned, executed and inspected by the same team, so nothing is lost between hand-offs.</p>
            <ArrowLink to="/services" tone="light">
              All services
            </ArrowLink>
          </Reveal>
        </div>

        {/* Desktop: index list drives a sticky photograph */}
        <div className="mt-16 hidden gap-8 lg:grid lg:grid-cols-12 lg:gap-8">
          <ol className="border-t border-white/10 lg:col-span-6">
            {services.map((s, i) => (
              <li key={s.id}>
                <Link
                  to={`/services/${s.slug}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  className={cn('group grid grid-cols-[3.25rem_1fr_auto] items-center gap-4 border-b border-white/10 py-7 outline-none transition-colors duration-300', active === i ? 'text-paper' : 'text-paper/38 hover:text-paper/75')}
                >
                  <span className={cn('spec text-xs transition-colors', active === i ? 'text-copper-400' : 'text-steel-500')}>{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-display text-[clamp(1.6rem,0.9rem+1.3vw,2.4rem)] leading-tight font-medium tracking-[-0.025em]">{s.title}</span>
                  <ArrowUpRight className={cn('size-6 transition-all duration-500 ease-[var(--ease-brand)]', active === i ? 'translate-x-0 opacity-100' : '-translate-x-3 opacity-0')} strokeWidth={1.5} aria-hidden />
                </Link>
              </li>
            ))}
          </ol>
          <div className="relative lg:col-span-6">
            <div className="sticky top-28 aspect-[5/6] max-h-[78vh] w-full overflow-hidden bg-graphite-800 [--chamfer:48px] chamfer">
              {services.map((s, i) => (
                <motion.div key={s.id} className="absolute inset-0" initial={false} animate={{ opacity: active === i ? 1 : 0, scale: reduce ? 1 : active === i ? 1 : 1.06 }} transition={{ duration: 0.9, ease: EASE }}>
                  <Img src={s.image} alt={i === active ? undefined : ''} sizes="46vw" wrapperClassName="size-full" />
                </motion.div>
              ))}
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-8 xl:p-10">
                <AnimatePresence mode="wait">
                  <motion.div key={current.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45, ease: EASE }}>
                    <p className="max-w-md text-[17px] leading-relaxed text-paper/90">{current.summary}</p>
                    <ul className="mt-6 flex flex-wrap gap-2">
                      {current.capabilities.slice(0, 3).map((c) => (
                        <li key={c} className="spec border border-white/20 px-3 py-1.5 text-[11px] tracking-[0.08em] text-steel-200 uppercase">
                          {c}
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        {/* Phones & tablets: image-led rows */}
        <RevealGroup as="ol" className="mt-14 grid gap-12 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-14 lg:hidden">
          {services.map((s, i) => (
            <RevealItem as="li" key={s.id}>
              <Link to={`/services/${s.slug}`} className="group block outline-none">
                <Img src={s.image} sizes="(min-width: 640px) 46vw, 92vw" wrapperClassName="aspect-[4/3] bg-graphite-800" className="transition-transform duration-[1.2s] ease-[var(--ease-brand)] group-hover:scale-[1.04]" />
                <div className="mt-5 flex items-baseline gap-3">
                  <span className="spec text-xs text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="font-display text-[26px] leading-tight font-medium tracking-tight">{s.title}</h3>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-steel-300">{s.summary}</p>
                <span className="mt-4 inline-flex items-center gap-2 font-display text-xs font-medium tracking-[0.12em] text-copper-300 uppercase">
                  Explore <ArrowUpRight className="size-4" strokeWidth={1.75} />
                </span>
              </Link>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}
