import type { CompanyProfile } from '../types'

/**
 * Company profile. Contact numbers, GSTIN, PAN and bank details are
 * placeholders in a valid format and must be replaced in Company Settings.
 */
export const companySeed: CompanyProfile = {
  name: 'Quality Fabrications',
  legalName: 'Quality Fabrications',
  tagline: 'Engineering Strength. Crafting Possibilities.',
  phone: '+91 90000 00000',
  whatsapp: '+91 90000 00000',
  email: 'enquiry@qualityfabrications.in',
  website: 'www.qualityfabrications.in',
  address: {
    line1: 'Sector E, Sanwer Road Industrial Area',
    line2: 'Near Sanwer Road',
    city: 'Indore',
    state: 'Madhya Pradesh',
    stateCode: '23',
    pincode: '452015',
    country: 'India',
  },
  mapQuery: 'Sanwer Road Industrial Area, Indore, Madhya Pradesh',
  coordinates: { lat: 22.7639, lng: 75.8434 },
  hours: [
    { day: 'Monday', open: '09:30', close: '18:30', closed: false },
    { day: 'Tuesday', open: '09:30', close: '18:30', closed: false },
    { day: 'Wednesday', open: '09:30', close: '18:30', closed: false },
    { day: 'Thursday', open: '09:30', close: '18:30', closed: false },
    { day: 'Friday', open: '09:30', close: '18:30', closed: false },
    { day: 'Saturday', open: '09:30', close: '17:00', closed: false },
    { day: 'Sunday', open: '', close: '', closed: true },
  ],
  gstin: '23AAAAA0000A1Z5',
  pan: 'AAAAA0000A',
  bank: { name: 'Bank name (placeholder)', account: 'XXXX XXXX 4521', ifsc: 'XXXX0000000', branch: 'Indore Industrial Estate' },
  social: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/' },
    { label: 'Instagram', url: 'https://www.instagram.com/' },
    { label: 'YouTube', url: 'https://www.youtube.com/' },
  ],
  quotationPrefix: 'QF/Q',
  invoicePrefix: 'QF/INV',
  quotationTerms: [
    'Prices are ex-works Indore. Transportation is charged separately where shown.',
    'GST will be charged as applicable at the time of invoicing.',
    'Payment: 30% advance with purchase order, 60% before dispatch against proforma invoice, 10% within 15 days of delivery.',
    'Delivery: 4–6 weeks from receipt of advance and approval of shop drawings.',
    'Material: IS 2062 E250 unless specified otherwise. Weight variation of ±5% will be billed at actuals.',
    'Civil work, foundation bolts, scaffolding and crane at site are excluded unless listed in the scope.',
    'This quotation is valid for the period stated above.',
  ],
  invoiceTerms: [
    'Payment is due by the date stated on this invoice.',
    'Interest at 18% per annum may be charged on amounts outstanding after the due date.',
    'Please quote the invoice number with every remittance.',
    'Subject to Indore jurisdiction.',
  ],
  defaultValidityDays: 15,
  defaultPaymentDays: 30,
  timezone: 'Asia/Kolkata',
  signatory: { name: 'Rohit Malviya', designation: 'Managing Partner' },
}
