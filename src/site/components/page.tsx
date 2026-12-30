import * as React from 'react'
import { Link } from 'react-router'
import { m as motion, useReducedMotion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EASE, MaskLines, ParallaxImg } from './motion'
import { Eyebrow } from './primitives'
import { splitLines } from '../sections/hero'

export interface Crumb {
  label: string
  to?: string
}

/** Visible breadcrumb trail plus BreadcrumbList structured data. */
export function Breadcrumbs({ items, tone = 'dark' }: { items: Crumb[]; tone?: 'dark' | 'light' }) {
  const all: Crumb[] = [{ label: 'Home', to: '/' }, ...items]
  const json = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: c.to ? `https://www.qualityfabrications.in${c.to}` : undefined })),
  }
  return (
    <nav aria-label="Breadcrumb">
      <ol className={cn('eyebrow flex flex-wrap items-center gap-x-2 gap-y-1', tone === 'light' ? 'text-steel-300' : 'text-stone-600')}>
        {all.map((c, i) => (
          <li key={c.label} className="flex items-center gap-2">
            {i > 0 && <ChevronRight className="size-3 opacity-60" aria-hidden />}
            {c.to && i < all.length - 1 ? (
              <Link to={c.to} className={cn('transition-colors', tone === 'light' ? 'hover:text-paper' : 'hover:text-ink')}>
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className={tone === 'light' ? 'text-paper' : 'text-ink'}>
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json) }} />
    </nav>
  )
}

interface HeroProps {
  eyebrow: string
  title: string
  intro?: React.ReactNode
  crumbs: Crumb[]
  children?: React.ReactNode
  index?: string
}

/** Cinematic inner-page hero over a photograph. */
export function PageHeroDark({ eyebrow, title, intro, crumbs, children, image, focal, index }: HeroProps & { image: string; focal?: string }) {
  const reduce = useReducedMotion()
  return (
    <section className="relative isolate flex min-h-[78svh] items-end overflow-hidden bg-ink text-paper lg:min-h-[82svh]">
      <ParallaxImg src={image} alt="" priority sizes="100vw" focal={focal} className="absolute inset-0 -z-20" strength={7} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/65 to-ink/35" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/70 to-transparent" />
      <div className="container-site relative w-full pt-36 pb-14 sm:pb-20 lg:pb-24">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
          <Breadcrumbs items={crumbs} tone="light" />
        </motion.div>
        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8">
          <div className="lg:col-span-8">
            <Eyebrow index={index} tone="light">
              {eyebrow}
            </Eyebrow>
            <h1 className="mt-6 font-display text-display-md font-medium">
              <span className="sr-only">{title}</span>
              <span aria-hidden>
                <MaskLines delay={0.1} lines={splitLines(title, 20)} />
              </span>
            </h1>
          </div>
          {(intro || children) && (
            <motion.div className="grid gap-8 lg:col-span-4" initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.45 }}>
              {intro && <div className="text-[16px] leading-relaxed text-steel-200 sm:text-[17px]">{intro}</div>}
              {children}
            </motion.div>
          )}
        </div>
      </div>
    </section>
  )
}

/** Editorial inner-page hero on paper, with drafting hairlines. */
export function PageHeroLight({ eyebrow, title, intro, crumbs, children, index }: HeroProps) {
  const reduce = useReducedMotion()
  return (
    <section className="relative isolate overflow-hidden bg-paper text-ink">
      <div aria-hidden className="container-site pointer-events-none absolute inset-0 -z-10">
        <div className="drafting-grid-light size-full" />
      </div>
      <div className="container-site pt-36 pb-16 sm:pt-40 sm:pb-20 lg:pt-48 lg:pb-24">
        <Breadcrumbs items={crumbs} />
        <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8">
          <div className="lg:col-span-8">
            <Eyebrow index={index}>{eyebrow}</Eyebrow>
            <h1 className="mt-6 font-display text-display-md font-medium">
              <span className="sr-only">{title}</span>
              <span aria-hidden>
                <MaskLines delay={0.1} lines={splitLines(title, 20)} />
              </span>
            </h1>
          </div>
          {intro && (
            <motion.div className="text-[16px] leading-relaxed text-stone-600 sm:text-[17px] lg:col-span-4" initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.45 }}>
              {intro}
            </motion.div>
          )}
        </div>
        {children}
      </div>
    </section>
  )
}

/** Shared section header: eyebrow + heading with an optional aside. */
export function SectionHeader({ index, eyebrow, title, aside, tone = 'dark', id, className }: { index?: string; eyebrow: string; title: string; aside?: React.ReactNode; tone?: 'dark' | 'light'; id?: string; className?: string }) {
  return (
    <div className={cn('grid items-end gap-8 lg:grid-cols-12', className)}>
      <div className="lg:col-span-7">
        <Eyebrow index={index} tone={tone}>
          {eyebrow}
        </Eyebrow>
        <h2 id={id} className="mt-7 max-w-[18ch] font-display text-heading font-medium">
          {title}
        </h2>
      </div>
      {aside && <div className={cn('text-[16px] leading-relaxed lg:col-span-4 lg:col-start-9', tone === 'light' ? 'text-steel-300' : 'text-stone-600')}>{aside}</div>}
    </div>
  )
}
