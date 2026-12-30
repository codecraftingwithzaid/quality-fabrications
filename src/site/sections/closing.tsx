import * as React from 'react'
import { Link, useLocation } from 'react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Mail, MapPin, MessageCircle, Phone, Quote } from 'lucide-react'
import { cn, telHref, whatsappHref } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { EASE, MaskLines, ParallaxImg, Reveal } from '../components/motion'
import { Eyebrow, PlateLink, SampleTag } from '../components/primitives'
import { splitLines } from './hero'

export function Testimonials({ index = '08' }: { index?: string }) {
  const all = useContent((s) => s.testimonials)
  const items = React.useMemo(() => all.filter((t) => t.published && t.featured), [all])
  const [i, setI] = React.useState(0)
  const [dir, setDir] = React.useState(1)
  if (items.length === 0) return null
  const t = items[i % items.length]!
  const go = (d: 1 | -1) => {
    setDir(d)
    setI((v) => (v + d + items.length) % items.length)
  }

  return (
    <section className="relative overflow-hidden bg-paper py-24 sm:py-28 lg:py-40" aria-labelledby="testimonials-heading" aria-roledescription="carousel">
      <div className="container-site grid gap-12 lg:grid-cols-12 lg:gap-8">
        <Reveal className="flex flex-col lg:col-span-4">
          <Eyebrow index={index}>Client voices</Eyebrow>
          <h2 id="testimonials-heading" className="mt-7 font-display text-heading font-medium">
            In their words.
          </h2>
          {items.some((x) => x.sample) && <SampleTag className="mt-6 self-start">Sample testimonials — replace before launch</SampleTag>}
          <div className="mt-10 flex items-center gap-5 lg:mt-auto">
            <div className="flex gap-2">
              <button type="button" onClick={() => go(-1)} aria-label="Previous testimonial" className="grid size-12 place-items-center ring-1 ring-ink/20 transition hover:bg-ink hover:text-paper">
                <ArrowLeft className="size-5" strokeWidth={1.5} />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Next testimonial" className="grid size-12 place-items-center ring-1 ring-ink/20 transition hover:bg-ink hover:text-paper">
                <ArrowRight className="size-5" strokeWidth={1.5} />
              </button>
            </div>
            <p className="spec text-sm text-stone-600" aria-live="polite">
              <span className="text-ink">{String((i % items.length) + 1).padStart(2, '0')}</span> / {String(items.length).padStart(2, '0')}
            </p>
          </div>
        </Reveal>

        <div className="relative min-h-[23rem] sm:min-h-[20rem] lg:col-span-8 lg:min-h-[24rem]">
          <Quote className="size-10 text-copper sm:size-12" strokeWidth={1.25} aria-hidden />
          <AnimatePresence mode="wait" custom={dir}>
            <motion.figure key={t.id} custom={dir} initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -24 }} transition={{ duration: 0.55, ease: EASE }} className="mt-6">
              <blockquote className="font-display text-[clamp(1.45rem,1rem+1.7vw,2.7rem)] leading-[1.22] font-normal tracking-[-0.02em] text-ink">“{t.quote}”</blockquote>
              <figcaption className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-ink/12 pt-6">
                <span className="font-semibold text-ink">{t.name}</span>
                <span className="text-[15px] text-stone-600">
                  {t.role}, {t.company}
                </span>
                <span className="eyebrow text-stone-500">{t.location}</span>
                {t.sample && <span className="eyebrow text-copper">Sample</span>}
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

export function FinalCta({ index = '09', image = 'sparks-dark' }: { index?: string; image?: string }) {
  const cta = useContent((s) => s.content.cta)
  const company = useContent((s) => s.company)
  const track = useContent((s) => s.track)
  const { pathname } = useLocation()
  const tiles = [
    { icon: Phone, label: 'Call the works', value: company.phone, href: telHref(company.phone), onClick: () => track('phone_click', pathname) },
    { icon: MessageCircle, label: 'WhatsApp', value: 'Chat with our team', href: whatsappHref(company.whatsapp, 'Hello Quality Fabrications, I have a fabrication enquiry.'), external: true, onClick: () => track('whatsapp_click', pathname) },
    { icon: Mail, label: 'Email', value: company.email, href: `mailto:${company.email}`, onClick: () => track('email_click', pathname) },
    { icon: MapPin, label: 'Visit', value: `${company.address.city}, ${company.address.state}`, to: '/contact' },
  ]

  return (
    <section className="relative isolate overflow-hidden bg-ink text-paper" aria-labelledby="cta-heading">
      <ParallaxImg src={image} alt="" className="absolute inset-0 -z-10 opacity-55" sizes="100vw" strength={8} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/85 to-ink/35" />
      <div className="container-site py-24 sm:py-32 lg:py-44">
        <Eyebrow index={index} tone="light">
          Start a project
        </Eyebrow>
        <h2 id="cta-heading" className="mt-8 font-display text-display-lg font-semibold uppercase">
          <span className="sr-only">{cta.heading}</span>
          <span aria-hidden>
            <MaskLines animateOnView lines={splitLines(cta.heading, 12)} lineClassName={(n) => (n === splitLines(cta.heading, 12).length - 1 ? 'text-copper-400' : '')} />
          </span>
        </h2>
        <div className="mt-12 grid items-end gap-10 lg:grid-cols-12">
          <p className="max-w-xl text-[17px] leading-relaxed text-steel-200 lg:col-span-6">{cta.copy}</p>
          <div className="flex flex-col gap-3 xs:flex-row lg:col-span-6 lg:justify-end">
            <PlateLink to="/request-quote">Request a quote</PlateLink>
            <PlateLink to="/contact" tone="outline-light">
              Contact us
            </PlateLink>
          </div>
        </div>
        <ul className="mt-16 grid border-t border-white/12 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4">
          {tiles.map((tile, i) => {
            const Icon = tile.icon
            const inner = (
              <>
                <Icon className="size-5 text-copper-400" strokeWidth={1.5} aria-hidden />
                <span className="mt-8 block">
                  <span className="eyebrow block text-steel-400">{tile.label}</span>
                  <span className="mt-2 block truncate text-[17px] font-semibold">{tile.value}</span>
                </span>
                <ArrowUpRight className="absolute top-6 right-6 size-5 text-steel-400 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-paper" strokeWidth={1.5} aria-hidden />
              </>
            )
            const cls = cn('group relative block h-full border-b border-white/12 p-6 transition-colors hover:bg-white/[0.05] sm:min-h-44', i % 2 === 1 && 'sm:border-l', i > 0 && 'lg:border-l')
            return (
              <li key={tile.label} className="min-w-0">
                {'to' in tile && tile.to ? (
                  <Link to={tile.to} className={cls}>
                    {inner}
                  </Link>
                ) : (
                  <a href={tile.href} onClick={tile.onClick} target={tile.external ? '_blank' : undefined} rel={tile.external ? 'noreferrer' : undefined} className={cls}>
                    {inner}
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
