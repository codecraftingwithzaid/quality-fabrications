import { createBrowserRouter, type RouteObject } from 'react-router'
import { LogoMark } from '@/components/brand/logo'
import { SiteLayout } from '@/site/layout/site-layout'
import HomePage from '@/site/pages/home'
import NotFoundPage, { RouteError } from '@/site/pages/not-found'

type Loader = () => Promise<{ default: React.ComponentType }>
const page = (load: Loader): Pick<RouteObject, 'lazy'> => ({ lazy: async () => ({ Component: (await load()).default }) })

function BootFallback() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper">
      <LogoMark className="size-10 animate-pulse" />
    </div>
  )
}

const siteRoutes: RouteObject[] = [
  { index: true, Component: HomePage, handle: { tone: 'dark' } },
  { path: 'about', handle: { tone: 'light' }, ...page(() => import('@/site/pages/about')) },
  { path: 'services', handle: { tone: 'dark' }, ...page(() => import('@/site/pages/services')) },
  { path: 'services/:slug', handle: { tone: 'dark' }, ...page(() => import('@/site/pages/service-detail')) },
  { path: 'industries', handle: { tone: 'light' }, ...page(() => import('@/site/pages/industries')) },
  { path: 'projects', handle: { tone: 'light' }, ...page(() => import('@/site/pages/projects')) },
  { path: 'projects/:slug', handle: { tone: 'dark' }, ...page(() => import('@/site/pages/project-detail')) },
  { path: 'infrastructure', handle: { tone: 'dark' }, ...page(() => import('@/site/pages/infrastructure')) },
  { path: 'quality-safety', handle: { tone: 'light' }, ...page(() => import('@/site/pages/quality')) },
  { path: 'contact', handle: { tone: 'light' }, ...page(() => import('@/site/pages/contact')) },
  { path: 'request-quote', handle: { tone: 'light' }, ...page(() => import('@/site/pages/request-quote')) },
  { path: 'privacy', handle: { tone: 'light' }, ...page(() => import('@/site/pages/legal').then((m) => ({ default: m.PrivacyPage }))) },
  { path: 'terms', handle: { tone: 'light' }, ...page(() => import('@/site/pages/legal').then((m) => ({ default: m.TermsPage }))) },
  { path: '*', handle: { tone: 'dark' }, Component: NotFoundPage },
]

const adminRoutes: RouteObject[] = [
  { index: true, ...page(() => import('@/admin/pages/dashboard')) },
  { path: 'analytics', ...page(() => import('@/admin/pages/analytics')) },
  { path: 'enquiries', ...page(() => import('@/admin/pages/enquiries')) },
  { path: 'enquiries/:id', ...page(() => import('@/admin/pages/enquiry-detail')) },
  { path: 'clients', ...page(() => import('@/admin/pages/clients')) },
  { path: 'clients/:id', ...page(() => import('@/admin/pages/client-detail')) },
  { path: 'projects', ...page(() => import('@/admin/pages/projects')) },
  { path: 'projects/:id', ...page(() => import('@/admin/pages/project-detail')) },
  { path: 'portfolio', ...page(() => import('@/admin/pages/portfolio')) },
  { path: 'portfolio/:id', ...page(() => import('@/admin/pages/portfolio-editor')) },
  { path: 'services', ...page(() => import('@/admin/pages/services')) },
  { path: 'quotations', ...page(() => import('@/admin/pages/quotations')) },
  { path: 'quotations/:id', ...page(() => import('@/admin/pages/quotation-builder')) },
  { path: 'invoices', ...page(() => import('@/admin/pages/invoices')) },
  { path: 'invoices/:id', ...page(() => import('@/admin/pages/invoice-detail')) },
  { path: 'invoices/:id/edit', ...page(() => import('@/admin/pages/invoice-builder')) },
  { path: 'payments', ...page(() => import('@/admin/pages/payments')) },
  { path: 'documents', ...page(() => import('@/admin/pages/documents')) },
  { path: 'testimonials', ...page(() => import('@/admin/pages/testimonials')) },
  { path: 'website', ...page(() => import('@/admin/pages/website')) },
  { path: 'google-business', ...page(() => import('@/admin/pages/google-business')) },
  { path: 'team', ...page(() => import('@/admin/pages/team')) },
  { path: 'settings', ...page(() => import('@/admin/pages/settings')) },
  { path: 'studio', ...page(() => import('@/studio/pages/overview')) },
  { path: 'studio/projects', ...page(() => import('@/studio/pages/projects')) },
  { path: 'studio/projects/:id', ...page(() => import('@/studio/pages/project-detail')) },
  { path: 'studio/new', ...page(() => import('@/studio/pages/new-design')) },
  { path: 'studio/templates', ...page(() => import('@/studio/pages/templates')) },
  { path: 'studio/templates/:id', ...page(() => import('@/studio/pages/template-detail')) },
  { path: 'studio/templates/:id/edit', ...page(() => import('@/studio/pages/template-editor')) },
  { path: 'studio/components', ...page(() => import('@/studio/pages/components')) },
  { path: 'studio/materials', ...page(() => import('@/studio/pages/materials')) },
  { path: 'studio/packages', ...page(() => import('@/studio/pages/packages')) },
  { path: 'studio/deliverables', ...page(() => import('@/studio/pages/deliverables')) },
  { path: 'studio/approvals', ...page(() => import('@/studio/pages/approvals')) },
  { path: 'studio/revisions', ...page(() => import('@/studio/pages/revisions')) },
  { path: 'studio/settings', ...page(() => import('@/studio/pages/studio-settings')) },
  { path: 'studio/editor/:id', handle: { immersive: true }, ...page(() => import('@/studio/editor/editor-page')) },
  { path: '*', ...page(() => import('@/admin/pages/admin-not-found')) },
]

export const router = createBrowserRouter([
  { path: '/', Component: SiteLayout, errorElement: <RouteError />, hydrateFallbackElement: <BootFallback />, children: siteRoutes },
  { path: '/admin/login', hydrateFallbackElement: <BootFallback />, ...page(() => import('@/admin/pages/login')) },
  { path: '/admin', hydrateFallbackElement: <BootFallback />, errorElement: <RouteError />, ...page(() => import('@/admin/layout/admin-layout')), children: adminRoutes },
])
