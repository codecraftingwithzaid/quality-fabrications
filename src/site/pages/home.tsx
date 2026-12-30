import { useSeo } from '@/lib/seo'
import { useContent } from '@/store/content-store'
import { HomeHero } from '../sections/hero'
import { StatsBand } from '../sections/stats'
import { AboutSplit, ServicesShowcase } from '../sections/about-services'
import { FeaturedProjects } from '../sections/projects'
import { IndustriesPanels, MachineryGallery, QualityProcess, WhyChooseUs } from '../sections/capabilities'
import { FinalCta, Testimonials } from '../sections/closing'

/** schema.org LocalBusiness data for local search, built from Company Settings. */
function LocalBusinessJsonLd() {
  const c = useContent((s) => s.company)
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: c.name,
    description: 'Metal fabrication and industrial engineering: structural steel, MS & SS fabrication, CNC cutting and bending, welding and site erection.',
    url: `https://${c.website}`,
    telephone: c.phone,
    email: c.email,
    address: { '@type': 'PostalAddress', streetAddress: c.address.line1, addressLocality: c.address.city, addressRegion: c.address.state, postalCode: c.address.pincode, addressCountry: 'IN' },
    geo: { '@type': 'GeoCoordinates', latitude: c.coordinates.lat, longitude: c.coordinates.lng },
    openingHoursSpecification: c.hours.filter((h) => !h.closed).map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.day, opens: h.open, closes: h.close })),
    areaServed: ['Indore', 'Madhya Pradesh', 'India'],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
}

export default function HomePage() {
  useSeo('/')
  return (
    <>
      <LocalBusinessJsonLd />
      <HomeHero />
      <StatsBand />
      <AboutSplit />
      <ServicesShowcase />
      <FeaturedProjects />
      <WhyChooseUs />
      <MachineryGallery />
      <IndustriesPanels />
      <QualityProcess />
      <Testimonials />
      <FinalCta />
    </>
  )
}
