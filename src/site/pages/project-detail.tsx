import * as React from 'react'
import { Link, useParams } from 'react-router'
import { Dialog } from 'radix-ui'
import { AnimatePresence, m as motion } from 'motion/react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Expand, X } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { publishedProjects, useContent } from '@/store/content-store'
import { Img, photoSources } from '@/components/media/img'
import { EASE, MaskLines, ParallaxImg, Reveal } from '../components/motion'
import { Breadcrumbs } from '../components/page'
import { Eyebrow } from '../components/primitives'
import { splitLines } from '../sections/hero'
import { FinalCta } from '../sections/closing'
import NotFoundPage from './not-found'

function Lightbox({ images, index, onIndex, onClose, title }: { images: string[]; index: number | null; onIndex: (i: number) => void; onClose: () => void; title: string }) {
  const open = index !== null
  const i = index ?? 0
  const go = React.useCallback((d: number) => onIndex((i + d + images.length) % images.length), [i, images.length, onIndex])
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, go])
  const src = images[i] ?? ''
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/96 data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in" />
        <Dialog.Content className="fixed inset-0 z-50 flex flex-col text-paper outline-none" aria-describedby={undefined}>
          <div className="container-site flex h-16 shrink-0 items-center justify-between">
            <Dialog.Title className="spec text-sm text-steel-300">
              {title} — {String(i + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
            </Dialog.Title>
            <Dialog.Close className="grid size-11 place-items-center ring-1 ring-white/20 hover:bg-white/10" aria-label="Close gallery">
              <X className="size-5" strokeWidth={1.5} />
            </Dialog.Close>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4 sm:px-16">
            <AnimatePresence mode="wait">
              <motion.img
                key={src}
                src={photoSources(src).src}
                srcSet={photoSources(src).srcSet}
                sizes="92vw"
                alt={photoSources(src).alt}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="max-h-full max-w-full object-contain"
              />
            </AnimatePresence>
            {images.length > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Previous image" className="absolute top-1/2 left-2 grid size-12 -translate-y-1/2 place-items-center bg-ink/70 ring-1 ring-white/20 hover:bg-white/10 sm:left-4">
                  <ArrowLeft className="size-5" strokeWidth={1.5} />
                </button>
                <button type="button" onClick={() => go(1)} aria-label="Next image" className="absolute top-1/2 right-2 grid size-12 -translate-y-1/2 place-items-center bg-ink/70 ring-1 ring-white/20 hover:bg-white/10 sm:right-4">
                  <ArrowRight className="size-5" strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default function ProjectDetailPage() {
  const { slug } = useParams()
  const portfolio = useContent((s) => s.portfolio)
  const services = useContent((s) => s.services)
  const list = React.useMemo(() => publishedProjects(portfolio), [portfolio])
  const idx = list.findIndex((p) => p.slug === slug)
  const project = list[idx]
  const [lightbox, setLightbox] = React.useState<number | null>(null)
  useSeo(`/projects/${slug}`, project ? { title: `${project.title}, ${project.location} | Quality Fabrications`, description: project.summary, image: `/images/${project.images[0]}-1600.webp` } : undefined)
  if (!project) return <NotFoundPage />

  const prev = list[(idx - 1 + list.length) % list.length]
  const next = list[(idx + 1) % list.length]
  const projectServices = services.filter((s) => project.serviceIds.includes(s.id))
  const meta = [
    { label: 'Client', value: project.client },
    { label: 'Category', value: project.category },
    { label: 'Location', value: project.location },
    { label: 'Year', value: project.year },
  ]

  return (
    <>
      <section className="relative isolate flex min-h-[88svh] items-end overflow-hidden bg-ink text-paper">
        <ParallaxImg src={project.images[0] ?? 'factory-hall'} priority sizes="100vw" className="absolute inset-0 -z-20" strength={7} />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/45 to-ink/30" />
        <div className="container-site w-full pt-36 pb-14 sm:pb-20">
          <Breadcrumbs items={[{ label: 'Projects', to: '/projects' }, { label: project.title }]} tone="light" />
          <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-9">
              <Eyebrow tone="light" index={String(idx + 1).padStart(2, '0')}>
                {project.category}
              </Eyebrow>
              <h1 className="mt-6 font-display text-display-md font-medium">
                <span className="sr-only">{project.title}</span>
                <span aria-hidden>
                  <MaskLines lines={splitLines(project.title, 22)} delay={0.1} />
                </span>
              </h1>
            </div>
            <p className="max-w-md text-[17px] leading-relaxed text-steel-200 lg:col-span-3">{project.summary}</p>
          </div>
        </div>
      </section>

      <section className="bg-ink text-paper" aria-label="Project facts">
        <div className="container-site">
          <dl className="grid grid-cols-2 border-t border-white/10 md:grid-cols-4">
            {meta.map((m, i) => (
              <div key={m.label} className={cn('min-w-0 py-7', i % 2 === 1 && 'border-l border-white/10 pl-5 md:pl-6', i >= 2 && 'border-t border-white/10 md:border-t-0', i > 0 && 'md:border-l md:pl-6', i % 2 === 0 && 'pr-4')}>
                <dt className="eyebrow text-steel-400">{m.label}</dt>
                <dd className="mt-2 text-[16px] font-semibold">{m.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-paper py-24 sm:py-28 lg:py-36" aria-labelledby="brief-heading">
        <div className="container-site grid gap-14 lg:grid-cols-12 lg:gap-8">
          <Reveal className="lg:col-span-6">
            <Eyebrow index="01">The brief & the build</Eyebrow>
            <h2 id="brief-heading" className="sr-only">
              Project description
            </h2>
            <p className="mt-7 font-display text-[clamp(1.45rem,1.1rem+1vw,2.1rem)] leading-[1.32] tracking-[-0.015em] text-ink">{project.description}</p>
            {projectServices.length > 0 && (
              <ul className="mt-10 flex flex-wrap gap-2">
                {projectServices.map((s) => (
                  <li key={s.id}>
                    <Link to={`/services/${s.slug}`} className="inline-flex items-center gap-1.5 border border-ink/15 px-3 py-2 text-[13px] font-semibold hover:border-copper hover:text-copper">
                      {s.title} <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Reveal>
          <div className="grid gap-12 lg:col-span-5 lg:col-start-8">
            <Reveal>
              <p className="eyebrow text-stone-600">Scope of work</p>
              <ul className="mt-5 border-t border-ink/12">
                {project.scope.map((s) => (
                  <li key={s} className="flex items-start gap-3 border-b border-ink/12 py-3.5 text-[15px] font-medium">
                    <Check className="mt-0.5 size-4 shrink-0 text-copper" strokeWidth={2} aria-hidden />
                    {s}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.05}>
              <p className="eyebrow text-stone-600">Technical specifications</p>
              <dl className="mt-5 border-t border-ink">
                {project.specs.map((sp) => (
                  <div key={sp.label} className="flex items-baseline justify-between gap-6 border-b border-ink/12 py-3.5">
                    <dt className="text-[14px] text-stone-600">{sp.label}</dt>
                    <dd className="spec text-right text-[15px] font-medium text-ink">{sp.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="eyebrow text-stone-600">Materials used</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {project.materials.map((m) => (
                  <li key={m} className="spec bg-paper-200 px-3 py-2 text-[13px] text-ink">
                    {m}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {project.images.length > 1 && (
        <section className="bg-paper pb-24 sm:pb-28 lg:pb-36" aria-label="Project gallery">
          <div className="container-site">
            <div className="flex items-end justify-between gap-6 border-t border-ink/12 pt-8">
              <Eyebrow index="02">Gallery</Eyebrow>
              <p className="spec text-sm text-stone-600">{String(project.images.length).padStart(2, '0')} images</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:gap-6">
              {project.images.map((img, i) => {
                const span = ['lg:col-span-8', 'lg:col-span-4', 'lg:col-span-5', 'lg:col-span-7', 'lg:col-span-6', 'lg:col-span-6'][i % 6]
                const aspect = ['aspect-[16/10]', 'aspect-[4/5] lg:aspect-auto lg:h-full', 'aspect-[4/3]', 'aspect-[16/10]', 'aspect-[4/3]', 'aspect-[4/3]'][i % 6]
                return (
                  <Reveal key={`${img}-${i}`} delay={(i % 3) * 0.05} className={cn(span, i === 0 && 'sm:col-span-2 lg:col-span-8')}>
                    <button type="button" onClick={() => setLightbox(i)} className="group relative block w-full overflow-hidden text-left outline-none focus-visible:ring-2 focus-visible:ring-copper focus-visible:ring-offset-2" aria-label={`Open image ${i + 1} of ${project.images.length}`}>
                      <Img src={img} sizes="(min-width: 1024px) 60vw, 100vw" wrapperClassName={aspect} className="transition-transform duration-[1.2s] ease-[var(--ease-brand)] group-hover:scale-[1.035]" />
                      <span className="absolute right-3 bottom-3 grid size-10 place-items-center bg-ink/75 text-paper opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <Expand className="size-4" strokeWidth={1.75} aria-hidden />
                      </span>
                    </button>
                  </Reveal>
                )
              })}
            </div>
          </div>
          <Lightbox images={project.images} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} title={project.title} />
        </section>
      )}

      {list.length > 1 && prev && next && (
        <nav aria-label="More projects" className="grid border-t border-ink/12 bg-paper md:grid-cols-2">
          {[
            { p: prev, label: 'Previous project', dir: 'prev' as const },
            { p: next, label: 'Next project', dir: 'next' as const },
          ].map(({ p, label, dir }) => (
            <Link key={dir} to={`/projects/${p.slug}`} className={cn('group grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-5 p-6 transition-colors hover:bg-white sm:grid-cols-[8rem_minmax(0,1fr)] sm:p-10', dir === 'next' && 'border-t border-ink/12 md:border-t-0 md:border-l')}>
              <Img src={p.images[0] ?? 'factory-hall'} alt="" sizes="128px" wrapperClassName="aspect-square" />
              <span className="min-w-0">
                <span className="eyebrow flex items-center gap-2 text-stone-600">
                  {dir === 'prev' ? <ArrowLeft className="size-3.5" aria-hidden /> : <ArrowRight className="size-3.5" aria-hidden />} {label}
                </span>
                <span className="mt-2 block truncate font-display text-[22px] font-medium tracking-tight transition-colors group-hover:text-copper sm:text-[26px]">{p.title}</span>
                <span className="block truncate text-sm text-stone-600">{p.location}</span>
              </span>
            </Link>
          ))}
        </nav>
      )}

      <FinalCta index="03" />
    </>
  )
}
