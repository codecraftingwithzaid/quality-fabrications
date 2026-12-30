import { useLocation } from 'react-router'
import { Check, MessageCircle, Phone } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { telHref, whatsappHref } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { Reveal } from '../components/motion'
import { PageHeroLight } from '../components/page'
import { QuoteForm } from '../components/enquiry-forms'

const checklist = ['General arrangement or fabrication drawings', 'Material grade and finish or coating', 'Quantities or approximate tonnage', 'Delivery location and required date', 'Whether erection at site is needed']

export default function RequestQuotePage() {
  useSeo('/request-quote')
  const company = useContent((s) => s.company)
  const track = useContent((s) => s.track)
  const { pathname } = useLocation()

  return (
    <>
      <PageHeroLight crumbs={[{ label: 'Request a quote' }]} eyebrow="Request a quote" index="01" title="Tell us what you need to build." intro={<p>Share your requirement and drawings. An engineer will review them and come back with questions, a budgetary estimate or a detailed quotation.</p>} />

      <section className="bg-paper pb-24 lg:pb-36" aria-label="Quote request">
        <div className="container-site grid gap-16 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <QuoteForm />
          </div>

          <Reveal delay={0.1} className="lg:col-span-3 lg:col-start-10">
            <aside className="grid gap-8 lg:sticky lg:top-28" aria-label="Other ways to reach us">
              <div className="bg-ink p-7 text-paper">
                <p className="eyebrow text-copper-400">Prefer to talk?</p>
                <p className="mt-4 font-display text-[22px] leading-tight font-medium">Speak to an engineer directly.</p>
                <div className="mt-6 grid gap-2">
                  <a href={telHref(company.phone)} onClick={() => track('phone_click', pathname)} className="flex h-12 items-center gap-3 px-4 text-sm font-semibold ring-1 ring-white/20 ring-inset hover:bg-white/8">
                    <Phone className="size-4 text-copper-400" strokeWidth={1.75} aria-hidden /> {company.phone}
                  </a>
                  <a
                    href={whatsappHref(company.whatsapp, 'Hello Quality Fabrications, I would like a quotation.')}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => track('whatsapp_click', pathname)}
                    className="flex h-12 items-center gap-3 bg-copper px-4 text-sm font-semibold hover:bg-copper-600"
                  >
                    <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden /> WhatsApp drawings
                  </a>
                </div>
              </div>
              <div>
                <p className="eyebrow text-stone-600">What helps us quote faster</p>
                <ul className="mt-4 grid gap-3">
                  {checklist.map((c) => (
                    <li key={c} className="flex items-start gap-3 text-[14.5px] leading-snug">
                      <Check className="mt-0.5 size-4 shrink-0 text-copper" strokeWidth={2} aria-hidden />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="border-t border-ink/12 pt-6 text-[13px] leading-relaxed text-stone-600">Your drawings are used only to prepare the quotation and are not shared outside our team.</p>
            </aside>
          </Reveal>
        </div>
      </section>
    </>
  )
}
