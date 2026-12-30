import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { LogoMark } from '@/components/brand/logo'
import { PlateLink } from '../components/primitives'

const links = [
  { to: '/services', label: 'Services' },
  { to: '/projects', label: 'Projects' },
  { to: '/contact', label: 'Contact' },
]

export default function NotFoundPage() {
  useSeo('/404', { title: 'Page not found | Quality Fabrications', description: 'The page you were looking for could not be found.' })
  return (
    <section className="relative isolate flex min-h-[86svh] items-center overflow-hidden bg-ink text-paper">
      <div aria-hidden className="container-site pointer-events-none absolute inset-0 -z-10">
        <div className="drafting-grid size-full" />
      </div>
      <div className="container-site grid gap-10 pt-32 pb-20 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="eyebrow text-copper-400">Error 404 — Out of tolerance</p>
          <h1 className="mt-6 font-display text-display-md font-medium">This page isn’t on the drawing.</h1>
          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-steel-300">The link may be old or the page may have moved. Try one of these instead, or head back to the homepage.</p>
          <div className="mt-10 flex flex-col gap-3 xs:flex-row">
            <PlateLink to="/">Back to home</PlateLink>
            <PlateLink to="/request-quote" tone="outline-light">
              Request a quote
            </PlateLink>
          </div>
        </div>
        <ul className="self-end border-t border-white/10 lg:col-span-4 lg:col-start-9">
          {links.map((l) => (
            <li key={l.to} className="border-b border-white/10">
              <Link to={l.to} className="group flex items-center justify-between py-4 font-display text-[22px] font-medium">
                {l.label}
                <ArrowUpRight className="size-5 text-copper-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.5} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Error boundary for unexpected render errors and failed lazy chunks. */
export function RouteError() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : 'Unknown error'
  return (
    <div className="grid min-h-dvh place-items-center bg-paper p-6 text-ink">
      <div className="max-w-md text-center">
        <LogoMark className="mx-auto size-11" />
        <h1 className="mt-6 font-display text-3xl font-medium tracking-tight">Something went wrong</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-stone-600">The page could not be displayed. Reloading usually fixes this; if it keeps happening, the details below help us find the cause.</p>
        <pre className="mt-5 overflow-auto bg-paper-100 p-3 text-left text-xs text-stone-700">{message}</pre>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="h-11 bg-copper px-5 text-sm font-semibold text-white hover:bg-copper-600">
            Reload page
          </button>
          <a href="/" className="inline-flex h-11 items-center px-5 text-sm font-semibold ring-1 ring-ink/20 ring-inset">
            Go to homepage
          </a>
        </div>
      </div>
    </div>
  )
}
