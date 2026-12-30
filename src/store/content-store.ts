import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CompanyProfile, GoogleBusinessProfile, Industry, Machine, PortfolioProject, Service, SiteContent, Testimonial, TrackedEvent, TrackedEventType } from '@/data/types'
import { companySeed } from '@/data/seed/company'
import { contentSeed, googleSeed, industriesSeed, machinesSeed, portfolioSeed, servicesSeed, testimonialsSeed } from '@/data/seed/site'
import { uid } from '@/lib/utils'
import { persistentStorage, STORE_KEYS } from './storage'

interface ContentData {
  company: CompanyProfile
  content: SiteContent
  services: Service[]
  industries: Industry[]
  portfolio: PortfolioProject[]
  testimonials: Testimonial[]
  machines: Machine[]
  google: GoogleBusinessProfile
  events: TrackedEvent[]
}

interface ContentActions {
  updateCompany: (patch: Partial<CompanyProfile>) => void
  setContent: <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => void
  upsertService: (service: Service) => void
  removeService: (id: string) => void
  moveService: (id: string, direction: -1 | 1) => void
  upsertIndustry: (industry: Industry) => void
  upsertProject: (project: PortfolioProject) => void
  patchProject: (id: string, patch: Partial<PortfolioProject>) => void
  removeProject: (id: string) => void
  upsertTestimonial: (t: Testimonial) => void
  patchTestimonial: (id: string, patch: Partial<Testimonial>) => void
  removeTestimonial: (id: string) => void
  upsertMachine: (m: Machine) => void
  removeMachine: (id: string) => void
  setGoogle: (patch: Partial<GoogleBusinessProfile>) => void
  track: (type: TrackedEventType, path: string) => void
  resetContent: () => void
}

const initial = (): ContentData => ({
  company: companySeed,
  content: contentSeed,
  services: servicesSeed,
  industries: industriesSeed,
  portfolio: portfolioSeed,
  testimonials: testimonialsSeed,
  machines: machinesSeed,
  google: googleSeed,
  events: [],
})

const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item])

export const useContent = create<ContentData & ContentActions>()(
  persist(
    (set) => ({
      ...initial(),
      updateCompany: (patch) => set((s) => ({ company: { ...s.company, ...patch } })),
      setContent: (key, value) => set((s) => ({ content: { ...s.content, [key]: value } })),
      upsertService: (service) => set((s) => ({ services: upsert(s.services, service) })),
      removeService: (id) => set((s) => ({ services: s.services.filter((x) => x.id !== id) })),
      moveService: (id, direction) =>
        set((s) => {
          const sorted = [...s.services].sort((a, b) => a.order - b.order)
          const i = sorted.findIndex((x) => x.id === id)
          const j = i + direction
          if (i < 0 || j < 0 || j >= sorted.length) return s
          ;[sorted[i], sorted[j]] = [sorted[j]!, sorted[i]!]
          return { services: sorted.map((x, order) => ({ ...x, order: order + 1 })) }
        }),
      upsertIndustry: (industry) => set((s) => ({ industries: upsert(s.industries, industry) })),
      upsertProject: (project) => set((s) => ({ portfolio: upsert(s.portfolio, { ...project, updatedAt: new Date().toISOString() }) })),
      patchProject: (id, patch) => set((s) => ({ portfolio: s.portfolio.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)) })),
      removeProject: (id) => set((s) => ({ portfolio: s.portfolio.filter((p) => p.id !== id) })),
      upsertTestimonial: (t) => set((s) => ({ testimonials: upsert(s.testimonials, t) })),
      patchTestimonial: (id, patch) => set((s) => ({ testimonials: s.testimonials.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      removeTestimonial: (id) => set((s) => ({ testimonials: s.testimonials.filter((t) => t.id !== id) })),
      upsertMachine: (m) => set((s) => ({ machines: upsert(s.machines, m) })),
      removeMachine: (id) => set((s) => ({ machines: s.machines.filter((m) => m.id !== id) })),
      setGoogle: (patch) => set((s) => ({ google: { ...s.google, ...patch } })),
      track: (type, path) => set((s) => ({ events: [...s.events.slice(-499), { id: uid('ev'), type, at: new Date().toISOString(), path }] })),
      resetContent: () => set(initial()),
    }),
    { name: STORE_KEYS.content, version: 1, storage: persistentStorage, migrate: () => initial() as ContentData & ContentActions },
  ),
)

/* Selectors */
export function sortedVisible<T extends { order: number; visible: boolean }>(items: T[]) {
  return items.filter((x) => x.visible).sort((a, b) => a.order - b.order)
}
export function publishedProjects(items: PortfolioProject[]) {
  return items.filter((p) => p.published).sort((a, b) => a.order - b.order)
}
