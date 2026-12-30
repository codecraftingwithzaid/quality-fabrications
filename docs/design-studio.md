# Design Studio — architecture and dependency plan

Engineering Design Studio inside the existing Quality Fabrications admin (`/admin/studio`).
This document records what the repository provides, the decisions taken, and how each
requirement maps to code. It was the working plan for the five phases and now records what was built and how it was verified.

The parametric template library (124 templates, 20 families) is described in [template-library-plan.md](template-library-plan.md); its support report is [template-support.md](template-support.md).

## 1. What the repository provides (survey)

| Area | Finding | Consequence for the Studio |
| --- | --- | --- |
| Framework | Vite 8 SPA, React 19.3, TypeScript 7 (strict), Tailwind 4, radix-ui, React Router 8 (lazy routes via `page()` in `src/router.tsx`) | Studio pages are lazy child routes of `/admin`. |
| Backend / DB / ORM | **None.** All data lives in zustand stores persisted to `localStorage` (`qf-content`, `qf-business`, `qf-ui`). | No server-side authorisation, transactions or file hosting exist. The Studio says so in the UI and never pretends otherwise. |
| Auth | Simulated sign-in (`useUi().session`), guard in `AdminLayout`. | Reused. No second auth system. |
| RBAC | Business roles (`owner, admin, sales, accounts, projects, content`) and a stored, unenforced permission matrix. | Studio roles are layered on top (defaults derived from the business role) and **are enforced** in the Studio UI and store actions. |
| Layout / design system | Sidebar groups (`nav-config.ts`), topbar breadcrumbs, command palette, hand-written shadcn-pattern primitives, copper/graphite tokens, Space Grotesk + Manrope, Lucide icons, Motion (`m as motion`, LazyMotion strict). | Reused everywhere. The editor gets an immersive full-bleed variant of `AdminLayout` through a route `handle`. |
| Clients, quotations, invoices, payments, documents | `useBusiness` store with `newQuotation/saveQuotation/convertQuotationToInvoice/newInvoice/saveInvoice/recordPayment/addDocuments`; computed invoice/quotation statuses (`buildInvoiceRows`, `quotationStatus`). | Drawing charges become normal quotation/invoice line items. Payment state is read from the existing invoices and payments. No second financial system. |
| Company profile | `useContent().company` (name, address, GSTIN, prefixes, signatory). | Title blocks and watermark text are built from it. Nothing company-specific is hardcoded. |
| PDF | Commercial documents use browser print (`usePrint`, `#print-root`, A4 only). | Drawing sets need A4/A3/A2, multi-sheet and stored files, so the Studio adds a small vector PDF writer (no dependency). Browser print stays available. |
| File storage | Uploads are data URLs inside localStorage (≈5 MB quota). | Models, revision snapshots and generated files go to **IndexedDB** (`qf-studio-db`); only metadata stays in localStorage (`qf-studio`). |
| Notifications | In-store notifications (no email/push). | Studio activity is logged to its own audit log; nothing claims email delivery. |
| Tests | None (Playwright QA scripts only). | Add Vitest for geometry, persistence, permissions and commercial rules. |

## 2. Dependency evaluation

| Candidate | Version / licence | Decision | Reason |
| --- | --- | --- | --- |
| `three` | 0.188 MIT | **Install** | 3D rendering, `STLExporter`, `GLTFExporter`, `OrbitControls`, `TransformControls`, `RoomEnvironment` from `three/addons` (no extra packages). |
| `@react-three/fiber` | 9.8 MIT, peer React `>=19 <19.4` | **Install** | Declarative scene that maps the model to meshes, automatic disposal on unmount. Compatible with React 19.3. |
| `@types/three` | 0.188 | **Install (dev)** | Types. |
| `@react-three/drei` | 10.7 MIT | Skip | 21 transitive deps (mediapipe, hls.js, detect-gpu, stats…). The few helpers needed (orbit/transform controls, edges, grid, gizmo) are thin wrappers over `three/addons`. |
| `konva` / `react-konva` | 10.14 / 19.3 MIT | Skip | Canvas (raster) output. Drawing sheets must be vector, so an SVG engine is used for both the editor and the sheets. |
| `replicad` + `replicad-opencascadejs` | MIT + LGPL-2.1, ≈49 MB WASM | Skip (documented) | Only needed for B-rep booleans and STEP. Too heavy for this SPA; STEP export is reported as unsupported. |
| `opencascade.js` | 1.1.1 LGPL-2.1, last release 2023 | Skip | Stale, LGPL, heavy. |
| GSAP | — | Skip | Motion already covers UI animation; 3D animation runs in the render loop. |
| `vitest` | 5.1 MIT, peer Vite 8 | **Install (dev)** | Unit tests. |

Formats: PDF (own vector writer), SVG, PNG (rasterised from the same SVG), DXF R12 ASCII (own writer and a reader for LINE/LWPOLYLINE/POLYLINE/CIRCLE/ARC/TEXT), STL and GLB (three exporters), native JSON. **STEP and IFC are not supported** and the UI says so.

## 3. Architecture

```
src/studio/
  model/        Pure TypeScript. No React, no three. Units: millimetres. Axes: X span, Y length, Z up.
    types.ts        DesignModel (serialisable), StructureParams, elements, annotations, sheets
    defaults.ts     reference structure (30 x 15 x 8 m gable shed, 5 bays) and new-model factory
    math.ts, units.ts, profiles.ts, shapes.ts   vectors, display units (mm / m / ft-in), section outlines, solids
    components.ts   component type registry, presets -> elements, transforms
    generate.ts     model -> parts (deterministic ids), grids, key values
    views.ts        orthographic projection: Floor plan, Top, Front, Rear, Left, Right, Section, Detail
    dimensions.ts   auto dimensions and associative user dimensions (values read from geometry)
    snap.ts         grid, endpoint, midpoint, intersection and centre snapping
    validate.ts     geometry, configuration, company-rule and reference checks
    schedule.ts     component and material schedules (approximate weights from density)
    diff.ts         revision comparison
    serialize.ts    zod schema validation, migration, stable hash, native export format
    graphics.ts     2D graphics shared by the editor and the sheets
  sheets/       display list -> SVG / PNG / vector PDF, sheet layout + title block + watermark,
                DXF R12 writer/reader, ZIP writer, deliverable generation, drawing-set preview
  store/        studio-store (localStorage metadata), model-db (IndexedDB), editor-store, seed
  access.ts     studio roles and capabilities (single source for UI and store checks)
  commerce.ts   package pricing, read-time commercial state; commerce-actions.ts creates quotations/invoices
  hooks.ts      access, commercial index, effective statuses, useRun (store action -> toast + { ok, value })
  pages/        overview, projects, project detail, new design, templates, template editor, components,
                materials, packages, deliverables, approvals, revisions, settings
  editor/       shell, toolbar, panels, dialogs, 2D viewport (SVG), 3D viewport (lazy chunk), exports
  __tests__/    Vitest: geometry, studio rules, documents, performance
```

* **One model, two renderers.** The editor edits a `DesignModel` JSON. `generate()` turns it into parts. The SVG engine projects those parts into 2D views; the 3D viewport renders the same parts. Nothing stores meshes or screenshots.
* **Parametric core.** Structure parameters (length, width, eave height, bays, roof type/pitch/rise, frame system, purlin/girt spacing, bracing, cladding, openings…) drive the geometry. Generated parts have deterministic ids (`col:F2:L`) so per-part overrides (hide, lock, material, profile) survive regeneration; orphaned overrides are reported by validation.
* **Statuses are computed.** Quoted / Awaiting Payment / Paid come from the linked quotation, invoice and payments at read time. One selector (`effectiveStatus`) feeds lists, counters and the overview.
* **Revisions are immutable.** Submitting creates a snapshot in IndexedDB with a SHA-256 hash. Approved or delivered revisions are never overwritten; editing after approval requires starting a new revision.
* **Watermarks are part of document generation.** Sheets are built as a display list; the watermark is added to that list before it becomes SVG, PDF or PNG.
* **Access.** Studio roles: Studio Administrator, Designer, Engineer / Reviewer, Sales / Quotation Manager, Read-only Viewer. Enforced in the UI and in store actions. Without a server this is a client-side control, not a security boundary; the capability checks are isolated in `access.ts` so a backend can enforce the same rules.

## 4. Data entities (conceptual -> implementation)

| Entity | Where |
| --- | --- |
| drawing_projects, drawing_templates, drawing_components, drawing_materials, drawing_packages, drawing_orders, drawing_deliverables (metadata), drawing_reviews, drawing_revisions (metadata), drawing_activity_logs, model versions (metadata) | `qf-studio` (localStorage) |
| model working copy, version checkpoints, revision snapshots, generated files, attachments | IndexedDB `qf-studio-db` |
| drawing_sheets | inside the model (`model.sheets`), so a revision snapshot regenerates the same sheets |
| clients, users, quotations, invoices, payments, documents | existing `qf-business` store (reused, not duplicated) |

## 5. Limits stated in the product

* **No server.** Studio roles are checked in the UI and in every store action (`guard()` throws `AccessError`), but in a browser-only build anyone with access to the device can read `localStorage` and IndexedDB. This is a client-side control, not a security boundary. Server-side authorisation for models and files needs a backend; `access.ts` holds the rules a backend would enforce.
* **No sharing links or email.** Releasing a deliverable records the recipient, expiry and download permission in the console; the files are sent by hand. The release dialog says so.
* **Browser storage.** Models, versions, snapshots and generated files live in this browser's IndexedDB. Clearing site data removes them; *Studio Settings → Data* exports and imports designs.
* **Engineering.** Validation covers geometry, configuration and the company rules you set (bay, purlin and girt spacing, pitch, eave height, span). It does not compute loads, size members, check structural safety or certify anything. Internal approval is a company review step, labelled "internally approved, not certified". Unreviewed designs are labelled conceptual and not for construction.
* **Formats.** PDF (vector), SVG, PNG, DXF R12 (ASCII, import and export), STL, GLB and the native JSON format. **STEP and IFC are not supported**; the export menu says so instead of offering them.
* **3D captures are raster images** and are labelled as illustrations. Drawing sheets are vector.
* **Seed prices are examples** and are labelled as such on the Packages page.

## 6. Phase checklist

Each phase is ticked only for behaviour that was exercised by a test or a browser run listed in section 8.

- [x] **Phase 1** — navigation group (admin-only, hidden for members without a Studio role), overview metrics from real records, drawing projects (search, filters, sort, pagination, bulk assign/archive, detail page with timeline, attachments and revisions), templates, editor shell, parametric model.
- [x] **Phase 2** — SVG 2D engine (pan/zoom, grid, rulers, axes, eight views), lazy 3D viewport (orbit/pan/zoom, fit, standard views, perspective/orthographic, solid/wire/X-ray, edges, shadows, section clipping, exploded view, assembly sequence, camera transitions, placement and material transitions), shared geometry, component library, dimensions derived from geometry.
- [x] **Phase 3** — line/rectangle/polygon/circle/arc tools with typed lengths, dimensions (horizontal, vertical, aligned, angular, radius, diameter), text/leader/callout annotations, snapping, select/move/rotate/scale, align, group, copy/paste/duplicate, layers (visibility, lock), undo/redo, materials and finishes, templates created from a design.
- [x] **Phase 4** — immutable revisions (hash-checked snapshots, compare, restore into the working copy, notes), four-eyes review, vector PDF sheets (A4/A3/A2, title block from the company profile, drawing index, page numbers, print), watermarks baked into generated files, packages and pricing, orders that become normal quotations and invoices, payments from Finance, release gate (approved + paid, or an administrator override with a logged reason).
- [x] **Phase 5** — import (native JSON, DXF), export (PDF, SVG, PNG, DXF, STL, GLB, JSON), validation report, performance budget (instanced 3D batches, cached previews, debounced autosave, crash recovery copy), error boundary around the 3D view, tests.

## 7. Acceptance criteria

| # | Criterion | Evidence |
| --- | --- | --- |
| 1 | Admin-only access | Routes live under `/admin` behind the existing session guard; E2E *Members without a Studio role do not see the Design Studio*; unit *maps business roles*, *enforces capabilities in store actions* |
| 2 | Existing pages keep working | E2E *Existing admin pages still work*; `npm run qa:flows` 10/10; `npm run qa` sweep (now including the Studio routes) |
| 3–5 | Create a project from a template, edit dimensions | E2E *Designer creates a drawing project…*, *Editing a parameter regenerates the plan and the dimensions*; unit *regenerates when dimensions change* |
| 6 | 2D and 3D stay in sync | One `DesignModel` → `generate()` → both renderers; E2E *2D views (elevation, section) and the 3D view render from the same model*; unit *2D views share the model geometry* |
| 7 | Select and manipulate | E2E *Line tool with typed length creates a member; undo and redo work*; unit *moves and rotates elements precisely* |
| 8–9 | Save, reconstruct, autosave, recovery | E2E *Save creates a version; the model is reconstructed after reload*, *Unsaved changes survive a reload and can be recovered*; unit *round-trips the model* |
| 10 | Revisions preserved | E2E *Designer submits the revision; the editor locks*; unit *runs submit → review → approve*, *hashes equal models equally* |
| 11 | Previews | Template cards and previews, sheet preview; E2E *Drawing sheets preview as a watermarked vector set* |
| 12–13 | Branded documents, watermark policies | Unit *title block from the company profile*, *bakes the watermark into the drawing content*, *structurally valid multi-page PDF*; E2E preview and release |
| 14–15 | Charges managed through existing quotations, invoices and payments | E2E *Sales prices the package and raises a quotation…*, *Quotation converts to an invoice, the invoice is issued and paid in Finance*; unit *prices packages with revisions, rush and GST* |
| 16 | Access protects documents | Release gate and download rules, E2E *Released deliverable…*, *Read-only viewer…*; unit *blocks unwatermarked deliverables until paid…*. Client-side only (section 5) |
| 17 | Desktop, tablet, mobile | `npm run qa` at 320–1920 px including the Studio routes; screenshot sweep at 390, 820, 1440 and 1600 px |
| 18–19 | No placeholders, clear errors | Unsupported features are stated, not shown as dead buttons; store errors surface as toasts; imports and typed values are validated with messages |
| 20 | Tests | 304 unit tests (geometry, persistence, permissions, commerce, documents, performance, template families and catalogue, store migration, revisions' geometry check) and 24 browser checks |

## 8. How it was verified

```bash
npm test                              # Vitest: 304 tests
npm run build                         # tsc -b + vite build
node scripts/studio-flows.mjs         # 24 browser checks across designer, reviewer, sales, viewer, no-access, admin and the template library
npm run qa:flows                      # the original 10 admin and site flows
npm run qa                            # responsive sweep incl. Studio routes: overflow, console errors, broken images
```

The browser scripts need the dev server on port 5173 (`QA_BASE` overrides it) and an installed Chrome. `studio-flows.mjs` starts by clearing this origin's `localStorage` and the Studio IndexedDB, so it replaces any data you created in that browser profile (it uses its own headless profile, not yours).
