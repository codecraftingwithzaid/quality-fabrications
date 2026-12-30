import * as React from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowUp, ArrowUpRight, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { telHref, whatsappHref } from '@/lib/utils'
import { sortedVisible, useContent } from '@/store/content-store'

function formatHours(hours: { day: string; open: string; close: string; closed: boolean }[]) {
  const weekday = hours.find((h) => h.day === 'Monday')
  const sat = hours.find((h) => h.day === 'Saturday')
  const to12 = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h! >= 12 ? 'pm' : 'am'}`
  }
  const lines: string[] = []
  if (weekday && !weekday.closed) lines.push(`Mon – Fri · ${to12(weekday.open)} – ${to12(weekday.close)}`)
  if (sat && !sat.closed) lines.push(`Sat · ${to12(sat.open)} – ${to12(sat.close)}`)
  if (hours.find((h) => h.day === 'Sunday')?.closed) lines.push('Sunday closed')
  return lines
}

export function mapsEmbedUrl(query: string) {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed`
}
export function mapsDirectionsUrl(query: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
}

export function SiteFooter() {
  const company = useContent((s) => s.company)
  const track = useContent((s) => s.track)
  const servicesAll = useContent((s) => s.services)
  const services = React.useMemo(() => sortedVisible(servicesAll), [servicesAll])
  const { pathname } = useLocation()
  const year = new Date().getFullYear()

  const nav = [
    { to: '/about', label: 'About us' },
    { to: '/services', label: 'Services' },
    { to: '/industries', label: 'Industries' },
    { to: '/projects', label: 'Projects' },
    { to: '/infrastructure', label: 'Machinery & Infrastructure' },
    { to: '/quality-safety', label: 'Quality & Safety' },
    { to: '/contact', label: 'Contact' },
    { to: '/request-quote', label: 'Request a quote' },
  ]

  return (
    <footer className="relative overflow-hidden bg-ink text-paper" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">
        Footer
      </h2>
      <div className="container-site relative pt-20 lg:pt-28">
        <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4 lg:pr-8">
            <Logo tone="light" />
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-steel-300">
              Structural steel, MS & SS equipment, CNC cutting and bending, welding and site erection, delivered from our works in {company.address.city}, {company.address.state}.
            </p>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3" aria-label="Social media">
              {company.social.map((s) => (
                <li key={s.label}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1.5 font-display text-[13px] font-medium tracking-[0.08em] text-paper uppercase">
                    <span className="link-draw pb-0.5">{s.label}</span>
                    <ArrowUpRight className="size-3.5 text-copper-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.75} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav aria-label="Footer navigation" className="lg:col-span-2">
            <p className="eyebrow text-steel-400">Company</p>
            <ul className="mt-5 grid gap-3">
              {nav.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className="link-draw text-[14px] text-steel-200 transition-colors hover:text-paper">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Services" className="lg:col-span-2">
            <p className="eyebrow text-steel-400">Services</p>
            <ul className="mt-5 grid gap-3">
              {services.map((s) => (
                <li key={s.id}>
                  <Link to={`/services/${s.slug}`} className="link-draw text-[14px] text-steel-200 transition-colors hover:text-paper">
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-2 lg:col-span-4">
            <p className="eyebrow text-steel-400">Visit & contact</p>
            <address className="mt-5 grid gap-4 text-[14px] not-italic">
              <p className="flex gap-3 text-steel-200">
                <MapPin className="mt-0.5 size-4 shrink-0 text-copper-400" strokeWidth={1.75} aria-hidden />
                <span>
                  {company.address.line1}
                  <br />
                  {company.address.city}, {company.address.state} {company.address.pincode}
                </span>
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <a href={telHref(company.phone)} onClick={() => track('phone_click', pathname)} className="flex items-center gap-3 text-paper hover:text-copper-300">
                  <Phone className="size-4 text-copper-400" strokeWidth={1.75} aria-hidden />
                  <span className="tabular-nums">{company.phone}</span>
                </a>
                <a href={whatsappHref(company.whatsapp)} target="_blank" rel="noreferrer" onClick={() => track('whatsapp_click', pathname)} className="flex items-center gap-3 text-paper hover:text-copper-300">
                  <MessageCircle className="size-4 text-copper-400" strokeWidth={1.75} aria-hidden />
                  WhatsApp us
                </a>
                <a href={`mailto:${company.email}`} onClick={() => track('email_click', pathname)} className="flex min-w-0 items-center gap-3 text-paper hover:text-copper-300 sm:col-span-2 lg:col-span-1 xl:col-span-2">
                  <Mail className="size-4 shrink-0 text-copper-400" strokeWidth={1.75} aria-hidden />
                  <span className="truncate">{company.email}</span>
                </a>
              </div>
              <div className="flex gap-3 text-steel-300">
                <Clock className="mt-0.5 size-4 shrink-0 text-copper-400" strokeWidth={1.75} aria-hidden />
                <span>
                  {formatHours(company.hours).map((l) => (
                    <span key={l} className="block">
                      {l}
                    </span>
                  ))}
                </span>
              </div>
            </address>
            <div className="relative mt-6 aspect-[16/9] overflow-hidden bg-graphite-800 ring-1 ring-white/10">
              <iframe
                title={`${company.name} location on Google Maps`}
                src={mapsEmbedUrl(company.mapQuery)}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 size-full border-0 [filter:grayscale(1)_invert(0.9)_contrast(0.9)_brightness(0.95)]"
              />
              <a
                href={mapsDirectionsUrl(company.mapQuery)}
                target="_blank"
                rel="noreferrer"
                className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 bg-ink/90 px-3 py-2 font-display text-[11px] font-medium tracking-[0.12em] text-paper uppercase backdrop-blur hover:bg-copper"
              >
                Get directions <ArrowUpRight className="size-3.5" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-4 border-t border-white/10 pt-6 pb-24 text-[13px] text-steel-400 md:flex-row md:items-center md:justify-between md:pb-8">
          <p>
            © {year} {company.legalName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to="/privacy" className="hover:text-paper">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-paper">
              Terms & Conditions
            </Link>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="inline-flex items-center gap-1.5 hover:text-paper">
              Back to top <ArrowUp className="size-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
      <p aria-hidden className="pointer-events-none -mt-[4vw] mb-[-7vw] text-center font-display text-[24vw] leading-none font-semibold tracking-[-0.05em] whitespace-nowrap text-white/[0.04] select-none">
        QUALITY
      </p>
    </footer>
  )
}
