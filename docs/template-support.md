# Template library: support report

Generated from the built-in catalogue (`src/studio/catalogue`) by `src/studio/__tests__/support-report.test.ts`. Do not edit by hand; run `UPDATE_REPORT=1 npx vitest run support-report` after changing the catalogue.

- **Functional**: the template generates its complete parametric model (2D views, 3D, schedules, drawings) and every parameter is tested at its defaults and at both ends of its prepared-for range.
- **Partial**: the template generates and is tested the same way, but leaves out the parts named in its note.
- **Catalogue only**: listed with documentation. No design can be created from it; the note says what the generator is missing.

Every template is a design starting point. Default member sizes, connections and foundations are indicative; none of them has been designed or checked against a code.

## Totals

| Category | Templates | Functional | Partial | Catalogue only |
| --- | ---: | ---: | ---: | ---: |
| Small fabrication works | 12 | 12 | 0 | 0 |
| Stairs, railings & access systems | 13 | 13 | 0 | 0 |
| Industrial storage & platforms | 12 | 11 | 1 | 0 |
| Sheds & warehouses | 12 | 11 | 1 | 0 |
| Structural steel systems | 12 | 12 | 0 | 0 |
| Factory & industrial buildings | 12 | 7 | 3 | 2 |
| Industrial equipment & utilities | 12 | 10 | 2 | 0 |
| Commercial & architectural fabrication | 13 | 13 | 0 | 0 |
| Large infrastructure structures | 13 | 8 | 4 | 1 |
| Advanced custom projects | 13 | 8 | 2 | 3 |
| **All** | **124** | **105** | **13** | **6** |

## Partial and catalogue-only templates

| Template | Category | Support | What is missing |
| --- | --- | --- | --- |
| Drum storage rack (`sys-drum-rack`) | Industrial storage & platforms | Partial | Drum cradles are simplified to extra rails; chocks and drum stops are not modelled. |
| Lean-to extension (`sys-lean-to`) | Sheds & warehouses | Partial | The connection to the existing building and per-wall cladding are not modelled; all walls follow one cladding setting. |
| Factory with EOT crane runway (`sys-crane-factory`) | Factory & industrial buildings | Partial | The crane, its end carriages and crane loads are not modelled; runway girders and brackets are indicative. |
| Wide-span production hall (PEB style) (`sys-peb-hall`) | Factory & industrial buildings | Partial | Pre-engineered buildings use tapered members; here members are drawn as uniform sections. |
| Multi-storey industrial block (`sys-multistorey-industrial`) | Factory & industrial buildings | Partial | Floors and frame only; cladding, facade and stairs are not generated. |
| North-light (sawtooth) roof factory (`sys-sawtooth-factory`) | Factory & industrial buildings | Catalogue only | Sawtooth roofs need a roof type the shed generator does not have yet (vertical glazed faces between spans). |
| Factory with monitor roof (`sys-monitor-roof-factory`) | Factory & industrial buildings | Catalogue only | The raised ridge monitor is not a supported roof type yet. |
| Rectangular duct run with supports (`sys-duct-run`) | Industrial equipment & utilities | Partial | Straight runs only; bends, transitions and dampers are not modelled. |
| Conveyor support trestle (`sys-conveyor-trestle`) | Industrial equipment & utilities | Partial | The conveyor itself, stringers and walkways are not modelled. |
| Conveyor gallery (`sys-conveyor-gallery`) | Large infrastructure structures | Partial | The conveyor is not modelled and the side sheeting is a plain panel. |
| Transmission-style tower with cross-arms (`sys-transmission-tower`) | Large infrastructure structures | Partial | Cross-arms are simplified triangles; conductors, insulators and earthwire peaks are not modelled. |
| Toll plaza canopy (`sys-toll-canopy`) | Large infrastructure structures | Partial | Roof cladding and drainage are simplified to flat panels; lane islands are not modelled. |
| Grandstand cantilever roof (`sys-grandstand-roof`) | Large infrastructure structures | Partial | Seating tiers, terraces and stairs are not modelled; only the roof structure is generated. |
| Cable-stayed footbridge (`sys-cable-stayed-bridge`) | Large infrastructure structures | Catalogue only | Cables, catenaries and pylons are not supported by the geometry engine yet. |
| Twisted frame tower (`sys-twisted-tower`) | Advanced custom projects | Partial | Floor plates and frame only; no facade, cores or stairs are generated. |
| Arched footbridge (`sys-arched-footbridge`) | Advanced custom projects | Partial | The arch is drawn as straight segments between panel points. |
| Hyperbolic paraboloid roof frame (`sys-hypar-roof`) | Advanced custom projects | Catalogue only | Doubly curved roof surfaces are not supported yet. |
| Tensile membrane canopy (`sys-tensile-canopy`) | Advanced custom projects | Catalogue only | Membranes and cable form-finding are not supported by the geometry engine. |
| Freeform gridshell (`sys-freeform-gridshell`) | Advanced custom projects | Catalogue only | Freeform surfaces are not supported yet. |

## Small fabrication works

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Welding / fabrication table (`sys-welding-table`) | Functional | table-frame family | Table, stand or skid | 6 |
| Heavy-duty workbench with undershelf (`sys-workbench`) | Functional | table-frame family | Table, stand or skid | 5 |
| Material trolley with castors (`sys-material-trolley`) | Functional | table-frame family | Table, stand or skid | 6 |
| Machine stand (`sys-machine-stand`) | Functional | table-frame family | Table, stand or skid | 5 |
| Equipment skid base with lifting lugs (`sys-equipment-skid`) | Functional | table-frame family | Table, stand or skid | 5 |
| Storage shelving unit (`sys-shelving-unit`) | Functional | rack family | Rack | 6 |
| Tool / storage cabinet (`sys-tool-cabinet`) | Functional | enclosure family | Enclosure or cabin | 5 |
| Electrical panel enclosure (`sys-panel-enclosure`) | Functional | enclosure family | Enclosure or cabin | 5 |
| Wall bracket with gusset (`sys-wall-bracket`) | Functional | bracket family | Bracket or base | 5 |
| Pipe support stand (`sys-pipe-stand`) | Functional | bracket family | Bracket or base | 4 |
| Window grille (`sys-window-grille`) | Functional | panel family | Gate, panel or grille | 6 |
| Machine guard fence panels (`sys-machine-guard`) | Functional | panel family | Gate, panel or grille | 5 |

## Stairs, railings & access systems

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Straight stair with handrails (`sys-stair-straight`) | Functional | stair family | Stair or ramp | 6 |
| Dog-leg stair with half landing (`sys-stair-dogleg`) | Functional | stair family | Stair or ramp | 6 |
| L-shaped stair with quarter landing (`sys-stair-l`) | Functional | stair family | Stair or ramp | 5 |
| Spiral staircase (`sys-stair-spiral`) | Functional | spiral-stair family | Stair or ramp | 6 |
| External fire-escape stair (switchback) (`sys-fire-escape`) | Functional | stair family | Stair or ramp | 6 |
| Ship ladder (`sys-ship-ladder`) | Functional | stair family | Stair or ramp | 4 |
| Cat ladder with safety cage (`sys-cat-ladder-cage`) | Functional | ladder family | Ladder | 6 |
| Industrial guardrail with toe plate (`sys-guardrail`) | Functional | railing family | Railing | 6 |
| Balcony railing with vertical bars (`sys-balcony-railing`) | Functional | railing family | Railing | 5 |
| Glass balustrade (`sys-glass-balustrade`) | Functional | railing family | Railing | 5 |
| Access ramp with handrails (`sys-access-ramp`) | Functional | stair family | Stair or ramp | 4 |
| Step-over crossover platform (`sys-crossover`) | Functional | platform family | Platform | 4 |
| Elevated catwalk (`sys-catwalk`) | Functional | platform family | Platform | 5 |

## Industrial storage & platforms

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Selective pallet racking (`sys-pallet-rack`) | Functional | rack family | Rack | 9 |
| Long-span shelving (`sys-longspan-shelving`) | Functional | rack family | Rack | 6 |
| Cantilever rack, single-sided (`sys-cantilever-single`) | Functional | cantilever-rack family | Rack | 5 |
| Cantilever rack, double-sided (`sys-cantilever-double`) | Functional | cantilever-rack family | Rack | 5 |
| A-frame sheet rack (`sys-a-frame-rack`) | Functional | cantilever-rack family | Rack | 5 |
| Drum storage rack (`sys-drum-rack`) | Partial | rack family | Rack | 6 |
| Mezzanine floor with stair (`sys-mezzanine`) | Functional | platform family | Platform | 9 |
| Two-tier storage platform (`sys-two-tier-platform`) | Functional | platform family | Platform | 5 |
| Maintenance work platform (`sys-work-platform`) | Functional | platform family | Platform | 5 |
| Equipment access platform with ladder (`sys-equipment-platform`) | Functional | platform family | Platform | 4 |
| Loading platform with ramp (`sys-loading-platform`) | Functional | platform family | Platform | 3 |
| Pipe and bar storage rack (`sys-pipe-bar-rack`) | Functional | cantilever-rack family | Rack | 5 |

## Sheds & warehouses

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Industrial shed — portal frame (`tpl-industrial-shed`) | Functional | shed generator | Building frame | 7 |
| Warehouse — 60 × 30 m (`tpl-warehouse`) | Functional | shed generator | Building frame | 7 |
| Commercial shed — mono-slope (`tpl-commercial-shed`) | Functional | shed generator | Building frame | 7 |
| Parking shed (`tpl-parking-shed`) | Functional | shed generator | Building frame | 7 |
| Agricultural shed — curved roof (`tpl-agricultural-shed`) | Functional | shed generator | Building frame | 7 |
| Storage structure (`tpl-storage`) | Functional | shed generator | Building frame | 7 |
| Cold storage shed, insulated panels (`sys-cold-storage`) | Functional | shed generator | Building frame | 7 |
| Open-sided shed (`sys-open-shed`) | Functional | shed generator | Building frame | 7 |
| Flat-roof shed (`sys-flat-roof-shed`) | Functional | shed generator | Building frame | 7 |
| Godown with skylights and louvres (`sys-godown`) | Functional | shed generator | Building frame | 7 |
| Lean-to extension (`sys-lean-to`) | Partial | shed generator | Building frame | 7 |
| Shed with front canopy (`sys-shed-with-canopy`) | Functional | shed generator | Building frame | 10 |

## Structural steel systems

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Steel truss structure (`tpl-steel-structure`) | Functional | shed generator | Building frame | 7 |
| Pratt truss girder (`sys-pratt-truss`) | Functional | truss family | Truss | 4 |
| Warren truss girder (`sys-warren-truss`) | Functional | truss family | Truss | 3 |
| Howe roof trusses on columns (`sys-howe-roof-truss`) | Functional | truss family | Truss | 6 |
| Fink roof trusses (`sys-fink-truss`) | Functional | truss family | Truss | 4 |
| Lattice girder (N-type) (`sys-lattice-girder`) | Functional | truss family | Truss | 3 |
| Single-bay portal frames (`sys-portal-frames`) | Functional | frame family | Beam-column frame | 5 |
| Multi-storey braced frame (`sys-braced-frame`) | Functional | frame family | Beam-column frame | 8 |
| Beam-column grid (unbraced) (`sys-moment-frame`) | Functional | frame family | Beam-column frame | 6 |
| Two-tier pipe rack (`sys-pipe-rack`) | Functional | frame family | Beam-column frame | 7 |
| Column with base plate and anchor bolts (`sys-column-base`) | Functional | bracket family | Bracket or base | 8 |
| Double-layer space frame grid (`sys-space-frame-grid`) | Functional | space-frame family | Space frame | 6 |

## Factory & industrial buildings

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Factory building with skylights (`tpl-factory`) | Functional | shed generator | Building frame | 7 |
| Workshop with mezzanine (`tpl-workshop`) | Functional | shed generator | Building frame | 7 |
| Factory with office mezzanine (`sys-factory-office-mezzanine`) | Functional | shed generator | Building frame | 10 |
| Multi-span factory (2–4 spans) (`sys-multispan-factory`) | Functional | shed generator | Building frame | 7 |
| Factory with EOT crane runway (`sys-crane-factory`) | Partial | shed generator | Building frame | 7 |
| Wide-span production hall (PEB style) (`sys-peb-hall`) | Partial | shed generator | Building frame | 7 |
| Boiler / utility house with louvres (`sys-boiler-house`) | Functional | shed generator | Building frame | 7 |
| Compressor / pump house (`sys-pump-house`) | Functional | shed generator | Building frame | 7 |
| Food processing hall, insulated panels (`sys-food-hall`) | Functional | shed generator | Building frame | 7 |
| Multi-storey industrial block (`sys-multistorey-industrial`) | Partial | frame family | Beam-column frame | 7 |
| North-light (sawtooth) roof factory (`sys-sawtooth-factory`) | Catalogue only | none yet | Building frame | 0 |
| Factory with monitor roof (`sys-monitor-roof-factory`) | Catalogue only | none yet | Building frame | 0 |

## Industrial equipment & utilities

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Vertical storage tank, cone roof (`sys-vertical-tank`) | Functional | shell family | Tank, shell or stack | 8 |
| Horizontal tank on saddles (`sys-horizontal-tank`) | Functional | shell family | Tank, shell or stack | 5 |
| Silo with hopper on legs (`sys-silo`) | Functional | shell family | Tank, shell or stack | 6 |
| Square hopper on frame (`sys-square-hopper`) | Functional | shell family | Tank, shell or stack | 5 |
| Cyclone separator (`sys-cyclone`) | Functional | shell family | Tank, shell or stack | 5 |
| Chimney stack with ladder and platform (`sys-chimney-stack`) | Functional | shell family | Tank, shell or stack | 5 |
| Rectangular duct run with supports (`sys-duct-run`) | Partial | shell family | Tank, shell or stack | 6 |
| Pump skid with drip tray (`sys-pump-skid`) | Functional | table-frame family | Table, stand or skid | 4 |
| T-post pipe supports (`sys-t-post-support`) | Functional | frame family | Beam-column frame | 4 |
| Water tank on steel staging (`sys-water-tank-staging`) | Functional | lattice-tower family | Lattice tower | 6 |
| Conveyor support trestle (`sys-conveyor-trestle`) | Partial | frame family | Beam-column frame | 4 |
| Process tank with access platform (`sys-process-tank-platform`) | Functional | shell family | Tank, shell or stack | 6 |

## Commercial & architectural fabrication

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Cantilever entrance canopy with tie rods (`sys-entrance-canopy`) | Functional | canopy family | Canopy | 6 |
| Car parking canopy, T-type (`sys-carpark-t`) | Functional | canopy family | Canopy | 6 |
| Car parking canopy, cantilever (`sys-carpark-cantilever`) | Functional | canopy family | Canopy | 6 |
| Covered walkway (`sys-covered-walkway`) | Functional | canopy family | Canopy | 5 |
| Bus shelter (`sys-bus-shelter`) | Functional | canopy family | Canopy | 6 |
| Pergola with slats (`sys-pergola`) | Functional | canopy family | Canopy | 5 |
| Gazebo with pyramid roof (`sys-gazebo`) | Functional | canopy family | Canopy | 4 |
| Signage pylon / totem (`sys-signage-pylon`) | Functional | enclosure family | Enclosure or cabin | 4 |
| Shopfront glazing grid (`sys-shopfront-grid`) | Functional | panel family | Gate, panel or grille | 4 |
| Facade louvre screen (`sys-louvre-screen`) | Functional | panel family | Gate, panel or grille | 4 |
| Double swing gate (`sys-swing-gate`) | Functional | panel family | Gate, panel or grille | 5 |
| Sliding gate with track (`sys-sliding-gate`) | Functional | panel family | Gate, panel or grille | 5 |
| Security cabin / kiosk (`sys-security-cabin`) | Functional | enclosure family | Enclosure or cabin | 5 |

## Large infrastructure structures

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Foot-over bridge with stair towers (`sys-fob`) | Functional | truss-bridge family | Bridge or gantry | 8 |
| Pipe bridge (`sys-pipe-bridge`) | Functional | truss-bridge family | Bridge or gantry | 5 |
| Conveyor gallery (`sys-conveyor-gallery`) | Partial | truss-bridge family | Bridge or gantry | 4 |
| Overhead sign gantry (`sys-sign-gantry`) | Functional | truss-bridge family | Bridge or gantry | 4 |
| Telecom lattice tower (`sys-telecom-tower`) | Functional | lattice-tower family | Lattice tower | 6 |
| Transmission-style tower with cross-arms (`sys-transmission-tower`) | Partial | lattice-tower family | Lattice tower | 6 |
| High-mast lighting pole (`sys-high-mast`) | Functional | shell family | Tank, shell or stack | 4 |
| Aircraft hangar, large-span truss (`sys-hangar`) | Functional | shed generator | Building frame | 7 |
| Railway platform shelter (`sys-platform-shelter`) | Functional | canopy family | Canopy | 5 |
| Toll plaza canopy (`sys-toll-canopy`) | Partial | space-frame family | Space frame | 6 |
| Ground-mounted solar structure (`sys-solar-ground`) | Functional | solar-mount family | Solar mounting | 9 |
| Grandstand cantilever roof (`sys-grandstand-roof`) | Partial | canopy family | Canopy | 5 |
| Cable-stayed footbridge (`sys-cable-stayed-bridge`) | Catalogue only | none yet | Bridge or gantry | 0 |

## Advanced custom projects

| Template | Support | Generated by | Type | Parameters |
| --- | --- | --- | --- | ---: |
| Custom structure — blank frame (`tpl-custom`) | Functional | shed generator | Building frame | 7 |
| Free geometry (blank canvas) (`sys-free-geometry`) | Functional | none (blank) | Free geometry | 0 |
| Geodesic dome (`sys-geodesic-dome`) | Functional | dome family | Dome | 4 |
| Ribbed radial dome (`sys-ribbed-dome`) | Functional | dome family | Dome | 5 |
| Space frame canopy on columns (`sys-space-frame-canopy`) | Functional | space-frame family | Space frame | 6 |
| Container-based site office (`sys-container-office`) | Functional | enclosure family | Enclosure or cabin | 5 |
| Stacked modular units (2 levels) (`sys-modular-stack`) | Functional | enclosure family | Enclosure or cabin | 5 |
| Twisted frame tower (`sys-twisted-tower`) | Partial | frame family | Beam-column frame | 5 |
| Arched footbridge (`sys-arched-footbridge`) | Partial | truss-bridge family | Bridge or gantry | 5 |
| Umbrella / tree-column canopy (`sys-umbrella-canopy`) | Functional | canopy family | Canopy | 5 |
| Hyperbolic paraboloid roof frame (`sys-hypar-roof`) | Catalogue only | none yet | Free geometry | 0 |
| Tensile membrane canopy (`sys-tensile-canopy`) | Catalogue only | none yet | Canopy | 0 |
| Freeform gridshell (`sys-freeform-gridshell`) | Catalogue only | none yet | Free geometry | 0 |

## Families

Templates are data; geometry comes from the parametric shed generator and these families.

| Family | Templates | Standing limitations |
| --- | ---: | --- |
| Steel stair or ramp (`stair`) | 7 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Dimensions are not checked against any building, fire, access or safety code. Treads are shown as plates; nosings, fixings and anti-slip details are not modelled. |
| Spiral stair (`spiral-stair`) | 1 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Dimensions are not checked against any building, fire, access or safety code. The helical handrail is drawn as straight segments between treads. |
| Fixed ladder (`ladder`) | 1 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Dimensions are not checked against any building, fire, access or safety code. Fixings to the supporting structure are shown as brackets only. |
| Railing or balustrade (`railing`) | 3 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Dimensions are not checked against any building, fire, access or safety code. Glass panels and mesh are shown as plain panels; clamps and fixings are not modelled. |
| Platform or mezzanine (`platform`) | 8 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Dimensions are not checked against any building, fire, access or safety code. Deck loads are not assessed; the deck type only changes the material shown. |
| Table, stand, trolley or skid (`table-frame`) | 6 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Holes, slots, welds and fixings are not modelled. Castors and levelling feet are schematic, not selected products. |
| Enclosure, cabinet or cabin (`enclosure`) | 6 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Hinges, locks, seals, gland plates and internal fittings are not modelled. |
| Bracket, stand or column base (`bracket`) | 3 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Bolt holes, welds and grout details are not modelled. Anchor bolt sizes are indicative. |
| Gate, fence, grille or panel (`panel`) | 6 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Hinges, rollers, locks and glazing systems are shown schematically or not at all. |
| Pallet rack or shelving (`rack`) | 4 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Load capacities are not assessed. Levels and bay sizes are geometry only. Upright perforations, beam connectors and safety locks are not modelled. |
| Cantilever or A-frame rack (`cantilever-rack`) | 4 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Load capacities are not assessed. Levels and bay sizes are geometry only. Arm end stops and connections are schematic. |
| Truss (`truss`) | 5 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Gusset plates and joint eccentricities are not modelled; members meet at centreline nodes. |
| Beam-column frame (`frame`) | 8 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Connections, floor systems and foundations are not designed. Floors are shown as plain slabs or plates. |
| Tank, silo, hopper, stack or duct (`shell`) | 9 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Shell geometry only. Pressure, liquid or bulk-solid loads, wind, shell buckling and material flow are not assessed. Volumes are geometric, not working capacities. |
| Canopy, shelter or pergola (`canopy`) | 11 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Roof sheets, glass and slats are shown as plain panels; fixings, flashings and drainage outlets are not modelled. |
| Lattice tower (`lattice-tower`) | 3 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Wind, ice and equipment loads are not assessed. Antennas, conductors, insulators and earthing are not modelled. |
| Truss bridge or gantry (`truss-bridge`) | 5 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Bridge loads, deflection, vibration and bearings are not assessed. Conveyors, pipes and signs are not modelled beyond simple panels. |
| Solar mounting structure (`solar-mount`) | 1 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Modules are shown as panels of the size entered; their electrical data and the array output are not computed. Wind and pile design are not assessed. |
| Space frame (`space-frame`) | 3 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Nodes are shown as simple cylinders; node systems and bolt connections are not modelled. |
| Dome (`dome`) | 2 | Member sizes, plate thicknesses and connections are indicative geometry. They have not been designed or checked. Hubs are schematic. Odd geodesic frequencies give an uneven base; the dome is cut at the equator. |
| Parametric shed | 24 | Member sizes, connections, base plates and foundations are indicative; wind, seismic, crane and roof loads are not assessed. |
