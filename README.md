# Quality Fabrications — website & business console (prototype)

A public website and an authenticated admin panel for **Quality Fabrications**, a metal fabrication and industrial engineering company in Indore, Madhya Pradesh. Both share one design system and one in-browser data layer, so edits in the admin show up on the website immediately.

> This is a frontend prototype. There is no backend: data lives in the browser (`localStorage`), sign-in is simulated, and no email, WhatsApp, Google, analytics or payment service is connected. Every place where that matters is labelled in the UI.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

Requires Node 22.22+ (React Router 8). The admin is at `/admin`; on the sign-in screen use **Fill demo credentials** (owner account `rohit@qualityfabrications.in`, any password of 4+ characters).

## What's included

**Public website** — Home (hero, trust figures, about, services, featured projects, why us, machinery gallery, industries, quality & safety, testimonials, final CTA), About, Services, six service detail pages, Industries, Projects (filterable), project detail with lightbox gallery, Machinery & Infrastructure, Quality & Safety, Contact, Request a Quote, Privacy, Terms and a 404 page. Sticky header with a services mega menu, full-screen mobile menu, mobile call / WhatsApp / quote bar, footer with map.

**Admin** — Dashboard (KPIs with definitions, date filters incl. custom range, trends, conversion, lead sources, follow-ups, active projects, payment position, activity), Analytics (website + business), Enquiries & Leads (table and drag-and-drop pipeline, detail page with notes, follow-ups, assignment, attachments, timeline, convert to client), Clients (GSTIN-validated profiles with tabs for enquiries, quotations, invoices, payments, projects, documents, notes), Quotations (builder with live A4 preview, send, accept, decline, duplicate, convert to invoice), Invoices (builder, detail with partial payments and history), Payments, Projects (8-stage milestone tracking), Documents, Portfolio (multi-image editor; drives the public projects pages), Services, Testimonials, Website Management (CMS incl. SEO with snippet preview), Google Business (all three connection states), Team & Permissions (role matrix), Company Settings (tax, bank, numbering, terms, data reset/export). Light and dark themes persist across reloads; Ctrl/⌘ K opens a command palette.

**Design Studio** (`/admin/studio`) — engineering drawing projects inside the admin: a 2D and 3D editor on one parametric model, revisions with four-eyes review, watermarked drawing sets released through the existing quotations, invoices and payments, and a template library of 124 parametric starting points (105 functional, 13 partial, 6 catalogue only) across ten categories, from welding tables and stairs to sheds, tanks, towers and bridges. Templates are design starting points: default member sizes, connections and foundations are indicative and have not been designed or checked against any code. Details: [docs/design-studio.md](docs/design-studio.md), [docs/template-library-plan.md](docs/template-library-plan.md) and the generated [docs/template-support.md](docs/template-support.md).

### Behaviour worth knowing

- **GST**: documents split CGST + SGST when the client's billing state is Madhya Pradesh (23), otherwise IGST. Totals round to the rupee and print the amount in words (lakh / crore).
- **Computed statuses**: quotation *Expired* and invoice *Paid / Partially Paid / Overdue* are derived at read time from validity dates, due dates and payments, using the business time zone (Asia/Kolkata). They are never stored.
- **Numbering**: `QF/Q/26-27/0001` and `QF/INV/26-27/0001`, sequential per Indian financial year (April–March).
- **PDF**: *Download PDF* renders the document into a print-only layer and opens the browser print dialog (choose *Save as PDF*). The file name defaults to the document number.
- **Forms**: Zod validation with inline errors, honeypot field, minimum fill time and a one-per-minute limit. Quote requests (with attachments) and contact messages become enquiries in the admin.
- **Seed data**: sample enquiries, quotations, invoices and projects are generated with dates relative to the day you first open the app. *Company Settings → Reset demo data* regenerates them.

## Design system

- **Type**: Space Grotesk (display, labels, figures) paired with Manrope (body, UI). Editorial scale tokens `text-display-xl/lg/md`, `text-heading`, `text-subheading`, `text-lead`; `eyebrow` and `spec` utilities for technical labels.
- **Colour**: graphite/ink and warm paper primitives with a restrained copper accent (`#B4541C`, 5:1 with white text). The admin uses semantic tokens (`background`, `card`, `muted`, `primary`, `success`…) with separately tuned light and dark palettes and chart colours — see `src/styles/globals.css`.
- **Detailing**: chamfered "cut plate" corners, drafting-grid hairlines, index numerals, dimension lines and an engineering title block on documents.
- **Components**: shadcn-style primitives on Radix in `src/components/ui` (button, inputs, field, select, checkbox, switch, tabs, segmented control, dialog, sheet, confirm dialog, dropdown, popover, tooltip, command, calendar, badge, card, table, skeleton, empty state, toasts). Icons are Lucide only.
- **Motion**: Motion (`motion/react`) for reveals, parallax, masked headline lines and transitions; everything respects `prefers-reduced-motion`.

## Project structure

```
src/
  site/        public website: layout, sections, pages, forms
  admin/       admin: layout (sidebar, topbar, palette), components, pages, metrics
  components/  shared UI primitives, brand mark, responsive image
  store/       zustand stores (content, business, ui) persisted to localStorage
  data/        domain types and seed data
  lib/         dates (IST), finance (GST, totals, statuses), formatting, SEO
public/images/ responsive WebP renditions of the stock photography
scripts/       QA tooling (Playwright, uses the installed Chrome)
```

## Quality checks

```bash
npm test          # unit tests (Vitest): Design Studio geometry, families, templates, store, documents
node scripts/studio-flows.mjs  # Design Studio end-to-end: editor, revisions, sales, deliverables, template library
npm run qa        # every route at 320–1920 px (+ dark admin): overflow, console errors, broken images
npm run qa:flows  # end-to-end flows: sign-in, quote form → admin, theme persistence, palette,
                  # portfolio publish, quotation → invoice → partial payment, pipeline, mobile menu
```

The browser scripts expect the dev server on port 5173 (override with `QA_BASE`, for example `QA_BASE=http://localhost:4173` with `npm run preview`). `studio-flows.mjs` clears its own headless browser's storage first; it does not touch your browser.

## Before going live

- Replace placeholder phone numbers, GSTIN, PAN, bank details, address and illustrative figures (Company Settings and Website Management).
- Replace stock photography (see `CREDITS.md`) with the company's own project photographs, and the sample testimonials with approved client quotes.
- Add a backend for authentication, storage, file uploads, email delivery and permission enforcement; connect Google Analytics and the Google Business Profile API.
- Pre-render or server-render public pages for search indexing, and regenerate `public/sitemap.xml` from published services and projects.
