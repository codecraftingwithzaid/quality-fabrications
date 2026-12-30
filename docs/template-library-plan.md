# Parametric Template Library: analysis and implementation plan

Status: **implemented.** Sections 1 to 9 are the plan as approved; section 10 records what was built, where it differs from the plan, and how it was verified. The per-template support report is generated from the catalogue: [template-support.md](template-support.md).
Scope: extend the existing Design Studio (`src/studio`) with a library of 100+ parametric templates, from small fabricated items to large industrial structures, without a second CAD engine or model system.

---

## 1. What exists today

| Area | Current implementation | Files |
| --- | --- | --- |
| Model | One serialisable `DesignModel` (mm, degrees; X span, Y length, Z up): `structure` (shed parameters or `null`), `overrides` per generated part, `elements`, `annotations`, `layers`, `views`, `sheets`, `meta`. Schema version 1. | `model/types.ts` |
| Parametric generator | One generator, `buildStructure()`, for a single-span portal or truss shed: columns, end-wall posts, rafters or trusses, purlins, eave struts, girts, bracing, base plates, anchor bolts, conceptual pads, roof and wall cladding, skylights, gutters, downpipes. Openings are hosted on walls. Part ids are deterministic (`col:F2:L`). | `model/generate.ts` |
| Elements | 11 kinds. Free geometry: member, arc, box, cylinder, prism. Hosted: opening. Simple parametric components: stair (straight only), platform (4 legs), ladder (no cage), handrail, walkway (level only). | `model/types.ts`, `generate.ts` (`elementParts`), `model/components.ts` |
| Geometry primitives | Four part shapes: `member` (profile swept along a line, with roll), `box`, `cylinder`, `prism` (outline extruded). Profiles: I, C, Z, RHS, CHS, L, flat, rod. | `model/shapes.ts`, `model/profiles.ts` |
| 2D | Generic orthographic projection of parts into 8 views; cut/overhead/hidden styles by position; associative user dimensions; snapping. | `model/views.ts`, `dimensions.ts`, `snap.ts`, `editor/viewport-2d.tsx` |
| 3D | three.js + R3F, instanced batches by geometry key, materials from the library, clipping, explode, assembly sequence. | `editor/viewport-3d.tsx`, `editor/three-geometry.ts` |
| Templates | `DrawingTemplate`: name, category (10 shed-type values), status, version, `params: StructureParams` (required), `ranges` (length, width, eave, bays, pitch), `roofOptions`, `configurations` (patches of shed params), default `elements`. 10 seeded templates, all sheds. | `types.ts`, `store/seed.ts` |
| Template UI | Card grid with category filter and search, a preview dialog, a shed-only template editor, New Design with a shed-only size step. Publishing again increments `version`. | `pages/templates.tsx`, `template-editor.tsx`, `new-design.tsx` |
| Project creation | Copies template params and elements into a new model (projects are independent of the template), stores it in IndexedDB, opens the editor. | `project-factory.ts` |
| Storage | Metadata (projects, templates, presets, materials, settings) in the persisted zustand store `qf-studio` (localStorage); models, versions, revision snapshots and files in IndexedDB. | `store/studio-store.ts`, `store/model-db.ts` |
| Validation | Generator problems, shed checks, template range checks, company rules (bay, purlin, girt spacing, pitch, eave, span), element sanity ranges, overlaps, floating members, materials, references. | `model/validate.ts` |
| Tests | 42 Vitest unit tests (geometry, persistence, permissions, commerce, documents, performance) and a Playwright suite (`scripts/studio-flows.mjs`). | `src/studio/__tests__`, `scripts/` |

## 2. Limitations that matter for this request

1. **Only sheds are parametric.** Everything outside a single-span shed (multi-span halls, racks, tanks, towers, bridges, gates, trolleys…) has no generator. The five simple component kinds cover a small part of stairs and platforms (no landings, L/U stairs, cages, ramps, infill, multi-level platforms).
2. **The template type is shed-only.** `params: StructureParams` is required and `TemplateRanges` only knows length, width, eave height, bays and pitch. Cards, the preview dialog, New Design step 2 and the template editor all read `t.params.length/width/eaveHeight`.
3. **No cone, frustum or pyramid shape.** Tanks with cone roofs, hoppers, silos, cyclones, tapered stacks and pyramid roofs cannot be represented with the four primitives.
4. **Building assumptions outside the generator.** Automatic dimensions (`autoDims`), grid lines (`viewGrids`), work planes (`workPlane`), the section marker in plan, the default section position, the project summary (`summarize`) and the company rules all read `model.structure`. A design without a shed gets no automatic dimensions or grids.
5. **Sections are outline-based.** A part that crosses the section plane is drawn with the cut style but not sliced. That is fine for members seen end-on, but a tank shell cut through its axis would look solid.
6. **Templates live in the persisted store.** They are seeded once into localStorage. A template added in a later release never reaches a browser that already has data, and the persist `merge` lets the stored list replace the seed list completely.
7. **No template version history.** Publishing again bumps `version`, but earlier versions are not kept. Projects record `templateId` and `templateVersion`, but nothing can show what that version contained.
8. **"Save as → Template" loses work.** For a design without a shed it silently substitutes the default 30 × 15 m shed (`model.structure ?? defaultStructure()` in `editor/dialogs.tsx`). It also drops user-drawn geometry (category `custom`), part overrides, annotations, layers and groups.
9. **Bundle placement.** The admin sidebar imports `@/studio/hooks`, so the Studio store, seeds and generator (chunk `hooks-*.js`, 110.9 kB, 36.8 kB gzip) load on every admin page. A 100+ template catalogue and new generators must not join that chunk.
10. **Approved drawings depend on generator code.** Revision snapshots store parameters, and release files are regenerated from them. A later generator change could alter the geometry of an approved revision without anyone noticing. The integrity check hashes the stored model, not the generated geometry.
11. **Safety wording is ad hoc.** Disclaimers exist in settings notes and README text, but nothing stops a template description from claiming a design is safe or compliant.

What already works in our favour: everything downstream of `Part[]` is generic. Projection, 3D batching, snapping, schedules, DXF/PDF/SVG/PNG, STL/GLB and validation of materials and references work for any part, whichever generator emitted it. The plan below keeps that pipeline and adds generators in front of it.

## 3. Proposed architecture

### 3.1 Principle

One model, one generator pipeline, one set of renderers. New structure types are **families**: pure TypeScript generators registered in one place and called from the existing `generate()`. Templates are **data** that pick a family and set its parameters. The shed generator plus 20 new families cover the 124 planned templates; adding a template is a data entry, and adding a structure type is one family module.

### 3.2 Families inside the existing engine

A family instance lives in the model as a new element kind, so it reuses element selection, layers, groups, visibility, locking, move/rotate, serialisation and the Objects tree:

```ts
interface AssemblyElement extends ElementBase {
  kind: 'assembly'
  family: FamilyId            // 'stair', 'rack', 'shell', …
  familyVersion: number       // for parameter migration
  position: V3
  rotation: V3
  params: FamilyParams        // mm, degrees, counts, choices, booleans, Profile objects
  host?: { wall: WallSide; offset: number; elevation: number } // follows the shed walls when set
}
```

Each family implements one contract:

```ts
interface FamilyDef<P> {
  id: FamilyId
  version: number
  label: string
  structureType: StructureType
  schema: ParamField[]                         // drives New Design, the template editor and the editor panel
  defaults(): P
  migrate?(params: FamilyParams, from: number): P
  problem(p: P): string | null                 // hard geometric errors: nothing is generated
  generate(p: P, out: PartSink): FamilyResult  // parts in local mm coordinates
  checks?(p: P, r: FamilyResult): Issue[]      // soft geometry checks (warnings)
  notes: string[]                              // standing limitations, shown on templates and sheets
}
interface FamilyResult {
  metrics: Record<string, number>   // measured from the generated geometry: riser, going, overall height…
  grids?: { x: GridLine[]; y: GridLine[] }
  dims?: DimHint[]                  // pairs of model points; values are measured when drawn
  views?: { sectionY?: number; floorCut?: number; scale?: number }
}
```

Rules every family must follow, each checked by a generic test over the registry:
- Units are mm and degrees. No family stores screenshots or meshes.
- Part ids are `${element.id}:${localId}` with stable local ids (`tread:7`, `upright:B2:F`), so overrides and associative dimensions survive regeneration.
- Output is `Part[]` only. 2D and 3D therefore come from the same geometry by construction.
- Same input gives the same output.

The shed stays where it is (`model.structure`), with its own rich panel. The five existing component kinds stay readable and editable for old models, but they are frozen. New insertions use families, and an explicit "Convert to parametric stair/platform" action replaces a legacy element only when the user asks for it.

### 3.3 Shared building blocks

Families are short because they compose a block library (`model/families/blocks.ts`): member runs and spacing, column with base plate and bolts, deck plates, planar truss (Pratt, Howe, Warren, N, Fink, scissor, bowstring), stair flight and landing, railing run with infill, ladder with cage, rack frame, shell segment (cylinder or cone, round or square), heads and supports (legs, skirt, saddles), infill panels (bars, mesh, sheet, louvres, glass), castor.

### 3.4 Geometry additions

- **`loft` part shape**: a ruled solid between two parallel polygons with the same vertex count, with an optional wall thickness. It covers cones, frustums, pyramids, square hoppers, transitions and tapered stacks. It is implemented once in every consumer: corners, centre and snap handles (`shapes.ts`), projection (`views.ts`), 3D geometry, matrix and instancing key (`three-geometry.ts`), schedule volume and weight (`schedule.ts`), DXF through prims, STL and GLB through three.
- **Part categories**: add `plate`, `shell`, `infill` and `accessory`, wired through labels, layers, 3D explode and assembly order, schedule and DXF layers. Racks, towers and tanks otherwise reuse column, beam, truss and bracing.
- **Section slicing** for hollow round members (CHS) and shell lofts that cross the section plane, so a tank section shows two walls, not a solid block.

### 3.5 Template definition v2

```ts
interface DrawingTemplate {
  // kept: id, name, category, description, status, version, authorId, createdAt, updatedAt,
  //       publishedAt, presets, elements, sourceProjectId
  params: StructureParams | null          // was required; null for family-only templates
  origin: 'system' | 'company'
  basedOn?: { id: string; version: number }
  family: FamilyId | 'shed' | 'free'      // primary generator (filters, structure type)
  parameters: TemplateParameter[]         // what New Design exposes, with ranges
  configurations: TemplateConfiguration[] // patch: { structure?: …, params?: … }
  scale: 'component' | 'small' | 'medium' | 'large' | 'infrastructure'
  structureType: StructureType
  features: Feature[]                     // roof, stairs, handrails, infill, levels, castors, nozzles…
  components: string[]                    // supported component presets
  materialSlots: { slot: string; label: string; options: string[]; default: string }[]
  rules: TemplateRule[]                   // declarative checks on parameters or metrics
  docs: { summary: string; uses: string[]; notes: string[]; limitations: string[] }
  support: 'functional' | 'partial' | 'catalogue'
  sheets?: { size: SheetSize; views: ViewKey[] }
  featured?: boolean
  tags: string[]
  changelog: { version: number; date: string; notes: string }[]
}
interface TemplateParameter {
  key: string
  label: string
  group: string
  target: { to: 'structure'; path: string } | { to: 'element'; element: string; path: string }
  alsoSets?: TemplateParameter['target'][] // e.g. crane runway length follows building length
  range: [number, number]                  // prepared-for range: warning outside
  limit?: [number, number]                 // geometric limit: blocks creation
}
```

Legacy `ranges` and `roofOptions` stay readable. A read-time `normalizeTemplate()` derives `parameters`, `docs` and the other new fields for stored v1 templates.

### 3.6 Parameters, configurations and validation

New Design shows the template's `parameters` (usually 6 to 12), grouped and unit-aware. The editor shows the full family schema. Validation has four layers, each labelled for what it is:
1. **Geometry limits** (`problem`, `limit`): impossible input blocks generation or creation.
2. **Family checks**: geometric sanity, for example landing shorter than the stair width.
3. **Template rules**: prepared-for ranges and metric checks, for example a riser outside the range the template was prepared for.
4. **Company rules**: the existing configurable rules, plus optional access-dimension checks (riser, going, handrail height, rung spacing), each labelled "Company check (configurable). Not a code compliance check."

### 3.7 System catalogue and company templates

- **System templates** ship in code (`src/studio/catalogue/`), are read-only, and are versioned in code with a changelog. New releases reach every browser without a store migration.
- **Company templates** (created, duplicated, or saved from a project) stay in the persisted store, as today.
- The library is one merged list (`useTemplateLibrary()`). Every lookup that now reads `useStudio(s => s.templates)` (editor validation, overview, projects, project detail, New Design) moves to it.
- **Customising a system template** means "Duplicate". This creates a company copy with `basedOn`.
- **Versions**: publishing a company template stores a snapshot in IndexedDB (`tpl:<id>@v<n>`). The history view lists versions and can compare two (reusing `diffModels`) or restore one as a draft. Projects keep showing "created from v2", plus "v4 available, compare". They never update automatically.
- **Store migration (persist version 1 → 2)** maps the old categories on templates and projects. The 10 seeded templates move to the system catalogue under the same ids. A stored copy is removed only when it is byte-identical to the original seed (checked with `stableStringify`). An edited copy stays and takes precedence. No project loses its template link.
- **Favourites** are stored per user. **Recently used** is computed from the user's projects (`templateId`, `createdAt`), so nothing extra is stored. **Featured** is a catalogue flag plus administrator overrides in settings.

### 3.8 Library UI and routes

- `/admin/studio/templates`: a gallery with a category rail (with counts), search (name, description, tags, family), and filters for scale, structure type, features, support level and source. Featured, recently used and favourites rows appear when no filter is active. Results are paginated, with generated vector thumbnails cached by template id, version and generator version.
- `/admin/studio/templates/:id`: a detail page with 2D views (iso, plan, front, side, section), an interactive 3D preview, a configuration switcher and specs measured from generation (size, parts, approximate weight). It also lists parameters with ranges, components, materials, features, documentation, **limitations**, versions and usage. Actions: Create design, Favourite, Duplicate, Edit (company templates only), Version history, Feature (administrators), Archive.
- `/admin/studio/templates/:id/edit`: the template editor, generalised. It edits a template model (shed and/or assemblies), the exposed parameters and ranges, configurations, docs, limitations, features, scale and materials. Old links to `/templates/:id` still resolve and land on the detail page.
- Catalogue-only entries show their documentation and say "Catalogue only: no generator yet". They have no fake preview and no Create button.
- The 3D preview reuses the editor's scene. `Scene` is refactored to take `gen`, `display` and `selection` as props, and the editor wraps it with its store state, so there is no second renderer.

### 3.9 New Design and editor

- New Design step 1 reuses the gallery in picker mode. Step 2 renders the template parameters, validates them live (hard limits block, out-of-range values warn) and previews the result. Creation copies the template model, applies the parameters through their targets, sets view defaults from the generated bounds, and stores an independent project. The template object is never mutated (covered by a test).
- In the editor, the left "Structure" tab becomes "Parameters". It shows the shed panel, the primary assembly's schema-driven panel, or both. A design without a shed no longer offers "Add a parametric shed" as its only action.
- Selecting an assembly shows its parameters in Properties. Move and rotate work as for other placed elements. Scale is replaced by "change the parameters". "Explode to free geometry" converts members, plates and prisms into editable elements. Per-member overrides inside an assembly are deferred; see §8.
- The component library gains family presets ("Pallet rack 3 bays × 4 levels", "Dog-leg stair 3.6 m") that insert assemblies, plus fabrication sections (stringers, handrail and baluster sections, rack uprights and beams).

### 3.10 Drawings for non-building templates

- Automatic dimensions fall back to overall extents for any design. Family `dims` hints add specific values (rise, going, diameter, tier levels), measured from geometry at draw time.
- Family grids are drawn when the assembly is axis-aligned. Work planes and the section marker use the model bounds when there is no shed.
- Templates suggest a sheet set and size (A3 with plan, elevations, iso and schedule for a trolley; the full set for a factory). The existing scale selection already supports 1:5 to 1:1000.
- Family notes and template limitations are added to the general notes on generated sheets.

### 3.11 Engineering-safety controls

- Every template carries `docs.limitations` and inherits the family notes: indicative member sizes, connections and foundations not designed, no load or code checks.
- The detail page, New Design and generated sheets show one standing notice: "Design starting point. Sizes, connections and foundations are indicative and have not been designed or checked against any code. Structural design and review by a qualified engineer is required before fabrication or construction."
- A test scans all template and family text for claims such as "safe", "compliant", "certified", "rated", "capacity" and "designed to". Approved disclaimer sentences come from shared constants and are exempt.
- Validation messages say "geometry check", "template range" or "company check", never "pass" or "safe".
- Approved revisions get a **geometry hash** (hash of the generated parts). Release regenerates the parts and compares. If they differ, a clean release is blocked until the revision is re-reviewed or an administrator overrides with a logged reason. This closes limitation 10.

### 3.12 Performance and bundle size

- The catalogue and the families go in chunks loaded only by Studio pages. The Studio core chunk loaded by the admin shell may grow by at most 5 kB gzip, measured in the build output.
- Budgets, checked by tests: generating and projecting any template at its defaults takes under 100 ms (today's templates take under 100 ms; a 3,646-part shed takes 57 ms to generate). The first gallery page of 24 cards renders within 2 s in dev.

### 3.13 Backward compatibility

- `DesignModel` schema 1 → 2 is additive (the new element kind). v1 files parse unchanged. Builds older than this one report "saved by a newer version" for v2 files.
- Revision integrity is unaffected, because the hash covers the stored snapshot exactly as saved.
- **Golden tests, written before any change**: hashes of `generate()` output for the 10 current templates, both seed projects and a v1 model with every element kind, plus `autoDims` and `projectView` hashes for key views. They must stay identical through every phase, including the multi-span shed extension.
- Unknown family ids (for example from a removed family) keep the element and report an error. They never drop data.

## 4. Families

| Family | Covers | Main parameters | Geometry needs | Phase |
| --- | --- | --- | --- | --- |
| `shed` (existing) | Sheds, warehouses, factories, hangars, blank frame | length, width, eave, bays, roof, frame, purlins, girts, cladding, openings | extensions: multi-span, crane runway | 1, 3 |
| `stair` | straight, L, U (dog-leg), switchback fire escape, ship ladder, ramp | width, rise, going, max riser, flight type, landings, stringer, tread, handrails, infill | existing | 2 |
| `spiral-stair` | spiral stairs | column Ø, outer radius, rise, tread angle, handrail | existing (sector prisms) | 2 |
| `ladder` | fixed ladders, cages, rest platforms | height, width, rung spacing, cage, platforms | existing | 2 |
| `railing` | guardrails, balcony railing, glass balustrade | run lengths (straight, L, U), height, posts, rails, infill, toe plate, mounting | existing | 2 |
| `platform` | mezzanines, work, access and loading platforms, catwalks, crossovers, multi-level | size, deck level(s), column grid, beams, deck type, edge handrails, stair or ladder access | existing | 2 |
| `table-frame` | work tables, benches, stands, trolleys, skids | size, legs, frame and top profiles, top plate, shelves, bracing, castors, lugs | existing | 3 |
| `enclosure` | cabinets, panel enclosures, kiosks, cabins, container modules, stacks | size, construction (sheet or framed), doors, louvres, plinth, roof, stacking | existing | 3 |
| `bracket` | wall brackets, cleats, pipe stands, column with base plate | arm, height, plates, gusset, post, base | existing | 3 |
| `panel` | swing and sliding gates, fences, grilles, machine guards, louvre screens, sign frames, glazing grids, partitions | width, height, frame, divisions, infill type and spacing, leaves, track, posts | existing | 3 |
| `rack` | pallet racking, shelving, drum racks | bays, levels, depth, upright frames, beams, decking | existing | 3 |
| `cantilever-rack` | single and double-sided cantilever, A-frame, pipe and bar racks | columns, arms, levels, arm length, base, bracing, frame angle | existing | 3 |
| `truss` | parallel-chord and pitched trusses, lattice girders | type, span, depth or pitch, panels, chords, webs, supports | existing | 3 |
| `frame` | beam-column grids, multi-storey braced frames, portal frames, pipe racks, T-posts, trestles | bays X/Y, storeys or tiers, heights, profiles, bracing pattern, floors, cantilever arms | existing | 3 |
| `shell` | vertical and horizontal tanks, silos, hoppers, cyclones, stacks, masts, ducts | segments (cylinder/cone, round/square), heads, supports, nozzles, ladder, platforms | **loft**, section slicing | 4 |
| `canopy` | cantilever, T, Y and four-post canopies, walkway covers, bus shelters, pergolas, gazebos | support type, spans, bays, cantilever, roof type (sheet, glass, slats, pyramid) | **loft** (pyramid roof) | 4 |
| `lattice-tower` | telecom and transmission-style towers, tank staging, observation towers | base and top width, height, panels, bracing pattern, platforms, top item | existing | 4 |
| `truss-bridge` | foot-over bridges, pipe bridges, conveyor galleries, sign gantries | span, width, depth, truss type, deck, roof and sides, supports (stair towers or columns) | existing | 4 |
| `solar-mount` | ground-mounted module tables | rows, tables, modules per table, orientation, tilt, clearance, posts, rails | existing | 4 |
| `space-frame` | double-layer grids, canopies on columns | spans, module, depth, members, supports | existing | 4 |
| `dome` | geodesic and ribbed domes | radius, frequency or ribs and rings, truncation, struts, hubs | existing | 4 |

## 5. Template catalogue (projected)

Projected support levels. The final level of every template is decided by tests after implementation, and §6 says when each group can change.
**F** = functional (fully generated, validated, drawn and tested). **P** = partial (generated, with a stated feature missing). **C** = catalogue only (listed with documentation, no generator).
Ids starting with `tpl-` are the existing templates and keep their ids.

### 1. Small Fabrication Works (`small-fabrication`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | Welding / fabrication table | table-frame | F | slots and holes in the top not modelled |
| 2 | Heavy-duty workbench with undershelf | table-frame | F | |
| 3 | Material trolley with castors | table-frame | F | castors are schematic, not a selected product |
| 4 | Machine stand | table-frame | F | |
| 5 | Equipment skid base with lifting lugs | table-frame | F | |
| 6 | Storage shelving unit | rack | F | |
| 7 | Tool / storage cabinet | enclosure | F | hinges and locks not modelled |
| 8 | Electrical panel enclosure | enclosure | F | gland plates and mounting plate as plain plates |
| 9 | Wall bracket with gusset | bracket | F | |
| 10 | Pipe support stand | bracket | F | |
| 11 | Window grille | panel | F | |
| 12 | Machine guard fence panel | panel | F | mesh shown as a panel, wires not modelled |

### 2. Stairs, Railings & Access Systems (`access-systems`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | Straight stair with handrails | stair | F | |
| 2 | Dog-leg stair with half landing | stair | F | |
| 3 | L-shaped stair with quarter landing | stair | F | |
| 4 | Spiral staircase | spiral-stair | F | helical handrail as straight segments |
| 5 | External fire-escape stair (switchback) | stair | F | not checked against fire or egress rules |
| 6 | Ship ladder | stair | F | |
| 7 | Cat ladder with safety cage | ladder | F | |
| 8 | Industrial guardrail with toe plate | railing | F | |
| 9 | Balcony railing with vertical bars | railing | F | |
| 10 | Glass balustrade | railing | F | glass fixings not modelled |
| 11 | Access ramp with handrails | stair (ramp) | F | |
| 12 | Step-over crossover platform | platform | F | |
| 13 | Elevated catwalk | platform | F | |

### 3. Industrial Storage & Platforms (`storage-platforms`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | Selective pallet racking | rack | F | upright perforations and beam connectors not modelled |
| 2 | Long-span shelving | rack | F | |
| 3 | Cantilever rack, single-sided | cantilever-rack | F | |
| 4 | Cantilever rack, double-sided | cantilever-rack | F | |
| 5 | A-frame sheet rack | cantilever-rack | F | |
| 6 | Drum storage rack | rack | P | drum cradles simplified to beams |
| 7 | Mezzanine floor with stair | platform | F | |
| 8 | Two-tier storage platform | platform | F | |
| 9 | Maintenance work platform | platform | F | |
| 10 | Equipment access platform with ladder | platform | F | |
| 11 | Loading platform with ramp | platform | F | |
| 12 | Pipe and bar storage rack | cantilever-rack | F | |

### 4. Sheds & Warehouses (`sheds-warehouses`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | `tpl-industrial-shed` Industrial shed, portal frame | shed | F | existing |
| 2 | `tpl-warehouse` Warehouse 60 × 30 m | shed | F | existing |
| 3 | `tpl-commercial-shed` Commercial shed, mono-slope | shed | F | existing |
| 4 | `tpl-parking-shed` Parking shed | shed | F | existing |
| 5 | `tpl-agricultural-shed` Agricultural shed, curved roof | shed | F | existing |
| 6 | `tpl-storage` Storage structure | shed | F | existing |
| 7 | Cold storage shed, insulated panels | shed | F | |
| 8 | Open-sided shed | shed | F | |
| 9 | Flat-roof shed | shed | F | |
| 10 | Godown with skylights and louvres | shed | F | |
| 11 | Lean-to extension | shed | P | per-wall cladding and the connection to the existing building not modelled |
| 12 | Shed with front canopy | shed + canopy | F | canopy hosted on the front wall |

### 5. Structural Steel Systems (`structural-steel`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | `tpl-steel-structure` Steel truss structure | shed | F | existing |
| 2 | Pratt truss girder | truss | F | |
| 3 | Warren truss girder | truss | F | |
| 4 | Howe roof truss | truss | F | |
| 5 | Fink roof truss | truss | F | |
| 6 | Lattice girder (N-type) | truss | F | |
| 7 | Single-bay portal frames | frame | F | haunches not modelled |
| 8 | Multi-storey braced frame | frame | F | |
| 9 | Beam-column grid (unbraced) | frame | F | |
| 10 | Two-tier pipe rack | frame | F | |
| 11 | Column with base plate and anchor bolts | bracket | F | |
| 12 | Double-layer space frame grid | space-frame | F | nodes schematic |

### 6. Factory & Industrial Buildings (`factory-buildings`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | `tpl-factory` Factory building with skylights | shed | F | existing |
| 2 | `tpl-workshop` Workshop with mezzanine | shed | F | existing, uses the legacy platform and stair elements |
| 3 | Factory with office mezzanine | shed + platform | F | |
| 4 | Multi-span factory (2–4 spans) | shed | F | catalogue only until the Phase 3 multi-span extension |
| 5 | Factory with EOT crane runway | shed | P | crane not modelled; runway girders and brackets indicative; catalogue only until Phase 3 |
| 6 | Wide-span production hall (PEB style) | shed | P | tapered members shown as uniform sections |
| 7 | Boiler / utility house with louvres | shed | F | |
| 8 | Compressor / pump house | shed | F | |
| 9 | Food processing hall, insulated panels | shed | F | |
| 10 | Multi-storey industrial block | frame | P | cladding and facade not generated |
| 11 | North-light (sawtooth) roof factory | — | C | roof type not supported |
| 12 | Factory with monitor roof | — | C | roof type not supported |

### 7. Industrial Equipment & Utilities (`equipment-utilities`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | Vertical storage tank, cone roof | shell | F | shell geometry only; no pressure or hydrostatic design |
| 2 | Horizontal tank on saddles | shell | F | dished ends approximated by segments |
| 3 | Silo with hopper on legs | shell | F | |
| 4 | Square hopper on frame | shell + table-frame | F | |
| 5 | Cyclone separator | shell | F | inlet as a rectangular stub |
| 6 | Chimney stack with ladder and platform | shell | F | |
| 7 | Rectangular duct run with supports | shell | P | straight runs only, no bends |
| 8 | Pump skid with drip tray | table-frame | F | |
| 9 | T-post pipe support | frame | F | |
| 10 | Water tank on steel staging | lattice-tower + shell | F | |
| 11 | Conveyor support trestle | frame | P | conveyor not modelled |
| 12 | Process tank with access platform | shell + platform | F | |

### 8. Commercial & Architectural Fabrication (`commercial-architectural`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | Cantilever entrance canopy with tie rods | canopy | F | |
| 2 | Car parking canopy, T-type | canopy | F | |
| 3 | Car parking canopy, cantilever | canopy | F | |
| 4 | Covered walkway | canopy | F | |
| 5 | Bus shelter | canopy | F | seat and panels simplified |
| 6 | Pergola with slats | canopy | F | |
| 7 | Gazebo with pyramid roof | canopy | F | |
| 8 | Signage pylon / totem | enclosure | F | sign faces as plain panels |
| 9 | Shopfront glazing grid | panel | F | glazing system profiles not modelled |
| 10 | Facade louvre screen | panel | F | |
| 11 | Double swing gate | panel | F | hinges not modelled |
| 12 | Sliding gate with track | panel | F | rollers and guides schematic |
| 13 | Security cabin / kiosk | enclosure | F | |

### 9. Large Infrastructure Structures (`infrastructure`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | Foot-over bridge with stair towers | truss-bridge | F | |
| 2 | Pipe bridge | truss-bridge | F | |
| 3 | Conveyor gallery | truss-bridge | P | conveyor not modelled; sheeting simplified |
| 4 | Overhead sign gantry | truss-bridge | F | |
| 5 | Telecom lattice tower | lattice-tower | F | antennas not modelled |
| 6 | Transmission-style tower with cross-arms | lattice-tower | P | cross-arms simplified; no conductors or insulators |
| 7 | High-mast lighting pole | shell | F | |
| 8 | Aircraft hangar, large-span truss | shed | F | door system shown as an opening |
| 9 | Railway platform shelter | canopy | F | |
| 10 | Toll plaza canopy | space-frame | P | roof cladding and drainage simplified |
| 11 | Ground-mounted solar structure | solar-mount | F | |
| 12 | Grandstand cantilever roof | canopy | P | seating tiers not modelled |
| 13 | Cable-stayed footbridge | — | C | cables and pylons not supported |

### 10. Advanced Custom Projects (`advanced-custom`)
| # | Template | Family | Support | Notes |
| --- | --- | --- | --- | --- |
| 1 | `tpl-custom` Custom structure, blank frame | shed | F | existing |
| 2 | Free geometry (blank canvas) | free | F | empty model with the drawing tools |
| 3 | Geodesic dome | dome | F | cladding panels as flat triangles |
| 4 | Ribbed radial dome | dome | F | |
| 5 | Space frame canopy on columns | space-frame | F | |
| 6 | Container-based site office | enclosure | F | nominal container dimensions |
| 7 | Stacked modular units (2 levels) | enclosure | F | |
| 8 | Twisted frame tower | frame | P | floor plates only, no facade |
| 9 | Arched footbridge | truss-bridge | P | arch as straight segments |
| 10 | Umbrella / tree-column canopy | canopy | F | roof facets are flat panels |
| 11 | Hyperbolic paraboloid roof frame | — | C | |
| 12 | Tensile membrane canopy | — | C | membranes not supported |
| 13 | Freeform gridshell | — | C | freeform surfaces not supported |

**Projected totals: 124 templates; 105 F, 13 P, 6 C.** Every category has at least 10 entries, and at least 10 functional or partial ones.

## 6. Phases

Every phase ends with: the golden tests unchanged, `npm test`, `npm run build`, `scripts/studio-flows.mjs`, `npm run qa:flows` and `npm run qa` green, and a contact sheet of every template preview (iso, plan, front) reviewed by eye.

**Phase 0: safety net and fixes (small)**
- Golden fixtures (§3.13) and a v1 persisted-store fixture for migration tests.
- Fix "Save as → Template" (limitation 8).
- Split the Studio code so the catalogue and families cannot land in the admin-shell chunk, and record chunk sizes.
- Finish the unverified 3D material-fade check from the last task, then delete the temporary scripts (`scripts/.probe*.mjs`, `.timing.mjs`, `.fix-run.cjs`, `docs/.studio-tail.md`).

**Phase 1: template system v2 and the library, on the existing shed generator**
- Template v2 types, the 10 new categories, the catalogue module, `useTemplateLibrary()`, the persist migration and `normalizeTemplate()`.
- All 124 entries listed. The 21 shed-based and blank templates work (19 F, 2 P). The rest show as catalogue only until their family lands, so the labels are true at every step.
- Gallery, detail page with the reused 3D scene, favourites, recently used, featured, filters, version history, duplicate-to-customise, and the generalised template editor for shed templates.
- New Design driven by template parameters, with live validation.

**Phase 2: family framework and access systems**
- Assembly element, family registry, model schema 2, schema-driven panels, validation layers, metrics, dimension hints, grids, explode, family presets in the library, parameter diff in revisions.
- The `loft` shape end-to-end and the new part categories.
- Families: stair, spiral-stair, ladder, railing, platform. 19 more templates become usable.

**Phase 3: small fabrication, storage and structural steel**
- Families: table-frame, enclosure, bracket, panel, rack, cantilever-rack, truss, frame.
- Shed extensions: multi-span and crane runway. Wall-hosted assemblies (canopy, platform). The golden tests prove single-span output is unchanged.
- About 44 more templates become usable.

**Phase 4: equipment, commercial, infrastructure and advanced**
- Families: shell (with section slicing), canopy, lattice-tower, truss-bridge, solar-mount, space-frame, dome.
- Geometry hash for approved revisions (§3.11).
- The remaining 34 F and P templates become usable.

**Phase 5: hardening and report**
- Parameter sweeps at range limits for every F and P template, performance and bundle budgets, keyboard and screen-reader pass on the gallery and forms, documentation.
- A support report generated from the catalogue data: counts per category and the reason for every P and C.

## 7. Tests

- **Catalogue integrity**: unique ids; at least 10 per category; required fields (summary, at least one limitation, version, changelog); C entries have no generator and cannot be created; every legacy id is present.
- **Template generation** (every F and P template, through the same factory as New Design): no generation or validation errors at defaults or at each parameter's range limits; parts present; unique ids; deterministic output; finite bounds; declared scale matches generated size; preview projection non-empty; under 100 ms.
- **Family contract** (generic over the registry): defaults generate; local ids stay stable when a count grows; moving the element moves every part exactly; metrics agree with geometry; `problem()` rejects zero, negative and non-finite values.
- **Geometry**: loft projection, 3D bounds, frustum volume against the analytic formula, DXF output and handles; CHS and shell section slicing.
- **Parameters**: targets and `alsoSets` write the right paths; hard limits block; ranges warn; configurations patch correctly; the template object is unchanged after project creation.
- **Serialisation**: export → import → identical generation for every template; v1 fixtures parse; unknown family ids keep the element.
- **Backward compatibility**: golden hashes; store migration (categories mapped, edited seed templates kept, identical ones replaced, project template links resolve).
- **Safety wording**: the claims scan in §3.11.
- **E2E**: browse, filter, search and favourite (persists after reload); recently used appears after creating a project; create from a stair template, change the rise, see dimensions update, save and reload; duplicate a system template, edit, publish v2, compare versions; save a family-based design as a template and create a project from it; catalogue-only card has no Create button; all existing checks stay green.

## 8. Decisions needed

| # | Decision | Proposed default |
| --- | --- | --- |
| 1 | Mapping of the 10 old categories (stored on templates and projects) | industrial-shed, warehouse, commercial-shed, parking-shed, agricultural-shed, storage → Sheds & Warehouses; factory, workshop → Factory & Industrial Buildings; steel-structure → Structural Steel Systems; custom → Advanced Custom Projects |
| 2 | Built-in templates are read-only; customising means Duplicate | Yes |
| 3 | Catalogue-only entries in the gallery | Shown, labelled, documentation only, no Create button and no preview |
| 4 | Build order | As in §6: sheds and the library first, then access systems, then fabrication, storage and structural, then equipment and infrastructure |
| 5 | Editing an assembly in the editor (first version) | Parameters, move, rotate, hide, delete, explode. No per-member overrides inside an assembly yet |
| 6 | Approved revision whose regenerated geometry differs | Block clean release until re-review or a logged administrator override |

## 9. Not planned

CAD-kernel solids and booleans; holes, slots, welds and bolt details; connection or member design; load, capacity or code checks; automatic member sizing; tapered sections; membranes, cables and freeform surfaces; mechanical equipment (cranes, conveyors, pumps); STEP and IFC.

## 10. Status

All phases are implemented with the defaults in section 8. Counts below come from the code and the test runs, not from the plan.

### What was built
| Area | Implementation | Files |
| --- | --- | --- |
| Model | Schema 2: `assembly` elements (family, version, position, rotation, params, optional wall host), the `loft` part shape and a free `loft` element (for exploded or detached shells), new part categories, multi-span sheds (`spans`) and crane runways (`crane`). Version 1 files parse unchanged. | `model/types.ts`, `serialize.ts` |
| Families | 20 families behind one registry, all emitting `Part[]` into the existing pipeline: stair, spiral stair, ladder, railing, platform, table frame, enclosure, bracket, panel, rack, cantilever rack, truss, frame, shell, canopy, lattice tower, truss bridge, solar mount, space frame, dome. Each has a schema, defaults, hard-problem checks, soft checks, metrics, dimension hints and standing limitations. | `model/families/` |
| Catalogue | 124 built-in templates as data (10 to 13 per category), read-only and versioned with the code. Company templates in the store override a built-in one with the same id. | `catalogue/` |
| Library | Gallery with collections (all, featured, favourites, recently used, company) and the 10 categories, search, filters (scale, structure type, feature, support, status), sorting, paging. Detail page with vector views (isometric, plan, front, side, section) and configurations, measured size, part count and mass, parameter table, checks, documentation and limitations, version history with compare and restore, and usage. | `pages/templates.tsx`, `template-detail.tsx`, `components/library-ui.tsx`, `library.ts` |
| Template editor | Company templates only (built-ins show a duplicate prompt). Shed defaults, ranges and configurations; every assembly's parameters with "Ask in New Design" to expose them; labels and prepared-for ranges; documentation, limitations and support; components; release notes on publish. | `pages/template-editor.tsx`, `components/family-fields.tsx` |
| New Design | Library picker (featured, favourites, recently used, all, category, search) with only creatable templates; the selected template's parameters with hard limits, prepared-for warnings and generation problems; configurations; live preview and measured size; the starting-point notice and the template's limitations. | `pages/new-design.tsx`, `project-factory.ts` |
| Editor | Template parameters and an assembly list in the Structure tab; schema-driven assembly properties, wall placement and family notes; Explode into grouped free elements (undoable); Detach now works for shell parts; parametric assemblies insertable from the Library tab; spans and crane runway fields for sheds; validation against the library template's ranges and checks. | `editor/left-panel.tsx`, `properties.tsx`, `state.ts`, `model/explode.ts` |
| Save as template | Keeps a design exactly: no default shed is substituted, every element is kept, overrides, annotations, custom layers, groups, views and scale travel with it, and the source template's parameters and checks carry over while their elements exist. | `template-from-design.ts`, `editor/dialogs.tsx` |
| Revisions | A geometry fingerprint is stored on every new revision. Before a release set is generated the revision is regenerated and compared; a difference blocks unwatermarked files until a new revision is reviewed, or an administrator overrides with a logged reason. Revisions from before this change show "geometry check not available". | `model/geometry-hash.ts`, `revision-actions.ts`, `sheets/generate.ts`, `pages/project-detail.tsx` |
| Drawings | Sheets add a general note naming the template and version the design started from, with its limitations and those of every family it contains. | `templates.ts`, `sheets/compose.ts`, `sheets/layout.ts` |
| Store | Version 2 with a migration: categories mapped, seeded templates that were never edited are removed (the catalogue provides them under the same ids), edited ones kept as company templates; favourites per member; featured overrides; a stored copy of every published company version. | `store/studio-store.ts` |

### Differences from the plan
- The detail page shows the same vector projections as the cards (isometric and four 2D views) rather than an embedded 3D scene; the 3D view stays in the editor, so the library pages do not load three.js.
- Assemblies have no per-member overrides yet (decision 5). Selecting a member of an assembly selects the assembly; Explode is the way to edit members one by one.
- Version snapshots are kept for company templates published in this browser. Built-in templates change only with Studio releases.
- Recently used is computed from the member's own drawing projects, so it needs no extra storage and cannot disagree with the project list.
- Keyboard and screen-reader support follows the existing components (labelled inputs, radio group for the picker, pressed state on filters and favourites, live result counts, labelled previews). No separate assistive-technology audit was run.

### Support
105 functional, 13 partial and 6 catalogue-only templates. The table per category and the reason for every partial and catalogue-only entry are in [template-support.md](template-support.md), generated from the catalogue and checked by a test, so it cannot drift.

### Verification
| Check | Result |
| --- | --- |
| `npx tsc -b` | clean |
| `npm test` (Vitest) | 304 tests in 9 files: golden shed output unchanged, 20 family contracts, every usable template at defaults and at both ends of every parameter range, configurations, file round trip, previews, migration v1 → v2, seed summaries, library state (duplicate, publish versions, favourites, featured, recently used), Save as template round trips, explode for every family, shell detach, geometry fingerprints and the release block, the support report and the performance budget |
| `node scripts/studio-flows.mjs` | 24 browser checks, including the template library (categories, search, favourites after reload, filters, catalogue-only entries), a stair design from parameters through the editor, explode, save and reload, Save as template, and duplicate → edit → publish v1 and v2 → compare |
| `npm run qa:flows` | 10 of 10 pass |
| `npm run qa` | 661 page loads at 320 to 1920 px (light and dark admin), 0 with overflow, console errors or broken images; the sweep now includes the library, a detail page of each support level, the template editor and New Design with a family template |
| Preview review | A contact sheet of all 124 gallery cards was reviewed by eye: every functional and partial template renders a recognisable model; catalogue-only cards say so; the blank canvas says it starts empty |
| Bundle | The admin-wide `hooks` chunk went from 110.9 kB (36.8 kB gzip) to 58.1 kB (19.3 kB gzip): it no longer pulls in the serializer and generator. The catalogue (86 kB, 25.6 kB gzip) loads only on Studio pages that use it. |
