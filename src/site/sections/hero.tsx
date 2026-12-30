import * as React from 'react'
import { m as motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowDown } from 'lucide-react'
import { Img } from '@/components/media/img'
import { cn } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'
import { EASE, MaskLines } from '../components/motion'
import { PlateLink, RegMark } from '../components/primitives'

/** Greedy line grouping so editable headlines keep a deliberate rag. */
export function splitLines(text: string, maxChars = 12) {
  const lines: string[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1)
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

export function HomeHero() {
  const hero = useContent((s) => s.content.hero)
  const company = useContent((s) => s.company)
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll).slice(0, 4), [servicesAll])
  const ref = React.useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '14%'])
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '-18%'])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0.2])

  const linesA = splitLines(hero.headlineA)
  const linesB = splitLines(hero.headlineB)

  return (
    <section ref={ref} className="relative isolate overflow-hidden bg-ink text-paper" aria-labelledby="hero-heading">
      <div aria-hidden className="container-site pointer-events-none absolute inset-0 -z-10">
        <div className="drafting-grid size-full" />
      </div>

      <div className="container-site relative grid min-h-[100svh] grid-rows-[1fr_auto] pt-[76px] lg:min-h-[max(100svh,720px)] lg:pt-[88px]">
        <div className="relative grid lg:grid-cols-12 lg:gap-x-8">
          {/* Photograph: full-bleed on phones and tablets, a framed plate on desktop */}
          <figure className="absolute inset-0 -mx-5 -mt-[76px] overflow-hidden sm:-mx-8 lg:relative lg:col-start-6 lg:col-end-13 lg:row-start-1 lg:mx-0 lg:mt-0 lg:mb-10 lg:[--chamfer:56px] lg:chamfer">
            <motion.div
              className="absolute inset-0"
              initial={reduce ? false : { clipPath: 'inset(0% 0% 0% 100%)' }}
              animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
              transition={{ duration: 1.4, ease: EASE, delay: 0.1 }}
            >
            <motion.div className="absolute inset-0 lg:-inset-y-[7%]" style={reduce ? undefined : { y: imageY }}>
              <motion.div className="size-full" initial={reduce ? false : { scale: 1.14 }} animate={{ scale: 1 }} transition={{ duration: 2.2, ease: EASE }}>
                <Img src={hero.image} alt={undefined} priority sizes="(min-width: 1024px) 58vw, 100vw" focal="55% 58%" wrapperClassName="size-full" />
              </motion.div>
            </motion.div>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30 lg:bg-gradient-to-r lg:from-ink/85 lg:via-ink/10 lg:to-transparent" />
            <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/70 to-transparent lg:hidden" />
            <figcaption className="absolute right-6 bottom-6 hidden max-w-[34ch] flex-col items-end gap-2 text-right text-paper/75 lg:flex">
              <span className="spec max-w-[30ch] text-[11px] leading-relaxed tracking-[0.12em] uppercase">
                <span className="text-copper-400">Fig. 01 — </span>
                {hero.caption}
              </span>
              <span className="spec text-[11px] tracking-[0.12em] whitespace-nowrap">
                {company.coordinates.lat.toFixed(4)}° N, {company.coordinates.lng.toFixed(4)}° E
              </span>
            </figcaption>
            <RegMark className="absolute top-4 right-4 hidden text-paper/50 lg:block" />
            </motion.div>
          </figure>

          <motion.div className="relative z-10 flex flex-col justify-end pt-24 pb-12 lg:col-start-1 lg:col-end-11 lg:row-start-1 lg:justify-center lg:pt-0 lg:pb-14" style={reduce ? undefined : { y: copyY, opacity: fade }}>
            <motion.p
              className="eyebrow flex items-center gap-3 text-steel-200"
              initial={{ opacity: 0, y: reduce ? 0 : 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
            >
              <span aria-hidden className="h-px w-8 bg-copper-400" />
              <span className="max-w-[36ch] lg:max-w-none">{hero.eyebrow}</span>
            </motion.p>
            <h1 id="hero-heading" className="mt-6 font-display text-[12.2vw] leading-[0.88] tracking-[-0.045em] uppercase lg:mt-8 lg:text-display-xl">
              <span className="sr-only">
                {hero.headlineA} {hero.headlineB}
              </span>
              <span aria-hidden>
                <MaskLines delay={0.25} lines={[...linesA, ...linesB]} lineClassName={(i) => (i < linesA.length ? 'font-semibold text-paper' : 'font-light text-steel-300')} />
              </span>
            </h1>
            <motion.div
              className="mt-8 grid gap-8 lg:mt-10 xl:grid-cols-[minmax(0,23rem)_auto] xl:items-end xl:gap-12"
              initial={{ opacity: 0, y: reduce ? 0 : 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.75 }}
            >
              <p className="max-w-md text-[15px] leading-relaxed text-steel-200 sm:text-base">{hero.copy}</p>
              <div className="flex flex-col gap-3 xs:flex-row">
                <PlateLink to="/services" className="xs:flex-1 md:flex-none">
                  {hero.primaryCta}
                </PlateLink>
                <PlateLink to="/request-quote" tone="outline-light" className="xs:flex-1 md:flex-none">
                  {hero.secondaryCta}
                </PlateLink>
              </div>
            </motion.div>
          </motion.div>
        </div>

        <motion.div
          className="relative z-10 hidden items-center justify-between gap-8 border-t border-white/10 py-5 text-steel-300 md:flex"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1.1 }}
        >
          <ul className="flex flex-wrap gap-x-8 gap-y-2">
            {services.map((s, i) => (
              <li key={s.id} className="spec flex items-center gap-2 text-[11px] tracking-[0.14em] uppercase">
                <span className="text-copper-400">{String(i + 1).padStart(2, '0')}</span>
                {s.shortTitle}
              </li>
            ))}
          </ul>
          <a href="#stats" className={cn('group spec flex items-center gap-3 text-[11px] tracking-[0.16em] uppercase hover:text-paper')}>
            Scroll
            <span className="relative grid size-9 place-items-center rounded-full ring-1 ring-white/20 transition group-hover:ring-white/50">
              <ArrowDown className="size-4 motion-safe:animate-bounce" strokeWidth={1.5} />
            </span>
          </a>
        </motion.div>
      </div>
    </section>
  )
}
