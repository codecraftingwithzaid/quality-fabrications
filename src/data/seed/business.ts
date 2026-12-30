import { addDaysKey, dateKeyDaysFromToday, financialYear, isoDaysAgo } from '@/lib/dates'
import { computeTotals, isInterstate } from '@/lib/finance'
import { mulberry32 } from '@/lib/utils'
import type {
  Activity,
  Address,
  AppNotification,
  Client,
  DocumentFile,
  Enquiry,
  Invoice,
  LeadSource,
  LeadStatus,
  LineItem,
  ModuleKey,
  Payment,
  PaymentMode,
  Permission,
  PermissionMatrix,
  Project,
  ProjectHealth,
  Quotation,
  Role,
  TeamMember,
} from '../types'
import { MODULE_KEYS } from '../types'
import { companySeed } from './company'

/* ----------------------------------------------------------------- Team */

const teamSeed: TeamMember[] = [
  { id: 'u-rohit', name: 'Rohit Malviya', email: 'rohit@qualityfabrications.in', phone: '+91 90000 00001', role: 'owner', title: 'Managing Partner', status: 'active', joinedAt: '2019-04-01' },
  { id: 'u-neha', name: 'Neha Joshi', email: 'neha@qualityfabrications.in', phone: '+91 90000 00002', role: 'sales', title: 'Sales Manager', status: 'active', joinedAt: '2021-06-14' },
  { id: 'u-arjun', name: 'Arjun Patidar', email: 'arjun@qualityfabrications.in', phone: '+91 90000 00003', role: 'sales', title: 'Sales Engineer', status: 'active', joinedAt: '2023-01-09' },
  { id: 'u-priya', name: 'Priya Choudhary', email: 'accounts@qualityfabrications.in', phone: '+91 90000 00004', role: 'accounts', title: 'Accounts Executive', status: 'active', joinedAt: '2022-03-21' },
  { id: 'u-vikram', name: 'Vikram Solanki', email: 'vikram@qualityfabrications.in', phone: '+91 90000 00005', role: 'projects', title: 'Project Manager', status: 'active', joinedAt: '2020-08-03' },
  { id: 'u-sameer', name: 'Sameer Khan', email: 'sameer@qualityfabrications.in', phone: '+91 90000 00006', role: 'projects', title: 'Production Head', status: 'active', joinedAt: '2019-11-18' },
  { id: 'u-anjali', name: 'Anjali Verma', email: 'anjali@qualityfabrications.in', phone: '+91 90000 00007', role: 'content', title: 'Marketing & Content', status: 'active', joinedAt: '2024-02-12' },
  { id: 'u-karan', name: 'Karan Rathore', email: 'karan@qualityfabrications.in', phone: '+91 90000 00008', role: 'admin', title: 'Office Administrator', status: 'invited', joinedAt: dateKeyDaysFromToday(-3) },
]

const ALL: Permission[] = ['view', 'create', 'edit', 'delete']
const VCE: Permission[] = ['view', 'create', 'edit']
const V: Permission[] = ['view']

function matrix(defaults: Permission[], overrides: Partial<Record<ModuleKey, Permission[]>>) {
  return Object.fromEntries(MODULE_KEYS.map((m) => [m, overrides[m] ?? defaults])) as Record<ModuleKey, Permission[]>
}

export function defaultPermissions(): PermissionMatrix {
  return {
    owner: matrix(ALL, {}),
    admin: matrix(ALL, { team: VCE, settings: ['view', 'edit'] }),
    sales: matrix([], { dashboard: V, analytics: V, enquiries: ALL, clients: VCE, quotations: VCE, projects: V, documents: ['view', 'create'], invoices: V, portfolio: V, services: V, google: V }),
    accounts: matrix([], { dashboard: V, analytics: V, clients: ['view', 'edit'], quotations: V, invoices: ALL, payments: ALL, documents: ['view', 'create'], projects: V }),
    projects: matrix([], { dashboard: V, enquiries: V, clients: V, quotations: V, projects: ALL, documents: ALL, portfolio: VCE }),
    content: matrix([], { dashboard: V, analytics: V, portfolio: ALL, services: VCE, testimonials: ALL, website: ['view', 'edit'], google: ['view', 'edit'], documents: V }),
  } satisfies Record<Role, Record<ModuleKey, Permission[]>>
}

/* -------------------------------------------------------------- Clients */

const addr = (line1: string, city: string, state: string, stateCode: string, pincode: string, line2?: string): Address => ({ line1, line2, city, state, stateCode, pincode })
const MP = ['Madhya Pradesh', '23'] as const

const clientRows: [string, string, string, string, string, string, Address, number][] = [
  ['Narmada Agro Foods Pvt. Ltd.', 'Sanjay Agrawal', 'Director – Operations', '23AAFCN4127M1Z8', 'Food processing', 'narmadaagro.example', addr('Plot 41, Industrial Area No. 1', 'Indore', ...MP, '452010', 'AB Road'), 44],
  ['Malwa Logistics Parks LLP', 'Vivek Sharma', 'Projects Head', '23AAQFM7731K1Z2', 'Warehousing', 'malwalogistics.example', addr('Sector 3, Pithampur Industrial Area', 'Pithampur', ...MP, '454775', 'Dhar district'), 100],
  ['Vindhya Infra Projects Ltd.', 'Abhishek Tiwari', 'Procurement Manager', '23AACCV5528H1ZQ', 'Infrastructure', 'vindhyainfra.example', addr('E-7, Arera Colony', 'Bhopal', ...MP, '462016'), 140],
  ['Shree Ganesh Auto Components', 'Anand Jain', 'Director', '23ABJFS2209D1Z4', 'Automotive', 'shreeganeshauto.example', addr('Plot 118, Sector 1', 'Pithampur', ...MP, '454775'), 74],
  ['Avantika Pharma Ltd.', 'Dr. Meera Kulkarni', 'Plant Manager', '23AADCA8841P1Z9', 'Pharmaceuticals', 'avantikapharma.example', addr('Industrial Area, AB Road', 'Dewas', ...MP, '455001'), 92],
  ['Kshipra Solar Energy Pvt. Ltd.', 'Harshit Mehta', 'EPC Manager', '23AAICK6605B1Z1', 'Renewable energy', 'kshiprasolar.example', addr('Maxi Road, Industrial Estate', 'Ujjain', ...MP, '456010'), 66],
  ['Rajhans Cement Works', 'Mahendra Singh Rathore', 'Head – Mechanical', '08AABCR3318N1ZK', 'Cement', 'rajhanscement.example', addr('RIICO Industrial Area', 'Chittorgarh', 'Rajasthan', '08', '312001'), 34],
  ['Deccan Process Engineers', 'Siddharth Kale', 'Purchase Lead', '27AAGFD9042C1Z7', 'EPC contractor', 'deccanprocess.example', addr('Bhosari MIDC, Block J', 'Pune', 'Maharashtra', '27', '411026'), 14],
  ['Satpura Textiles Ltd.', 'Rakesh Patel', 'Maintenance Manager', '23AAACS7419E1ZB', 'Textiles', 'satpuratextiles.example', addr('Mill Area, Pologround', 'Indore', ...MP, '452015'), 48],
  ['Omkar Builders & Developers', 'Pankaj Gupta', 'Partner', '23AAKFO1286G1Z3', 'Real estate', 'omkarbuilders.example', addr('302, Shekhar Central, Palasia', 'Indore', ...MP, '452001'), 70],
  ['Gujarat Polychem Industries', 'Nirav Desai', 'Project Engineer', '24AAEFG5573L1Z6', 'Chemicals', 'gujaratpolychem.example', addr('GIDC Makarpura', 'Vadodara', 'Gujarat', '24', '390010'), 58],
  ['Mahakal Beverages Pvt. Ltd.', 'Ritesh Bansal', 'Plant Head', '23AAHCM2290F1Z0', 'Beverages', 'mahakalbeverages.example', addr('Industrial Area, Dewas Road', 'Ujjain', ...MP, '456001'), 60],
  ['Ahilya Infrastructure Pvt. Ltd.', 'Kavita Raghuwanshi', 'Project Director', '23AAJCA4410Q1ZT', 'Infrastructure', 'ahilyainfra.example', addr('Scheme 54, Vijay Nagar', 'Indore', ...MP, '452010'), 25],
  ['Sanwer Packaging Industries', 'Imran Qureshi', 'Proprietor', '23ABRPQ6619R1Z5', 'Packaging', 'sanwerpack.example', addr('Sector D, Sanwer Road', 'Indore', ...MP, '452015'), 3],
  ['Bharat Agri Implements', 'Deepak Chouhan', 'Production Manager', '23AAIFB3374J1ZD', 'Agri machinery', 'bharatagri.example', addr('Industrial Area No. 2', 'Dewas', ...MP, '455001'), 7],
  ['Reva Water Solutions', 'Shweta Dubey', 'Projects Coordinator', '23AAQCR8851A1Z2', 'Water treatment', 'revawater.example', addr('Richhai Industrial Area', 'Jabalpur', ...MP, '482010'), 4],
]

function clientId(i: number) {
  return `c${String(i + 1).padStart(2, '0')}`
}

/* ----------------------------------------------------------- Line items */

type Row = [string, string, string, number, string, number, number?]
const TPL: Record<string, { rows: Row[]; transport: number }> = {
  peb: { transport: 185000, rows: [
    ['Main frame columns & rafters', 'Built-up I-sections, IS 2062 E350, to approved shop drawings', '7308', 142.5, 'MT', 92000, 2],
    ['Secondary members — purlins & girts', 'Cold-formed Z / C sections, 2.0–2.5 mm, pre-galvanised', '7308', 38.2, 'MT', 98000],
    ['Bracing, sag rods & connection hardware', 'Rod and angle bracing with HSFG bolts, grade 8.8', '7308', 1, 'Lot', 485000],
    ['Surface preparation & painting', 'Shot blasting Sa 2½, epoxy zinc phosphate primer 60 µm + PU finish 40 µm', '7308', 180.7, 'MT', 6500],
    ['Erection at site', 'Crane, tools and supervision; civil work by client', '9954', 180.7, 'MT', 9500],
  ] },
  ssTanks: { transport: 45000, rows: [
    ['SS 304 storage tank, 10 KL', 'Shell 4 mm, dished ends 5 mm, internal polish Ra ≤ 0.8 µm, external matt', '7309', 4, 'Nos', 485000, 3],
    ['SS 316L mixing vessel, 2 KL', 'Agitator mounting, manway and CIP spray-ball nozzle', '7309', 2, 'Nos', 640000, 3],
    ['SS access platform with ladder', 'SS 304 frame, anti-skid grating, 38 mm OD handrails', '7308', 1, 'Lot', 380000],
    ['Pickling, passivation & documentation', 'Weld map, material certificates and finish records', '7309', 1, 'Lot', 85000],
  ] },
  fixtures: { transport: 18000, rows: [
    ['Fixture base frame — BIW rear floor', 'Fabricated MS base, stress relieved, datum faces machined', '8466', 6, 'Nos', 148000],
    ['Fixture base frame — side member', 'Fabricated MS base, stress relieved, datum faces machined', '8466', 8, 'Nos', 126000],
    ['Dimensional inspection report', 'Flatness and datum position report per fixture', '8466', 14, 'Nos', 3500],
  ] },
  mms: { transport: 420000, rows: [
    ['Module mounting structure — fixed tilt', 'Columns, rafters and purlins, IS 2062 E350, punched to drawing', '7308', 210, 'MT', 76500, 1.5],
    ['Hot-dip galvanising', 'Average coating 80 µm', '7308', 210, 'MT', 14500],
    ['Fasteners & kitting', 'SS 304 fasteners, kitted per table', '7318', 1, 'Lot', 640000],
  ] },
  machineBase: { transport: 12000, rows: [
    ['Fabricated machine base for loom drive', 'IS 2062 E250, 25 mm top plate, stress relieved', '7308', 2, 'Nos', 218000],
    ['Anchor bolt template & foundation bolts', 'M24 × 600 with nuts and washers', '7318', 2, 'Set', 18500],
    ['Machining of top face', 'Face milling and drilling as per drawing', '9988', 2, 'Nos', 42000],
  ] },
  ssPlatform: { transport: 28000, rows: [
    ['SS 304 operating platform', 'SS sections with anti-skid grating, 32 m²', '7308', 1, 'Lot', 1240000],
    ['SS hoppers with slide gates', 'SS 304, 3 mm, 1.2 m³ capacity', '7309', 4, 'Nos', 186000],
    ['Chutes & transitions', 'SS 304, 3 mm with flanged joints', '7308', 6, 'Nos', 64000],
    ['Installation at site', 'Alignment and anchoring', '9954', 1, 'Job', 165000],
  ] },
  stair: { transport: 24000, rows: [
    ['External fire-escape staircase', 'ISMC 200 stringers, 6 mm chequered plate treads, 40 NB handrails', '7308', 3, 'Nos', 412000, 2],
    ['Hot-dip galvanising', 'Average coating 80 µm', '7308', 18.5, 'MT', 15000],
    ['Installation', 'Mobile crane, anchoring to existing structure', '9954', 3, 'Nos', 38000],
  ] },
  fob: { transport: 160000, rows: [
    ['Main girders — foot-over bridge', 'Plate girders, IS 2062 E350, to approved drawings', '7308', 62, 'MT', 118000],
    ['Stair towers & landings', 'Built-up sections with chequered plate', '7308', 33, 'MT', 104000],
    ['Trial assembly & inspection', 'Yard assembly with third-party inspection support', '7308', 1, 'Lot', 260000],
    ['Painting system', 'Epoxy primer 2 × 50 µm + PU finish 2 × 40 µm', '7308', 95, 'MT', 9800],
  ] },
  conveyor: { transport: 210000, rows: [
    ['Conveyor gallery structure', 'Trestles and gallery trusses, IS 2062 E250', '7308', 58, 'MT', 96000],
    ['Walkway & handrails', 'Grating walkway with toe plate', '7308', 9.5, 'MT', 110000],
    ['Erection & alignment', 'Crane and supervision included', '9954', 67.5, 'MT', 12500],
  ] },
  pipeRack: { transport: 240000, rows: [
    ['Pipe rack structure', 'Multi-tier rack frames, IS 2062 E250', '7308', 86, 'MT', 88000, 2],
    ['Platforms, ladders & handrails', 'Grating, cage ladders, two-rail handrails', '7308', 14, 'MT', 105000],
    ['Painting', 'Epoxy primer + PU finish with DFT records', '7308', 100, 'MT', 7200],
  ] },
  platforms: { transport: 96000, rows: [
    ['Operating platforms', 'Structural frames with grating', '7308', 24, 'MT', 102000],
    ['Staircase & ladders', 'Including handrails', '7308', 4.5, 'MT', 112000],
  ] },
  gantry: { transport: 72000, rows: [
    ['Signage gantry structures', 'Galvanised lattice gantries, 18 m span', '7308', 6, 'Nos', 548000],
    ['Anchor bolt assemblies', 'M30 with templates', '7318', 6, 'Set', 32000],
    ['Installation', 'Night-time installation with crane', '9954', 6, 'Nos', 58000],
  ] },
  cncParts: { transport: 8000, rows: [
    ['CNC cut chassis plates', 'IS 2062 E250, 10 mm, nested to DXF (18 profiles)', '7326', 420, 'Nos', 685],
    ['Press brake formed brackets', '6 mm, 3 bends, as per drawing', '7326', 840, 'Nos', 210],
    ['Gussets & stiffeners', '8 mm, deburred', '7326', 1260, 'Nos', 58],
  ] },
  mezzanine: { transport: 18000, rows: [
    ['Mezzanine floor structure', 'Columns, main and secondary beams, IS 2062 E250, 420 m²', '7308', 16.5, 'MT', 94000],
    ['Decking & staircase', '1.0 mm deck sheet with staircase and handrails', '7308', 1, 'Lot', 248000],
    ['Erection', 'Bolting and alignment', '9954', 16.5, 'MT', 10500],
  ] },
  ssTanksReva: { transport: 36000, rows: [
    ['SS 304 storage tank, 15 KL', 'Vertical, flat bottom, conical roof, external ladder', '7309', 3, 'Nos', 615000],
    ['Nozzles & fittings', 'Flanged nozzles as per datasheet', '7307', 1, 'Lot', 112000],
  ] },
  ssTanksMahakal: { transport: 42000, rows: [
    ['SS 304 storage tank, 8 KL', 'Insulated with SS cladding, CIP connections', '7309', 5, 'Nos', 548000, 2],
    ['SS pipe spools', 'SS 304 sch-10 with tri-clover ends', '7307', 1, 'Lot', 420000],
  ] },
  canopy: { transport: 22000, rows: [
    ['Dock canopy structure', 'Cantilever frames, 6 m projection, 84 m length', '7308', 21, 'MT', 96000],
    ['Roofing sheets & flashing', '0.5 mm PPGL with flashings and gutters', '7308', 520, 'Sq.m', 760],
    ['Erection', 'Crane and supervision included', '9954', 21, 'MT', 10500],
  ] },
  racks: { transport: 9000, rows: [
    ['Bin storage racks', 'Four levels, powder coated RAL 5015', '7308', 24, 'Nos', 28500],
    ['Material handling trolleys', 'PU castors, 500 kg capacity', '8716', 18, 'Nos', 11800],
  ] },
  cableTray: { transport: 30000, rows: [['Cable tray support structures', 'Galvanised, IS 2062 E250', '7308', 16, 'MT', 84000]] },
  repair: { transport: 0, rows: [['Repair of conveyor frame', 'Cutting out and replacing damaged members, painting', '9987', 1, 'Job', 118000]] },
  railings: { transport: 6000, rows: [['MS railings for terrace & balconies', '40 NB pipe railings with balusters, powder coated', '7308', 210, 'Rmt', 2350]] },
  ssPlatformAvantika: { transport: 8000, rows: [['SS 304 sampling platform', 'With ladder and handrails', '7308', 1, 'Lot', 465000]] },
  conveyorNarmada: { transport: 14000, rows: [
    ['Belt conveyor structure', 'Stringers, stands and walkway, 42 m length', '7308', 7.8, 'MT', 108000],
    ['SS 304 feed hopper', '3 mm with discharge chute', '7309', 1, 'Nos', 168000],
  ] },
  tankPlatform: { transport: 12000, rows: [['Tank-top platform', 'MS frame with grating and handrails', '7308', 6.4, 'MT', 104000]] },
}

function buildItems(docId: string, tpl: string): LineItem[] {
  return TPL[tpl]!.rows.map((r, i) => ({ id: `${docId}-li${i + 1}`, description: r[0], specification: r[1], hsn: r[2], qty: r[3], unit: r[4], rate: r[5], discountPct: r[6] ?? 0, taxPct: 18 }))
}

/* --------------------------------------------------------- Quotations */

interface QSpec {
  id: string
  c: number
  tpl: string
  subject: string
  ago: number
  status: Quotation['status']
  decided?: number
  enquiry: string
  invoice?: string
  by: string
  rev?: number
  validity?: number
}

const Q: QSpec[] = [
  { id: 'q01', c: 1, tpl: 'peb', subject: 'Supply, fabrication & erection of PEB warehouse — 42 m clear span', ago: 96, status: 'accepted', decided: 90, enquiry: 'e-k02', invoice: 'i01', by: 'u-neha', rev: 2 },
  { id: 'q19', c: 5, tpl: 'cableTray', subject: 'Cable tray support structures — 4 MW block', ago: 75, status: 'declined', decided: 68, enquiry: 'e-k06', by: 'u-arjun' },
  { id: 'q02', c: 4, tpl: 'ssTanks', subject: 'SS 304 / 316L process tanks with platform', ago: 88, status: 'accepted', decided: 80, enquiry: 'e-k05', invoice: 'i02', by: 'u-neha' },
  { id: 'q03', c: 3, tpl: 'fixtures', subject: 'BIW welding fixture base frames — 14 sets', ago: 70, status: 'accepted', decided: 64, enquiry: 'e-k04', invoice: 'i03', by: 'u-arjun' },
  { id: 'q04', c: 5, tpl: 'mms', subject: 'Module mounting structures — 12 MWp, Phase 1', ago: 62, status: 'accepted', decided: 55, enquiry: 'e-k06', invoice: 'i04', by: 'u-rohit', rev: 3 },
  { id: 'q21', c: 11, tpl: 'tankPlatform', subject: 'Tank-top platform for fermentation hall', ago: 58, status: 'sent', enquiry: 'e-k12', by: 'u-arjun' },
  { id: 'q12', c: 10, tpl: 'platforms', subject: 'Operating platforms & staircase — reactor bay', ago: 52, status: 'declined', decided: 40, enquiry: 'e-k11', by: 'u-neha' },
  { id: 'q05', c: 8, tpl: 'machineBase', subject: 'Fabricated machine bases for loom drives', ago: 45, status: 'accepted', decided: 41, enquiry: 'e-k09', invoice: 'i05', by: 'u-arjun' },
  { id: 'q06', c: 0, tpl: 'ssPlatform', subject: 'SS operating platform, hoppers & chutes', ago: 40, status: 'accepted', decided: 35, enquiry: 'e-k01', invoice: 'i06', by: 'u-neha' },
  { id: 'q07', c: 11, tpl: 'ssTanksMahakal', subject: 'SS 304 insulated storage tanks — 5 × 8 KL', ago: 33, status: 'accepted', decided: 27, enquiry: 'e-k12', invoice: 'i07', by: 'u-neha', rev: 2 },
  { id: 'q10', c: 6, tpl: 'conveyor', subject: 'Conveyor gallery & trestles — clinker line', ago: 30, status: 'sent', enquiry: 'e-k07', by: 'u-rohit' },
  { id: 'q08', c: 9, tpl: 'stair', subject: 'External fire-escape staircases — 3 nos', ago: 26, status: 'accepted', decided: 21, enquiry: 'e-k10', invoice: 'i08', by: 'u-arjun' },
  { id: 'q09', c: 12, tpl: 'fob', subject: 'Foot-over bridge girders & stair towers', ago: 21, status: 'accepted', decided: 14, enquiry: 'e-k13', by: 'u-rohit' },
  { id: 'q18', c: 3, tpl: 'racks', subject: 'Bin storage racks & handling trolleys', ago: 18, status: 'sent', enquiry: 'e-k04', by: 'u-arjun', rev: 2, validity: 25 },
  { id: 'q17', c: 1, tpl: 'canopy', subject: 'Dock canopy structure — 84 m frontage', ago: 15, status: 'accepted', decided: 8, enquiry: 'e-k02', invoice: 'i09', by: 'u-neha' },
  { id: 'q11', c: 7, tpl: 'pipeRack', subject: 'Utility pipe rack with platforms — 100 MT', ago: 12, status: 'sent', enquiry: 'e-k08', by: 'u-neha', validity: 18 },
  { id: 'q13', c: 2, tpl: 'gantry', subject: 'Galvanised signage gantries — 6 locations', ago: 9, status: 'sent', enquiry: 'e-k03', by: 'u-arjun' },
  { id: 'q14', c: 14, tpl: 'cncParts', subject: 'CNC cut & formed chassis parts — monthly batch', ago: 6, status: 'sent', enquiry: 'e-k15', by: 'u-arjun' },
  { id: 'q15', c: 15, tpl: 'ssTanksReva', subject: 'SS 304 storage tanks — 3 × 15 KL', ago: 3, status: 'draft', enquiry: 'e-k16', by: 'u-neha' },
  { id: 'q16', c: 13, tpl: 'mezzanine', subject: 'Mezzanine floor for finished goods store', ago: 2, status: 'draft', enquiry: 'e-k14', by: 'u-arjun' },
  { id: 'q20', c: 0, tpl: 'conveyorNarmada', subject: 'Belt conveyor structure with SS feed hopper', ago: 1, status: 'draft', enquiry: 'e-k01', by: 'u-neha' },
]

/* ------------------------------------------------------------ Invoices */

interface ISpec {
  id: string
  c: number
  q?: string
  tpl: string
  issued: number
  due: number
  draft?: boolean
  pay: [fraction: number, ago: number, mode: PaymentMode][]
  po: string
}

const I: ISpec[] = [
  { id: 'i12', c: 2, tpl: 'gantry', issued: 110, due: 80, pay: [[1, 78, 'RTGS']], po: 'VIPL/PO/2026/0412' },
  { id: 'i01', c: 1, q: 'q01', tpl: 'peb', issued: 85, due: 55, pay: [[0.3, 84, 'RTGS'], [0.6, 50, 'RTGS']], po: 'MLP/CIV/2026/118' },
  { id: 'i02', c: 4, q: 'q02', tpl: 'ssTanks', issued: 75, due: 45, pay: [[0.5, 74, 'NEFT'], [0.5, 40, 'NEFT']], po: 'APL/ENG/PO/7781' },
  { id: 'i13', c: 9, tpl: 'railings', issued: 65, due: 35, pay: [[1, 33, 'Cheque']], po: 'OBD/2026/56' },
  { id: 'i03', c: 3, q: 'q03', tpl: 'fixtures', issued: 60, due: 30, pay: [[1, 28, 'NEFT']], po: 'SGAC/PO/26-27/193' },
  { id: 'i04', c: 5, q: 'q04', tpl: 'mms', issued: 50, due: 20, pay: [[0.5, 45, 'RTGS']], po: 'KSE/EPC/PO/0091' },
  { id: 'i05', c: 8, q: 'q05', tpl: 'machineBase', issued: 38, due: 8, pay: [], po: 'STL/MNT/2026/302' },
  { id: 'i06', c: 0, q: 'q06', tpl: 'ssPlatform', issued: 30, due: 0, pay: [[0.4, 28, 'NEFT']], po: 'NAF/PUR/1187' },
  { id: 'i07', c: 11, q: 'q07', tpl: 'ssTanksMahakal', issued: 22, due: -8, pay: [], po: 'MBPL/PO/2026/77' },
  { id: 'i08', c: 9, q: 'q08', tpl: 'stair', issued: 18, due: -12, pay: [[1, 5, 'UPI']], po: 'OBD/2026/71' },
  { id: 'i10', c: 8, tpl: 'repair', issued: 12, due: -18, pay: [[1, 3, 'IMPS']], po: 'STL/MNT/2026/344' },
  { id: 'i09', c: 1, q: 'q17', tpl: 'canopy', issued: 6, due: -24, pay: [[0.3, 5, 'RTGS']], po: 'MLP/CIV/2026/141' },
  { id: 'i11', c: 4, tpl: 'ssPlatformAvantika', issued: 1, due: -29, draft: true, pay: [], po: 'APL/ENG/PO/7902' },
]

/* ------------------------------------------------------------- Enquiries */

const keyEnquiries: { id: string; c: number; service: string; ago: number; status: LeadStatus; source: LeadSource; text: string; value: number; budget?: string; lostReason?: string }[] = [
  { id: 'e-k02', c: 1, service: 'Structural Steel Fabrication', ago: 104, status: 'won', source: 'Referral', text: 'New warehouse at our Pithampur park, approx. 6,800 m² with 42 m clear span. Consultant drawings ready. Need fabrication and erection before February.', value: 22500000, budget: 'Above ₹1 crore' },
  { id: 'e-k05', c: 4, service: 'MS & SS Fabrication', ago: 95, status: 'won', source: 'Website form', text: 'Require SS 304 storage tanks and two SS 316L mixing vessels for a new formulation block. Internal polished finish and full documentation needed.', value: 3800000, budget: '₹25 lakh – ₹1 crore' },
  { id: 'e-k04', c: 3, service: 'Custom Metal Fabrication', ago: 78, status: 'won', source: 'Phone call', text: 'Fixture base frames for new BIW welding line. CAD data available. 14 sets, stress relieved and machined.', value: 2100000, budget: '₹5–25 lakh' },
  { id: 'e-k06', c: 5, service: 'Structural Steel Fabrication', ago: 70, status: 'won', source: 'Google Business', text: 'Module mounting structures for 12 MWp ground-mount plant near Shajapur. Galvanised, kitted per table. Phase-wise delivery.', value: 19000000, budget: 'Above ₹1 crore' },
  { id: 'e-k11', c: 10, service: 'Industrial Fabrication', ago: 60, status: 'lost', source: 'Email', text: 'Operating platforms and staircase for reactor bay expansion at Vadodara. Approx. 28 MT.', value: 3100000, lostReason: 'Price — client chose a fabricator local to Vadodara' },
  { id: 'e-k09', c: 8, service: 'Custom Metal Fabrication', ago: 52, status: 'won', source: 'Referral', text: 'Two heavy machine bases for loom drives, machined top face. Need anchor bolt templates too.', value: 650000, budget: '₹5–25 lakh' },
  { id: 'e-k01', c: 0, service: 'MS & SS Fabrication', ago: 48, status: 'won', source: 'Quote request', text: 'SS operating platform around our blending line with four hoppers and chutes. Site measurement needed.', value: 2800000, budget: '₹25 lakh – ₹1 crore' },
  { id: 'e-k12', c: 11, service: 'MS & SS Fabrication', ago: 64, status: 'won', source: 'WhatsApp', text: 'Insulated SS storage tanks, 8 KL each, for new bottling line. Also a tank-top platform.', value: 3400000, budget: '₹25 lakh – ₹1 crore' },
  { id: 'e-k07', c: 6, service: 'Industrial Fabrication', ago: 38, status: 'negotiation', source: 'Trade directory', text: 'Conveyor gallery and trestles for clinker transport line, approx. 68 MT including walkway. Erection by vendor.', value: 7400000, budget: '₹25 lakh – ₹1 crore' },
  { id: 'e-k10', c: 9, service: 'Custom Metal Fabrication', ago: 31, status: 'won', source: 'Website form', text: 'External fire-escape staircases for our commercial building, G+4. Galvanised.', value: 1600000, budget: '₹5–25 lakh' },
  { id: 'e-k13', c: 12, service: 'Structural Steel Fabrication', ago: 28, status: 'won', source: 'Referral', text: 'Pedestrian foot-over bridge girders and stair towers, 36 m span, third-party inspection required.', value: 11000000, budget: 'Above ₹1 crore' },
  { id: 'e-k08', c: 7, service: 'Industrial Fabrication', ago: 17, status: 'quoted', source: 'Email', text: 'Utility pipe rack, approx. 100 MT with platforms, for a client project in Pune. Need delivery in 8 weeks.', value: 10500000, budget: 'Above ₹1 crore' },
  { id: 'e-k03', c: 2, service: 'Structural Steel Fabrication', ago: 14, status: 'quoted', source: 'Phone call', text: 'Six galvanised signage gantries for a highway package near Bhopal, including installation.', value: 4200000, budget: '₹25 lakh – ₹1 crore' },
  { id: 'e-k15', c: 14, service: 'CNC Cutting & Bending', ago: 9, status: 'quoted', source: 'Quote request', text: 'Monthly requirement of CNC cut chassis plates, formed brackets and gussets for seed drills. DXF files attached.', value: 600000, budget: '₹5–25 lakh' },
  { id: 'e-k16', c: 15, service: 'MS & SS Fabrication', ago: 6, status: 'discussion', source: 'Google Business', text: 'Three SS 304 storage tanks of 15 KL for a water treatment plant in Jabalpur. Datasheet attached.', value: 2100000, budget: '₹5–25 lakh' },
  { id: 'e-k14', c: 13, service: 'Structural Steel Fabrication', ago: 5, status: 'discussion', source: 'Website form', text: 'Mezzanine floor of about 420 m² in our finished goods store, with a staircase.', value: 1900000, budget: '₹5–25 lakh' },
]

const people = ['Amit Verma', 'Pooja Sharma', 'Rahul Yadav', 'Sunil Gupta', 'Manish Jain', 'Kiran Patil', 'Alok Mishra', 'Nitin Saxena', 'Shruti Agrawal', 'Gaurav Singh', 'Farhan Ali', 'Yogesh Choudhary', 'Rajesh Kumar', 'Sneha Tiwari', 'Dinesh Patidar', 'Vikas Sethi', 'Neeraj Bhatt', 'Ashish Dubey', 'Tarun Malhotra', 'Rekha Sinha', 'Mohit Khandelwal', 'Sachin Rawat', 'Prakash Soni', 'Ankit Goyal', 'Hemant Joshi', 'Javed Sheikh', 'Lokesh Sharma', 'Sapna Mehta', 'Uday Pratap Singh', 'Bhavna Rao', 'Kunal Bhargava', 'Rohan Deshmukh', 'Aarti Nagar', 'Mukesh Prajapati']
const companies = ['Indus Agro Mills', 'Sagar Polymers', 'Ujjain Cold Storage', 'Arihant Infratech', 'Shivam Dairy Products', 'Kalpataru Warehousing', 'Nimar Cotton Ginning', 'Prestige Plastics', 'Malwa Auto Parts', 'Ganga Breweries', 'Harsh Engineering Works', 'Patel Agro Industries', 'Vision Solar Systems', 'Sudarshan Chemicals', 'Narmada Valley Developers', 'RK Food Products', 'Metro Construction Co.', 'Shubh Labh Steel Traders', 'Om Sai Packaging', 'Dhar Agro Processing', 'Ratlam Edible Oils', 'Jabalpur Infra Works', 'Kshitij Pharma', 'Sanghvi Rubber Products', 'Mhow Defence Supplies Co-op', 'Ankur Seeds', 'Apex Fabri Traders', 'Siddhi Vinayak Builders', 'Unity Cold Chain', 'Prime Poultry Equipments', 'Asha Biscuits', 'Vindhyachal Granites', 'Rewa Textiles', 'Bhopal Warehousing Co.']
const places = ['Indore', 'Pithampur', 'Dewas', 'Ujjain', 'Dhar', 'Bhopal', 'Ratlam', 'Khargone', 'Mhow', 'Sagar', 'Jabalpur', 'Ahmedabad', 'Nagpur']

const generic: { service: string; texts: string[]; value: [number, number] }[] = [
  { service: 'Structural Steel Fabrication', value: [1500000, 14000000], texts: ['Need fabrication and erection of a 24 m span industrial shed of about 18,000 sq ft. Drawings available.', 'Looking for an extension to our existing factory shed with a 5 T crane gantry.', 'Require roof trusses and purlins for a cold storage building. Please quote with erection.', 'Steel structure for a two-storey office block attached to our plant.'] },
  { service: 'Custom Metal Fabrication', value: [150000, 2500000], texts: ['Spiral staircase for office atrium, 3.4 m floor height, with SS handrail.', 'Fabrication of 12 machine frames as per attached drawing. MS, painted.', 'Material handling trolleys and racks for our assembly line, around 40 units.', 'Safety guarding and enclosures for press shop. Need site measurement.'] },
  { service: 'MS & SS Fabrication', value: [400000, 4500000], texts: ['Require SS 304 milk storage tanks, 5 KL capacity, 4 nos for dairy plant.', 'MS hoppers and chutes for grain handling unit, approx. 6 MT.', 'SS 316 tanks for chemical storage, non-pressure. Datasheet attached.', 'Ducting and cyclone for dust collection system, MS 4 mm.'] },
  { service: 'CNC Cutting & Bending', value: [80000, 900000], texts: ['Regular requirement of CNC cut parts in 6–12 mm MS, approx. 1,500 pcs per month.', 'Press brake bending of electrical panel enclosures, CRCA 2 mm.', 'Base plates and gussets for a structural project, 20 mm plate, 300 nos.', 'Laser or plasma cutting of decorative MS screens for a façade.'] },
  { service: 'Industrial Fabrication', value: [600000, 8000000], texts: ['Platform and walkway modification during our plant shutdown next month.', 'Pipe rack for utility lines, around 40 m long, with cable tray supports.', 'Conveyor structure replacement for our packing section.', 'Technological structure for new boiler house equipment.'] },
  { service: 'Welding & Assembly', value: [60000, 700000], texts: ['Welding and assembly of conveyor frames, material supplied by us.', 'Repair welding of crusher frame. Urgent.', 'TIG welding of SS pipelines in our dairy, around 120 joints.', 'Fit-up and welding of fabricated tanks on job-work basis.'] },
]

const sources: LeadSource[] = ['Website form', 'Quote request', 'WhatsApp', 'Phone call', 'Google Business', 'Referral', 'Email', 'Trade directory']
const budgets = ['Under ₹5 lakh', '₹5–25 lakh', '₹25 lakh – ₹1 crore', 'Above ₹1 crore']
const attachmentPool = [
  { name: 'GA-drawing-rev2.pdf', size: 1_842_000, type: 'application/pdf' },
  { name: 'site-layout.dwg', size: 3_120_000, type: 'image/vnd.dwg' },
  { name: 'tank-datasheet.pdf', size: 640_000, type: 'application/pdf' },
  { name: 'site-photos.zip', size: 8_400_000, type: 'application/zip' },
  { name: 'parts-nesting.dxf', size: 412_000, type: 'image/vnd.dxf' },
  { name: 'existing-structure.jpg', size: 2_250_000, type: 'image/jpeg' },
]

const genAges = [0, 0, 0, 1, 1, 2, 3, 4, 4, 5, 6, 8, 10, 11, 13, 15, 17, 19, 22, 24, 27, 29, 33, 37, 41, 46, 50, 55, 61, 67, 73, 80, 86, 112]

function statusForAge(age: number, r: number): LeadStatus {
  if (age <= 1) return r < 0.7 ? 'new' : 'contacted'
  if (age <= 6) return r < 0.25 ? 'new' : r < 0.65 ? 'contacted' : 'discussion'
  if (age <= 20) return r < 0.25 ? 'contacted' : r < 0.55 ? 'discussion' : r < 0.8 ? 'quoted' : r < 0.9 ? 'negotiation' : 'lost'
  if (age <= 45) return r < 0.2 ? 'discussion' : r < 0.45 ? 'quoted' : r < 0.6 ? 'negotiation' : r < 0.75 ? 'won' : 'lost'
  return r < 0.15 ? 'quoted' : r < 0.25 ? 'negotiation' : r < 0.5 ? 'won' : 'lost'
}

/* --------------------------------------------------------------- Projects */

const P: { id: string; c: number; q: string; name: string; stage: number; health: ProjectHealth; manager: string; start: number; duration: number; location: string; tonnage: number; description: string; completedAgo?: number }[] = [
  { id: 'p01', c: 1, q: 'q01', name: 'PEB Warehouse — Pithampur Park', stage: 7, health: 'on_track', manager: 'u-vikram', start: 88, duration: 70, location: 'Pithampur', tonnage: 181, completedAgo: 20, description: 'Clear-span warehouse with primary and secondary steel, painting and erection by our crews.' },
  { id: 'p02', c: 4, q: 'q02', name: 'SS Process Tanks — Formulation Block', stage: 7, health: 'on_track', manager: 'u-sameer', start: 78, duration: 48, location: 'Dewas', tonnage: 14, completedAgo: 30, description: 'SS 304 storage tanks, SS 316L mixing vessels and access platform with documentation.' },
  { id: 'p03', c: 3, q: 'q03', name: 'BIW Fixture Base Frames', stage: 7, health: 'on_track', manager: 'u-sameer', start: 63, duration: 30, location: 'Pithampur', tonnage: 11, completedAgo: 35, description: 'Fourteen fixture base frames, stress relieved and machined on datum faces.' },
  { id: 'p04', c: 5, q: 'q04', name: 'Solar MMS — 12 MWp Phase 1', stage: 5, health: 'at_risk', manager: 'u-vikram', start: 54, duration: 70, location: 'Shajapur', tonnage: 210, description: 'Galvanised module mounting structures kitted per table. Galvanising slot delayed by partner.' },
  { id: 'p05', c: 8, q: 'q05', name: 'Loom Drive Machine Bases', stage: 6, health: 'on_track', manager: 'u-sameer', start: 40, duration: 42, location: 'Indore', tonnage: 4.5, description: 'Two fabricated machine bases with machined top faces and anchor bolt templates.' },
  { id: 'p06', c: 0, q: 'q06', name: 'SS Platform, Hoppers & Chutes', stage: 3, health: 'on_track', manager: 'u-vikram', start: 33, duration: 56, location: 'Indore', tonnage: 9, description: 'SS 304 operating platform around the blending line with hoppers and chutes.' },
  { id: 'p07', c: 11, q: 'q07', name: 'Insulated SS Storage Tanks', stage: 2, health: 'delayed', manager: 'u-sameer', start: 26, duration: 60, location: 'Ujjain', tonnage: 12, description: 'Five 8 KL insulated tanks. SS 304 sheet delivery from the mill is running two weeks late.' },
  { id: 'p08', c: 9, q: 'q08', name: 'Fire-escape Staircases', stage: 4, health: 'on_track', manager: 'u-vikram', start: 20, duration: 36, location: 'Indore', tonnage: 18.5, description: 'Three external staircases fabricated in modules, galvanised and installed over weekends.' },
  { id: 'p09', c: 12, q: 'q09', name: 'Foot-over Bridge Girders', stage: 1, health: 'on_track', manager: 'u-vikram', start: 12, duration: 75, location: 'Indore', tonnage: 95, description: 'Plate girders and stair towers with trial assembly and third-party inspection.' },
  { id: 'p10', c: 1, q: 'q17', name: 'Dock Canopy Extension', stage: 0, health: 'on_hold', manager: 'u-sameer', start: 6, duration: 40, location: 'Pithampur', tonnage: 21, description: 'Cantilever canopy frames and roofing. On hold until the client confirms the final dock layout.' },
]

/* ------------------------------------------------------------- Generator */

export interface BusinessSeed {
  team: TeamMember[]
  permissions: PermissionMatrix
  clients: Client[]
  enquiries: Enquiry[]
  quotations: Quotation[]
  invoices: Invoice[]
  payments: Payment[]
  projects: Project[]
  documents: DocumentFile[]
  activities: Activity[]
  notifications: AppNotification[]
  seededAt: string
}

export function createBusinessSeed(): BusinessSeed {
  const rand = mulberry32(20261229)
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!
  const salesIds = ['u-neha', 'u-arjun', 'u-rohit']
  const activities: Activity[] = []
  const log = (type: Activity['type'], message: string, at: string, actorId?: string, link?: string) =>
    activities.push({ id: `a${activities.length + 1}`, type, message, at, actorId, link })

  const team = teamSeed.map((m, i) => ({ ...m, lastActive: m.status === 'active' ? isoDaysAgo(i < 3 ? 0 : i % 3, 9 + i, 12 * i) : undefined }))

  const clients: Client[] = clientRows.map(([company, contactName, designation, gstin, industry, site, billing, ago], i) => ({
    id: clientId(i),
    code: `CL-${String(1041 + i)}`,
    company,
    contactName,
    designation,
    phone: `+91 9${String(8100000000 + i * 7340117).slice(0, 4)} ${String(100000 + i * 7919).slice(0, 5)}`,
    email: `${contactName.toLowerCase().replace(/^dr\.\s*/, '').split(' ')[0]}@${site}`,
    gstin,
    pan: gstin.slice(2, 12),
    industry,
    website: site,
    billing,
    shipping: billing,
    notes: [],
    createdAt: isoDaysAgo(ago, 15),
    status: 'active',
  }))

  /* Enquiries */
  const enquiries: Enquiry[] = []
  keyEnquiries.forEach((k, idx) => {
    const c = clients[k.c]!
    const assignee = k.source === 'Referral' ? 'u-rohit' : idx % 2 ? 'u-arjun' : 'u-neha'
    const createdAt = isoDaysAgo(k.ago, 10 + (idx % 6), 15 * (idx % 4))
    const att = idx % 3 === 0 ? [attachmentPool[idx % attachmentPool.length]!] : []
    enquiries.push({
      id: k.id,
      ref: '',
      name: c.contactName,
      company: c.company,
      phone: c.phone,
      email: c.email,
      service: k.service,
      location: c.billing.city,
      description: k.text,
      budget: k.budget,
      source: k.source,
      status: k.status,
      assigneeId: assignee,
      followUp: ['quoted', 'negotiation', 'discussion'].includes(k.status) ? dateKeyDaysFromToday(k.status === 'negotiation' ? -2 : (idx % 5) - 1) : undefined,
      estimatedValue: k.value,
      createdAt,
      updatedAt: createdAt,
      attachments: att.map((a, j) => ({ id: `${k.id}-att${j}`, ...a })),
      notes: [
        { id: `${k.id}-n1`, body: k.status === 'lost' ? `Closed: ${k.lostReason}.` : 'Called and confirmed scope. Drawings received; site visit planned with production head.', authorId: assignee, createdAt: isoDaysAgo(Math.max(0, k.ago - 1), 16) },
      ],
      clientId: ['won', 'negotiation', 'quoted', 'discussion', 'lost'].includes(k.status) ? c.id : undefined,
      lostReason: k.lostReason,
    })
    clients[k.c]!.enquiryId ??= k.id
  })

  genAges.forEach((age, i) => {
    const g = pick(generic)
    const status = statusForAge(age, rand())
    const name = people[i % people.length]!
    const company = companies[i % companies.length]!
    const createdAt = isoDaysAgo(age, 9 + Math.floor(rand() * 9), Math.floor(rand() * 60))
    const assigned = status === 'new' && rand() < 0.5 ? undefined : pick(salesIds)
    const hasAtt = rand() < 0.35
    const value = Math.round((g.value[0] + rand() * (g.value[1] - g.value[0])) / 10000) * 10000
    enquiries.push({
      id: `e-g${String(i + 1).padStart(2, '0')}`,
      ref: '',
      name,
      company,
      phone: `+91 9${String(7000000000 + i * 3917771).slice(1, 5)} ${String(10000 + i * 2753).slice(0, 5)}`,
      email: `${name.split(' ')[0]!.toLowerCase()}@${company.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14)}.example`,
      service: g.service,
      location: pick(places),
      description: pick(g.texts),
      budget: rand() < 0.7 ? pick(budgets) : undefined,
      source: pick(sources),
      status,
      assigneeId: assigned,
      followUp: ['contacted', 'discussion', 'quoted', 'negotiation'].includes(status) ? dateKeyDaysFromToday(Math.floor(rand() * 12) - 3) : undefined,
      estimatedValue: value,
      createdAt,
      updatedAt: createdAt,
      attachments: hasAtt ? [{ id: `e-g${i}-att`, ...pick(attachmentPool) }] : [],
      notes: status !== 'new' && rand() < 0.6 ? [{ id: `e-g${i}-n1`, body: pick(['Spoke to the client; waiting for final drawings.', 'Site visit done. Measurements shared with design team.', 'Client comparing two quotes; follow up on delivery schedule.', 'Asked for budgetary estimate first.', 'Requested material grade confirmation.']), authorId: assigned ?? 'u-neha', createdAt: isoDaysAgo(Math.max(0, age - 1), 17) }] : [],
      lostReason: status === 'lost' ? pick(['Price', 'Delivery time', 'Project postponed', 'Chose existing vendor']) : undefined,
    })
  })

  enquiries.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  enquiries.forEach((e, i) => {
    e.ref = `QF-ENQ-${1201 + i}`
    log('enquiry', `New enquiry ${e.ref} from ${e.company}`, e.createdAt, undefined, `/admin/enquiries/${e.id}`)
  })

  /* Quotations */
  const qSeq = new Map<string, number>()
  const quotations: Quotation[] = [...Q]
    .sort((a, b) => b.ago - a.ago)
    .map((s) => {
      const date = dateKeyDaysFromToday(-s.ago)
      const fy = financialYear(date)
      const seq = (qSeq.get(fy) ?? 117) + 1
      qSeq.set(fy, seq)
      const created = isoDaysAgo(s.ago, 12)
      const sentAt = s.status !== 'draft' ? isoDaysAgo(s.ago, 16) : undefined
      const decidedAt = s.decided !== undefined ? isoDaysAgo(s.decided, 13) : undefined
      const client = clients[s.c]!
      if (sentAt) log('quotation', `Quotation ${companySeed.quotationPrefix}/${fy}/${String(seq).padStart(4, '0')} sent to ${client.company}`, sentAt, s.by, `/admin/quotations/${s.id}`)
      if (s.status === 'accepted' && decidedAt) log('quotation', `${client.company} accepted quotation ${companySeed.quotationPrefix}/${fy}/${String(seq).padStart(4, '0')}`, decidedAt, s.by, `/admin/quotations/${s.id}`)
      return {
        id: s.id,
        number: `${companySeed.quotationPrefix}/${fy}/${String(seq).padStart(4, '0')}`,
        revision: s.rev ?? 1,
        clientId: client.id,
        enquiryId: s.enquiry,
        subject: s.subject,
        date,
        validUntil: addDaysKey(date, s.validity ?? companySeed.defaultValidityDays),
        status: s.status,
        items: buildItems(s.id, s.tpl),
        transport: TPL[s.tpl]!.transport,
        transportTaxPct: 18,
        charges: s.tpl === 'peb' || s.tpl === 'fob' ? [{ id: `${s.id}-ch1`, label: 'Third-party inspection support', amount: s.tpl === 'fob' ? 85000 : 45000, taxPct: 18 }] : [],
        terms: companySeed.quotationTerms,
        notes: 'Prices are based on current steel rates and may be revised if the order is placed after the validity date.',
        preparedBy: s.by,
        sentAt,
        acceptedAt: s.status === 'accepted' ? decidedAt : undefined,
        declinedAt: s.status === 'declined' ? decidedAt : undefined,
        invoiceId: s.invoice,
        createdAt: created,
        updatedAt: decidedAt ?? sentAt ?? created,
      }
    })

  /* Invoices & payments */
  const iSeq = new Map<string, number>()
  const payments: Payment[] = []
  const invoices: Invoice[] = [...I]
    .sort((a, b) => b.issued - a.issued)
    .map((s) => {
      const issueDate = dateKeyDaysFromToday(-s.issued)
      const fy = financialYear(issueDate)
      const seq = (iSeq.get(fy) ?? 63) + 1
      iSeq.set(fy, seq)
      const number = `${companySeed.invoicePrefix}/${fy}/${String(seq).padStart(4, '0')}`
      const client = clients[s.c]!
      const items = buildItems(s.id, s.tpl)
      const inv: Invoice = {
        id: s.id,
        number,
        clientId: client.id,
        quotationId: s.q,
        projectId: P.find((p) => p.q === s.q)?.id,
        poNumber: s.po,
        issueDate,
        dueDate: addDaysKey(issueDate, s.issued - s.due),
        status: s.draft ? 'draft' : 'sent',
        items,
        transport: TPL[s.tpl]!.transport,
        transportTaxPct: 18,
        charges: s.tpl === 'peb' ? [{ id: `${s.id}-ch1`, label: 'Third-party inspection support', amount: 45000, taxPct: 18 }] : [],
        terms: companySeed.invoiceTerms,
        notes: s.q ? `Against quotation and purchase order ${s.po}.` : `Against purchase order ${s.po}.`,
        sentAt: s.draft ? undefined : isoDaysAgo(s.issued, 17),
        createdAt: isoDaysAgo(s.issued, 11),
        updatedAt: isoDaysAgo(s.issued, 17),
      }
      if (!s.draft) log('invoice', `Invoice ${number} issued to ${client.company}`, inv.sentAt!, 'u-priya', `/admin/invoices/${s.id}`)
      const grand = computeTotals(inv, isInterstate(client)).grandTotal
      let paidSoFar = 0
      s.pay.forEach(([fraction, ago, mode], j) => {
        const isLast = j === s.pay.length - 1
        const amount = isLast && s.pay.reduce((t, p) => t + p[0], 0) >= 0.999 ? grand - paidSoFar : Math.round(grand * fraction)
        paidSoFar += amount
        const at = isoDaysAgo(ago, 14)
        payments.push({ id: `pay-${s.id}-${j + 1}`, invoiceId: s.id, clientId: client.id, amount, date: dateKeyDaysFromToday(-ago), mode, reference: mode === 'Cheque' ? `CHQ ${410200 + j * 37 + seq}` : `${mode === 'UPI' ? 'UPI' : 'UTR'}${String(6031000000 + seq * 977 + j * 13)}`, note: j === 0 && s.pay.length > 1 ? 'Advance against PO' : '', recordedBy: 'u-priya', createdAt: at })
        log('payment', `Payment of ₹${amount.toLocaleString('en-IN')} received from ${client.company}`, at, 'u-priya', `/admin/invoices/${s.id}`)
      })
      return inv
    })

  /* Projects */
  const projects: Project[] = P.map((p, i) => {
    const startDate = dateKeyDaysFromToday(-p.start)
    const expectedCompletion = addDaysKey(startDate, p.duration)
    const weights = [0.06, 0.12, 0.14, 0.34, 0.1, 0.08, 0.1, 0.06]
    let cursor = 0
    const stages = weights.map((w, si) => {
      cursor += w * p.duration
      const plannedEnd = addDaysKey(startDate, Math.round(cursor))
      const done = si < p.stage || (p.stage === 7 && si === 7)
      const lag = p.health === 'delayed' ? 4 : p.health === 'at_risk' ? 2 : 0
      let completedAt: string | undefined
      if (done) {
        const planned = addDaysKey(plannedEnd, lag)
        const latest = p.completedAgo !== undefined ? dateKeyDaysFromToday(-p.completedAgo) : dateKeyDaysFromToday(-1)
        completedAt = planned < latest ? planned : latest
      }
      return { plannedEnd, completedAt, note: si === p.stage && p.health === 'delayed' ? 'Waiting for SS 304 sheets from the mill.' : undefined }
    })
    stages.forEach((st, si) => {
      if (st.completedAt) log('project', `${p.name}: ${['Requirement confirmed', 'Design & planning complete', 'Material procured', 'Fabrication complete', 'Quality inspection passed', 'Dispatched', 'Delivered', 'Project completed'][si]}`, `${st.completedAt}T12:${String(10 + si).padStart(2, '0')}:00.000Z`, p.manager, `/admin/projects/${p.id}`)
    })
    return {
      id: p.id,
      code: `QF-PRJ-${financialYear(startDate).replace('-', '')}-${String(31 + i).padStart(3, '0')}`,
      name: p.name,
      clientId: clients[p.c]!.id,
      quotationId: p.q,
      value: 0,
      startDate,
      expectedCompletion,
      managerId: p.manager,
      stage: p.stage,
      health: p.health,
      description: p.description,
      location: p.location,
      tonnage: p.tonnage,
      stages,
      createdAt: isoDaysAgo(p.start, 10),
      updatedAt: isoDaysAgo(Math.max(0, p.completedAgo ?? 1), 12),
    }
  })
  // Project value = taxable value of the linked quotation (before GST).
  projects.forEach((pr) => {
    const q = quotations.find((x) => x.id === pr.quotationId)
    if (q) pr.value = Math.round(q.items.reduce((t, it) => t + it.qty * it.rate * (1 - it.discountPct / 100), 0) + q.transport)
  })

  /* Documents */
  const documents: DocumentFile[] = []
  const doc = (name: string, kind: DocumentFile['kind'], size: number, mime: string, ago: number, by: string, refs: Partial<Pick<DocumentFile, 'clientId' | 'projectId' | 'enquiryId'>>) =>
    documents.push({ id: `d${String(documents.length + 1).padStart(2, '0')}`, name, kind, size, mime, uploadedAt: isoDaysAgo(ago, 12, documents.length), uploadedBy: by, ...refs })
  projects.forEach((pr, i) => {
    const start = P[i]!.start
    doc(`${pr.code}-GA-drawing-R${(i % 3) + 1}.pdf`, 'Drawing', 1_200_000 + i * 91_000, 'application/pdf', start - 2, 'u-vikram', { projectId: pr.id, clientId: pr.clientId })
    doc(`PO-${invoices.find((x) => x.projectId === pr.id)?.poNumber.replace(/\//g, '-') ?? pr.code}.pdf`, 'Purchase order', 220_000 + i * 13_000, 'application/pdf', start, 'u-priya', { projectId: pr.id, clientId: pr.clientId })
    if (pr.stage >= 3) doc(`MTC-plates-heat-${48210 + i * 7}.pdf`, 'Test certificate', 480_000, 'application/pdf', Math.max(1, start - 14), 'u-sameer', { projectId: pr.id, clientId: pr.clientId })
    if (pr.stage >= 5) doc(`${pr.code}-inspection-report.pdf`, 'Inspection report', 760_000, 'application/pdf', Math.max(1, start - 30), 'u-sameer', { projectId: pr.id, clientId: pr.clientId })
    if (pr.stage >= 4) doc(`${pr.code}-progress-photos.zip`, 'Site photo', 14_600_000 + i * 410_000, 'application/zip', Math.max(1, start - 24), 'u-vikram', { projectId: pr.id, clientId: pr.clientId })
  })
  doc('Rate-contract-2026-27-Malwa.pdf', 'Contract', 540_000, 'application/pdf', 96, 'u-rohit', { clientId: 'c02' })
  doc('Reva-tank-datasheet.pdf', 'Drawing', 640_000, 'application/pdf', 6, 'u-neha', { clientId: 'c16', enquiryId: 'e-k16' })
  doc('Bharat-Agri-DXF-set.zip', 'Drawing', 2_900_000, 'application/zip', 9, 'u-arjun', { clientId: 'c15', enquiryId: 'e-k15' })
  documents.forEach((d) => log('document', `${d.name} uploaded`, d.uploadedAt, d.uploadedBy, '/admin/documents'))

  log('content', 'Portfolio project “SS 304 Process Tanks” updated', isoDaysAgo(2, 15), 'u-anjali', '/admin/portfolio')
  log('team', 'Karan Rathore invited as Administrator', isoDaysAgo(3, 11), 'u-rohit', '/admin/team')
  activities.sort((a, b) => b.at.localeCompare(a.at))

  const latestNew = enquiries.filter((e) => e.status === 'new').slice(-2)
  const notifications: AppNotification[] = [
    ...latestNew.map((e, i) => ({ id: `n-new-${i}`, kind: 'enquiry' as const, title: 'New enquiry', body: `${e.company} — ${e.service}`, at: e.createdAt, read: false, link: `/admin/enquiries/${e.id}` })),
    { id: 'n-follow', kind: 'followup', title: 'Follow-up overdue', body: 'Rajhans Cement Works — conveyor gallery negotiation', at: isoDaysAgo(0, 9), read: false, link: '/admin/enquiries/e-k07' },
    { id: 'n-pay', kind: 'payment', title: 'Payment received', body: 'Satpura Textiles paid ₹1,39,240 by IMPS', at: isoDaysAgo(3, 14), read: false, link: '/admin/payments' },
    { id: 'n-risk', kind: 'project', title: 'Project at risk', body: 'Solar MMS — galvanising slot moved by partner', at: isoDaysAgo(4, 18), read: true, link: '/admin/projects/p04' },
    { id: 'n-accept', kind: 'quotation', title: 'Quotation accepted', body: 'Malwa Logistics Parks accepted the dock canopy quotation', at: isoDaysAgo(8, 13), read: true, link: '/admin/quotations/q17' },
    { id: 'n-overdue', kind: 'invoice', title: 'Invoice overdue', body: 'Satpura Textiles — machine bases invoice is 8 days overdue', at: isoDaysAgo(8, 9), read: true, link: '/admin/invoices/i05' },
  ]

  return { team, permissions: defaultPermissions(), clients, enquiries, quotations, invoices, payments, projects, documents, activities: activities.slice(0, 120), notifications, seededAt: new Date().toISOString() }
}
