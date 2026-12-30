import * as React from 'react'
import { useSearchParams } from 'react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { SearchX } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { publishedProjects, useContent } from '@/store/content-store'
import { EASE } from '../components/motion'
import { PageHeroLight } from '../components/page'
import { ProjectCard } from '../sections/projects'
import { FinalCta } from '../sections/closing'

const aspects = ['aspect-[4/3]', 'aspect-[4/5]', 'aspect-square', 'aspect-[5/4]']

export default function ProjectsPage() {
  useSeo('/projects')
  const portfolio = useContent((s) => s.portfolio)
  const projects = React.useMemo(() => publishedProjects(portfolio), [portfolio])
  const categories = React.useMemo(() => ['All', ...Array.from(new Set(projects.map((p) => p.category)))], [projects])
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? 'All'
  const filtered = category === 'All' ? projects : projects.filter((p) => p.category === category)
  const left = filtered.filter((_, i) => i % 2 === 0)
  const right = filtered.filter((_, i) => i % 2 === 1)

  return (
    <>
      <PageHeroLight
        crumbs={[{ label: 'Projects' }]}
        eyebrow="Projects & portfolio"
        index="01"
        title="Work that carries load, every day."
        intro={<p>A selection of structures, plant steelwork, stainless equipment and custom assemblies delivered for clients across Madhya Pradesh and beyond.</p>}
      >
        <div className="mt-14 flex flex-col gap-4 border-t border-ink/12 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div role="group" aria-label="Filter projects by category" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setParams(c === 'All' ? {} : { category: c }, { replace: true, preventScrollReset: true })}
                className={cn('h-10 shrink-0 px-4 font-display text-[12px] font-medium tracking-[0.1em] whitespace-nowrap uppercase ring-1 transition-colors ring-inset', category === c ? 'bg-ink text-paper ring-ink' : 'text-ink ring-ink/20 hover:ring-ink/50')}
              >
                {c}
              </button>
            ))}
          </div>
          <p className="spec text-sm text-stone-600" aria-live="polite">
            {String(filtered.length).padStart(2, '0')} {filtered.length === 1 ? 'project' : 'projects'}
          </p>
        </div>
      </PageHeroLight>

      <section className="bg-paper pb-24 sm:pb-28 lg:pb-40" aria-label="Project list">
        <div className="container-site">
          <AnimatePresence mode="wait">
            <motion.div key={category} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE }}>
              {filtered.length === 0 ? (
                <div className="grid place-items-center border border-dashed border-ink/20 py-24 text-center">
                  <SearchX className="size-8 text-stone-500" strokeWidth={1.5} aria-hidden />
                  <p className="mt-4 font-display text-xl font-medium">No projects in this category yet</p>
                  <button type="button" onClick={() => setParams({}, { replace: true })} className="mt-4 text-sm font-semibold text-copper underline underline-offset-4">
                    Show all projects
                  </button>
                </div>
              ) : (
                <div className="grid gap-16 md:grid-cols-2 md:gap-x-8 lg:grid-cols-12">
                  <div className="grid content-start gap-16 lg:col-span-6 lg:gap-24">
                    {left.map((p, i) => (
                      <ProjectCard key={p.id} project={p} headingLevel="h2" aspect={aspects[(i * 2) % aspects.length]} sizes="(min-width: 768px) 48vw, 100vw" />
                    ))}
                  </div>
                  <div className="grid content-start gap-16 md:pt-28 lg:col-span-5 lg:col-start-8 lg:gap-24 lg:pt-40">
                    {right.map((p, i) => (
                      <ProjectCard key={p.id} project={p} headingLevel="h2" aspect={aspects[(i * 2 + 1) % aspects.length]} sizes="(min-width: 768px) 42vw, 100vw" />
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
      <FinalCta index="02" image="steel-erection" />
    </>
  )
}
