import { useSeo } from '@/lib/seo'
import { useContent } from '@/store/content-store'
import { PageHeroLight } from '../components/page'

function LegalBody({ sections }: { sections: [string, string][] }) {
  return (
    <section className="bg-paper pb-24 lg:pb-36">
      <div className="container-site grid gap-10 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <p className="border-l-2 border-copper bg-paper-100 p-4 text-[13px] leading-relaxed text-stone-700">Template text for the prototype. Have it reviewed by your legal adviser before the site goes live.</p>
        </aside>
        <div className="grid gap-10 lg:col-span-7 lg:col-start-5">
          {sections.map(([title, body], i) => (
            <article key={title} className="border-t border-ink/12 pt-7">
              <h2 className="flex items-baseline gap-4 font-display text-[22px] font-medium tracking-tight">
                <span className="spec text-xs text-copper">{String(i + 1).padStart(2, '0')}</span>
                {title}
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-stone-600">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function PrivacyPage() {
  useSeo('/privacy', { title: 'Privacy Policy | Quality Fabrications', description: 'How Quality Fabrications collects, uses and protects information shared through this website.' })
  const company = useContent((s) => s.company)
  return (
    <>
      <PageHeroLight crumbs={[{ label: 'Privacy Policy' }]} eyebrow="Legal" title="Privacy policy." intro={<p>How we handle the information you share with us through this website.</p>} />
      <LegalBody
        sections={[
          ['Information we collect', 'When you send an enquiry or quote request we collect your name, company, phone number, email address, project details and any drawings you attach. We also collect anonymous usage statistics to improve the website.'],
          ['How we use it', 'We use your details only to respond to your enquiry, prepare quotations and deliver the work you request. We do not sell or rent your information.'],
          ['Drawings and documents', 'Drawings and documents are used only to evaluate and execute your project and are shared within our team or with subcontractors bound by confidentiality where the work requires it.'],
          ['Retention', 'Enquiry records are kept for as long as needed to serve you and meet legal and tax obligations, after which they are deleted or anonymised.'],
          ['Your choices', `You can ask us to update or delete your information at any time by writing to ${company.email}.`],
        ]}
      />
    </>
  )
}

export function TermsPage() {
  useSeo('/terms', { title: 'Terms & Conditions | Quality Fabrications', description: 'Terms governing the use of the Quality Fabrications website.' })
  return (
    <>
      <PageHeroLight crumbs={[{ label: 'Terms & Conditions' }]} eyebrow="Legal" title="Terms & conditions." intro={<p>The terms that apply when you use this website.</p>} />
      <LegalBody
        sections={[
          ['Use of this website', 'The content on this website is provided for general information about our services. It does not form an offer or a contract.'],
          ['Quotations', 'Quotations are issued separately in writing and are governed by the terms stated in each quotation, including validity, payment and delivery terms.'],
          ['Project information', 'Project descriptions, figures and photographs are representative. Specifications for your work are confirmed in the quotation and approved drawings.'],
          ['Intellectual property', 'Text, layouts and graphics on this website belong to Quality Fabrications or are used under licence, and may not be reproduced without permission.'],
          ['Jurisdiction', 'These terms are governed by the laws of India, and disputes are subject to the jurisdiction of courts in Indore, Madhya Pradesh.'],
        ]}
      />
    </>
  )
}
