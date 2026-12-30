import { useLocation } from 'react-router'
import { ArrowUpRight, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { useSeo } from '@/lib/seo'
import { telHref, whatsappHref } from '@/lib/utils'
import { useContent } from '@/store/content-store'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/controls'
import { Reveal } from '../components/motion'
import { PageHeroLight, SectionHeader } from '../components/page'
import { ContactForm } from '../components/enquiry-forms'
import { mapsDirectionsUrl, mapsEmbedUrl } from '../layout/site-footer'

export default function ContactPage() {
  useSeo('/contact')
  const company = useContent((s) => s.company)
  const faqs = useContent((s) => s.content.faqs)
  const track = useContent((s) => s.track)
  const { pathname } = useLocation()
  const to12 = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return `${((h! + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h! >= 12 ? 'pm' : 'am'}`
  }

  const channels = [
    { icon: Phone, label: 'Call the works', value: company.phone, href: telHref(company.phone), note: 'Mon–Sat, office hours', onClick: () => track('phone_click', pathname) },
    { icon: MessageCircle, label: 'WhatsApp', value: 'Message our team', href: whatsappHref(company.whatsapp, 'Hello Quality Fabrications, I have a fabrication enquiry.'), note: 'Send drawings or site photos', external: true, onClick: () => track('whatsapp_click', pathname) },
    { icon: Mail, label: 'Email', value: company.email, href: `mailto:${company.email}`, note: 'For drawings and tenders', onClick: () => track('email_click', pathname) },
  ]

  return (
    <>
      <PageHeroLight crumbs={[{ label: 'Contact' }]} eyebrow="Contact us" index="01" title="Talk to the people who build your steel." intro={<p>Call, message or write to us. For a detailed estimate with drawings, use the quote request instead.</p>} />

      <section className="bg-paper pb-24 lg:pb-36" aria-label="Contact options">
        <div className="container-site">
          <ul className="grid border-y border-ink/12 md:grid-cols-3">
            {channels.map((c, i) => (
              <li key={c.label} className={i > 0 ? 'border-t border-ink/12 md:border-t-0 md:border-l' : ''}>
                <a href={c.href} onClick={c.onClick} target={c.external ? '_blank' : undefined} rel={c.external ? 'noreferrer' : undefined} className="group relative flex h-full flex-col p-6 transition-colors hover:bg-white sm:p-8">
                  <c.icon className="size-6 text-copper" strokeWidth={1.5} aria-hidden />
                  <span className="eyebrow mt-10 text-stone-600">{c.label}</span>
                  <span className="mt-2 truncate font-display text-[22px] font-medium tracking-tight sm:text-[24px]">{c.value}</span>
                  <span className="mt-1 text-sm text-stone-600">{c.note}</span>
                  <ArrowUpRight className="absolute top-6 right-6 size-5 text-stone-500 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-copper sm:top-8 sm:right-8" strokeWidth={1.5} aria-hidden />
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-20 grid gap-16 lg:grid-cols-12 lg:gap-8">
            <Reveal className="lg:col-span-7">
              <h2 className="font-display text-[clamp(1.75rem,1.3rem+1.3vw,2.6rem)] leading-tight font-medium tracking-[-0.025em]">Send us a message</h2>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-stone-600">We reply to every message, usually the same working day.</p>
              <div className="mt-10">
                <ContactForm />
              </div>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-4 lg:col-start-9">
              <div className="grid gap-8 lg:sticky lg:top-28">
                <div>
                  <p className="eyebrow flex items-center gap-2 text-stone-600">
                    <MapPin className="size-3.5 text-copper" aria-hidden /> Works & office
                  </p>
                  <address className="mt-4 text-[17px] leading-relaxed not-italic">
                    {company.legalName}
                    <br />
                    {company.address.line1}
                    <br />
                    {company.address.city}, {company.address.state} {company.address.pincode}
                  </address>
                </div>
                <div>
                  <p className="eyebrow flex items-center gap-2 text-stone-600">
                    <Clock className="size-3.5 text-copper" aria-hidden /> Working hours
                  </p>
                  <dl className="mt-4 grid gap-2 text-[15px]">
                    {company.hours.map((h) => (
                      <div key={h.day} className="flex justify-between gap-4 border-b border-ink/10 pb-2">
                        <dt className="text-stone-600">{h.day}</dt>
                        <dd className="spec font-medium">{h.closed ? 'Closed' : `${to12(h.open)} – ${to12(h.close)}`}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="relative aspect-[4/3] overflow-hidden bg-paper-200 ring-1 ring-ink/10">
                  <iframe title={`${company.name} on Google Maps`} src={mapsEmbedUrl(company.mapQuery)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 size-full border-0 grayscale" />
                </div>
                <a href={mapsDirectionsUrl(company.mapQuery)} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center justify-center gap-2 bg-ink px-5 font-display text-xs font-medium tracking-[0.12em] text-paper uppercase hover:bg-graphite-800">
                  Get directions <ArrowUpRight className="size-4" strokeWidth={1.75} />
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="border-t border-ink/12 bg-paper-100 py-24 lg:py-32" aria-labelledby="contact-faq">
        <div className="container-site grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <SectionHeader index="02" eyebrow="FAQ" title="Before you call." id="contact-faq" className="lg:grid-cols-1" />
          </div>
          <Accordion type="single" collapsible className="border-t border-ink/12 lg:col-span-7 lg:col-start-6">
            {faqs.slice(0, 5).map((f) => (
              <AccordionItem key={f.id} value={f.id} className="border-ink/12">
                <AccordionTrigger className="font-display text-[19px] font-medium tracking-tight sm:text-[21px]">{f.question}</AccordionTrigger>
                <AccordionContent className="max-w-2xl text-[15px] leading-relaxed text-stone-600">{f.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </>
  )
}
