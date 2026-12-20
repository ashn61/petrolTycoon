// Turkey: 81 provinces, 973 districts. Every district is played as its own little world:
// a 5 x 4 grid of station plots joined by roads, themed after the district's geography
// (sea, lake, mountains, steppe, city size). Everything here is deterministic per district.

import { DISTRICT_ROWS, GEO_REGIONS, PROVINCE_ROWS } from '../config/turkeyData';
import { CHAINS } from '../config/chains';
import type { RegionConfig, RegionTheme } from '../config/regions';
import type { VehicleKind } from '../types';

// ---------------------------------------------------------------- provinces & districts
export interface Province {
  plate: number;
  name: string;
  pop: number;
  alt: number;
  coastal: boolean;
  region: string;
  regionIdx: number;
  metro: boolean;
  districts: number[];
}
export interface District {
  id: number;
  plate: number;
  name: string;
  pop: number;
  area: number;
  coast: boolean;
  lake: boolean;
}

export const PROVINCES: Province[] = PROVINCE_ROWS.map(([plate, name, pop, alt, coastal, regionIdx, metro]) => ({
  plate,
  name,
  pop,
  alt,
  coastal: !!coastal,
  region: GEO_REGIONS[regionIdx],
  regionIdx,
  metro: !!metro,
  districts: [],
}));
export const PROVINCE_MAP = new Map(PROVINCES.map((p) => [p.plate, p]));
export const DISTRICTS: District[] = DISTRICT_ROWS.map(([id, plate, name, pop, area, flags]) => ({ id, plate, name, pop, area, coast: !!(flags & 1), lake: !!(flags & 2) }));
export const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));
for (const d of DISTRICTS) PROVINCE_MAP.get(d.plate)!.districts.push(d.id);

export const districtLabel = (id: number) => {
  const d = DISTRICT_MAP.get(id);
  if (!d) return '?';
  const p = PROVINCE_MAP.get(d.plate)!;
  return d.name === 'Merkez' ? `${p.name} Merkez` : `${d.name}, ${p.name}`;
};
/** District shown before the player picks one (Ankara / Çankaya). */
export const DEFAULT_DISTRICT = DISTRICTS.find((d) => d.plate === 6 && d.name === 'Çankaya')?.id ?? DISTRICTS[0].id;

// ---------------------------------------------------------------- grid
export const CELL = 380;
export const GRID_W = 5;
export const GRID_H = 4;
export const SLOTS = GRID_W * GRID_H;
export const COLS = [-2, -1, 0, 1, 2].map((k) => k * CELL);
export const ROWS = [-1.5, -0.5, 0.5, 1.5].map((k) => k * CELL);
/** the district centre plot (middle column, second row) */
export const CENTER_SLOT = GRID_W + 2;

export const slotId = (district: number, index: number) => `${district}-${index}`;
export function parseSlot(id: string): { district: number; index: number } {
  const [a, b] = id.split('-');
  return { district: Number(a), index: Number(b) };
}
export const districtOfSlot = (id: string) => Number(id.split('-')[0]);
export const cellPos = (index: number) => ({ col: index % GRID_W, row: Math.floor(index / GRID_W) });

// ---------------------------------------------------------------- deterministic random
function rng(seed: number) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- district character
const ARIDITY = [0.1, 0.2, 0.25, 0.65, 0, 0.45, 0.75]; // by GEO_REGIONS index
const FOREST = [0.45, 0.35, 0.45, 0.12, 0.9, 0.2, 0.08];
const VINEYARD = [0.35, 0.6, 0.35, 0.35, 0.05, 0.1, 0.3];

export interface DistrictProfile {
  district: District;
  province: Province;
  /** 0 = rural .. 1 = dense city */
  urban: number;
  /** customer traffic multiplier for the whole district */
  traffic: number;
  /** land price multiplier */
  land: number;
  /** stations already standing when the game starts */
  occupied: number;
  coastal: boolean;
  lake: boolean;
  /** 0..1.4, height of hills and the mountains around the map */
  mountains: number;
  aridity: number;
  forest: number;
  vineyard: number;
  tourism: number;
}

const profiles = new Map<number, DistrictProfile>();
export function districtProfile(id: number): DistrictProfile {
  let p = profiles.get(id);
  if (p) return p;
  const district = DISTRICT_MAP.get(id) ?? DISTRICT_MAP.get(DEFAULT_DISTRICT)!;
  const province = PROVINCE_MAP.get(district.plate)!;
  const density = district.pop / Math.max(5, district.area);
  const urban = clamp(Math.log10(density / 30) / 2, 0, 1);
  const r = rng(id * 31 + 7);
  const lake = district.lake || (!district.coast && r() < 0.07);
  const ri = province.regionIdx;
  const mountains = clamp((province.alt - 150) / 1300, 0, 1) * 0.9 + (ri === 4 ? 0.55 : 0) + (ri === 2 && district.coast ? 0.25 : 0) + 0.15;
  p = {
    district,
    province,
    urban,
    traffic: clamp(0.85 + 0.2 * Math.log10(district.pop / 50_000), 0.62, 1.25),
    land: clamp(0.62 + 0.32 * Math.log10(district.pop / 20_000), 0.5, 1.6) * (province.metro ? 1.1 : 1) * (province.plate === 34 ? 1.25 : 1),
    occupied: Math.round(SLOTS * clamp(0.12 + 0.36 * Math.log10(district.pop / 3000), 0.1, 1)),
    coastal: district.coast,
    lake,
    mountains: clamp(mountains, 0.15, 1.4),
    aridity: district.coast ? ARIDITY[ri] * 0.5 : ARIDITY[ri],
    forest: FOREST[ri],
    vineyard: VINEYARD[ri],
    tourism: district.coast && (ri === 1 || ri === 2) ? 1.2 : district.coast ? 1.08 : 1,
  };
  profiles.set(id, p);
  return p;
}

// ---------------------------------------------------------------- plot types
type Kind = 'center' | 'city' | 'beach' | 'suburb' | 'industrial' | 'port' | 'highway' | 'forest' | 'coast' | 'village' | 'vineyard' | 'lake';

interface KindDef {
  theme: RegionTheme;
  icon: string;
  names: [string, string][];
  cost: number;
  level: number;
  traffic: number;
  heavy: number;
  competitor: number;
  shopping: number;
  vehicles: Partial<Record<VehicleKind, number>>;
  description: string;
  traits: string[];
}

const CAR_MIX = { car: 50, suv: 20, van: 14, pickup: 5, moto: 6, truck: 6, bus: 5 };
const KINDS: Record<Kind, KindDef> = {
  center: {
    theme: 'city', icon: '🏙️', names: [['Şehir Merkezi', 'Merkez']], cost: 380_000, level: 1, traffic: 1, heavy: 1, competitor: 1, shopping: 1, vehicles: CAR_MIX,
    description: 'İlçenin merkezine giden ana cadde. Dengeli, her gün dolu bir trafik.', traits: ['Dengeli trafik', 'Merkezi konum'],
  },
  city: {
    theme: 'city', icon: '🏢', names: [['Çarşı Caddesi', 'Çarşı'], ['Hükümet Caddesi', 'Hükümet'], ['İstasyon Caddesi', 'İstasyon'], ['Cumhuriyet Caddesi', 'Cumhuriyet'], ['Atatürk Bulvarı', 'Bulvar']],
    cost: 430_000, level: 2, traffic: 0.95, heavy: 0.8, competitor: 1.01, shopping: 1.05, vehicles: CAR_MIX,
    description: 'Apartmanlar ve dükkânlarla çevrili işlek bir cadde.', traits: ['Şehir içi', 'İyi market satışı'],
  },
  beach: {
    theme: 'suburban', icon: '🏖️', names: [['Sahil Yolu', 'Sahil'], ['Kordon Boyu', 'Kordon'], ['Plaj Yolu', 'Plaj']],
    cost: 520_000, level: 4, traffic: 1.1, heavy: 0.45, competitor: 1.04, shopping: 1.35, vehicles: { car: 50, suv: 28, van: 8, pickup: 3, moto: 10, truck: 2, bus: 4 },
    description: 'Deniz kenarındaki sahil yolu; yazlıklar, plaj ve marina. Market satışları yüksek.', traits: ['Çok otomobil', 'Yüksek market satışı', 'Rakip pahalı'],
  },
  suburb: {
    theme: 'suburban', icon: '🏘️', names: [['Yeni Mahalle', 'Y. Mahalle'], ['Bahçelievler', 'Bahçeli'], ['Konutlar Yolu', 'Konutlar'], ['Site Yolu', 'Siteler']],
    cost: 400_000, level: 3, traffic: 0.9, heavy: 0.5, competitor: 1.02, shopping: 1.2, vehicles: { car: 52, suv: 26, van: 8, pickup: 4, moto: 7, truck: 1, bus: 4 },
    description: 'Bahçeli evlerin olduğu sakin bir yerleşim. Aileler marketi sever.', traits: ['Otomobil ağırlıklı', 'İyi market satışı'],
  },
  industrial: {
    theme: 'industrial', icon: '🏭', names: [['Organize Sanayi', 'OSB'], ['Sanayi Sitesi', 'Sanayi'], ['Lojistik Merkezi', 'Lojistik']],
    cost: 650_000, level: 6, traffic: 0.9, heavy: 3, competitor: 0.99, shopping: 0.7, vehicles: { car: 25, suv: 8, van: 25, pickup: 12, truck: 22, bus: 4, moto: 4 },
    description: 'Fabrikalar ve depolar. Kamyonlar büyük depolarla motorin alır.', traits: ['Çok kamyon', 'Yüksek motorin satışı'],
  },
  port: {
    theme: 'industrial', icon: '⚓', names: [['Liman', 'Liman']], cost: 700_000, level: 6, traffic: 0.95, heavy: 3.2, competitor: 0.99, shopping: 0.7,
    vehicles: { car: 25, suv: 8, van: 25, pickup: 12, truck: 22, bus: 4, moto: 4 },
    description: 'Limanın hemen yanında fabrikalar ve lojistik depoları. Konteyner kamyonları büyük depolarla motorin alır.', traits: ['Çok kamyon', 'Yüksek motorin satışı', 'Servis talebi'],
  },
  highway: {
    theme: 'highway', icon: '🛣️', names: [['Otoyol Kavşağı', 'Otoyol'], ['Çevre Yolu', 'Çevre Yolu'], ['Şehirlerarası Yol', 'Devlet Yolu']],
    cost: 1_200_000, level: 8, traffic: 1.7, heavy: 1.8, competitor: 1.06, shopping: 1.2, vehicles: { car: 40, suv: 18, van: 10, pickup: 5, truck: 16, bus: 10, moto: 1 },
    description: 'Şehirlerarası yol bağlantısı. Gece gündüz yoğun trafik, otobüsler.', traits: ['Çok yüksek trafik', 'Otobüs & TIR', 'Rakip pahalı'],
  },
  forest: {
    theme: 'forest', icon: '🌲', names: [['Orman Yolu', 'Orman'], ['Çam Korusu', 'Koru'], ['Dağ Yolu', 'Dağ'], ['Yayla Yolu', 'Yayla']],
    cost: 240_000, level: 2, traffic: 0.55, heavy: 1.4, competitor: 0.97, shopping: 0.75, vehicles: { car: 35, suv: 20, pickup: 16, truck: 14, van: 8, moto: 5, bus: 2 },
    description: 'Ormanın içinden geçen sakin yol. Kereste kamyonları ve hafta sonu doğaseverler.', traits: ['Ucuz arsa', 'Kereste kamyonu', 'Düşük trafik'],
  },
  coast: {
    theme: 'coast', icon: '🎣', names: [['Balıkçı Barınağı', 'Barınak'], ['Balıkçı Köyü', 'Balıkçı']], cost: 420_000, level: 3, traffic: 0.85, heavy: 0.6, competitor: 1.02, shopping: 1.15,
    vehicles: { car: 45, suv: 15, van: 14, pickup: 12, moto: 10, truck: 4, bus: 4 },
    description: 'Limanlı küçük sahil yerleşimi. Balıkçılar, turistler ve kasaba halkı.', traits: ['Turist', 'İyi market satışı', 'Orta trafik'],
  },
  village: {
    theme: 'village', icon: '🌾', names: [['Köy Yolu', 'Köy'], ['Tarla Yolu', 'Tarla'], ['Çiftlik Yolu', 'Çiftlik'], ['Değirmen Yolu', 'Değirmen'], ['Harman Yolu', 'Harman']],
    cost: 280_000, level: 2, traffic: 0.6, heavy: 1.3, competitor: 0.98, shopping: 0.8, vehicles: { car: 30, suv: 10, van: 12, pickup: 18, tractor: 14, truck: 6, bus: 3, moto: 7 },
    description: 'Tarlalar arasında sakin bir yol. Ucuz arsa, az ama sadık müşteri.', traits: ['Düşük trafik', 'Ucuz arsa', 'Traktör & kamyon'],
  },
  vineyard: {
    theme: 'village', icon: '🍇', names: [['Bağlar', 'Bağlar'], ['Bağ Yolu', 'Bağ Yolu']], cost: 330_000, level: 3, traffic: 0.72, heavy: 1.1, competitor: 1, shopping: 0.95,
    vehicles: { car: 35, pickup: 18, tractor: 12, van: 14, suv: 12, truck: 6, moto: 3 },
    description: 'Bağ evleri arasında, şehre yakın kırsal yol.', traits: ['Traktör & pikap', 'Orta trafik'],
  },
  lake: {
    theme: 'lake', icon: '🛶', names: [['Göl Kenarı', 'Göl']], cost: 480_000, level: 5, traffic: 0.8, heavy: 0.5, competitor: 1.05, shopping: 1.3,
    vehicles: { car: 50, suv: 26, van: 8, pickup: 6, moto: 6, bus: 4 },
    description: 'Göl kıyısında piknikçilerin ve hafta sonu tatilcilerinin yolu. Market satışı yüksek.', traits: ['Yüksek market satışı', 'Tatilci'],
  },
};

// ---------------------------------------------------------------- layout
export interface CellSpec {
  index: number;
  col: number;
  row: number;
  x: number;
  z: number;
  kind: Kind;
  theme: RegionTheme;
}
export interface DistrictLayout {
  id: number;
  profile: DistrictProfile;
  cells: CellSpec[];
  coastal: boolean;
  /** lake centre / radius in world coords (south of a 'lake' plot) */
  lake: { x: number; z: number; r: number } | null;
}

const layouts = new Map<number, DistrictLayout>();
export function districtLayout(id: number): DistrictLayout {
  let L = layouts.get(id);
  if (L) return L;
  const p = districtProfile(id);
  const r = rng(id * 977 + 13);
  const kinds: (Kind | null)[] = Array(SLOTS).fill(null);
  kinds[CENTER_SLOT] = 'center';
  // the sea along the north edge
  if (p.coastal) {
    const portCol = p.urban > 0.35 || p.district.pop > 60_000 ? (r() < 0.5 ? 0 : 4) : -1;
    const fishCol = portCol === 0 ? 4 : portCol === 4 ? 0 : r() < 0.5 ? 0 : 4;
    for (let c = 0; c < GRID_W; c++) kinds[c] = c === portCol ? 'port' : c === fishCol ? 'coast' : c === 2 || r() < 0.55 ? 'beach' : 'coast';
  }
  // highway junction(s) at the east/west edge
  const edges = [GRID_W, 2 * GRID_W - 1, 2 * GRID_W, 3 * GRID_W - 1].sort(() => r() - 0.5);
  const highways = p.district.pop > 150_000 ? 2 : p.district.pop > 12_000 || r() < 0.5 ? 1 : 0;
  for (let k = 0; k < highways; k++) kinds[edges[k]] = 'highway';
  // the lake
  if (p.lake) {
    const options = [GRID_W + 1, GRID_W + 3, 2 * GRID_W + 1, 2 * GRID_W + 2, 2 * GRID_W + 3].filter((i) => !kinds[i]);
    kinds[options[Math.floor(r() * options.length)]] = 'lake';
  }
  // town around the centre
  for (const i of [GRID_W + 1, GRID_W + 3, 2 * GRID_W + 1, 2 * GRID_W + 2, 2 * GRID_W + 3]) {
    if (kinds[i] || r() > 0.25 + p.urban * 0.75) continue;
    const t = r();
    kinds[i] = t < 0.42 ? 'city' : t < 0.8 ? 'suburb' : 'industrial';
  }
  // countryside
  for (let i = 0; i < SLOTS; i++) {
    if (kinds[i]) continue;
    const t = r();
    if (p.urban > 0.6 && t < p.urban * 0.6) kinds[i] = r() < 0.75 ? 'suburb' : 'industrial';
    else if (r() < p.forest * (0.7 + p.mountains * 0.3)) kinds[i] = 'forest';
    else kinds[i] = r() < p.vineyard ? 'vineyard' : 'village';
  }
  const cells: CellSpec[] = kinds.map((k, index) => {
    const { col, row } = cellPos(index);
    return { index, col, row, x: COLS[col], z: ROWS[row], kind: k!, theme: KINDS[k!].theme };
  });
  const lakeCell = cells.find((c) => c.kind === 'lake');
  L = { id, profile: p, cells, coastal: p.coastal, lake: lakeCell ? { x: lakeCell.x, z: lakeCell.z + 140, r: 58 } : null };
  layouts.set(id, L);
  return L;
}

// ---------------------------------------------------------------- plots as regions
const DIRS = ['Kuzey', 'Batı', 'Doğu', 'Güney'];
const regionCache = new Map<string, RegionConfig>();

function buildRegions(id: number): RegionConfig[] {
  const L = districtLayout(id);
  const p = L.profile;
  const used = new Map<Kind, number>();
  return L.cells.map((c) => {
    const def = KINDS[c.kind];
    const n = used.get(c.kind) ?? 0;
    used.set(c.kind, n + 1);
    let [name, short] = def.names[n % def.names.length];
    if (n >= def.names.length) {
      const dir = c.row === 0 ? DIRS[0] : c.row === GRID_H - 1 ? DIRS[3] : c.col < 2 ? DIRS[1] : DIRS[2];
      name = `${dir} ${name}`;
      short = `${short} ${dir[0]}.`;
    }
    const traffic = +(def.traffic * p.traffic).toFixed(2);
    return {
      id: slotId(id, c.index),
      district: id,
      index: c.index,
      name,
      short,
      icon: def.icon,
      theme: def.theme,
      vineyard: c.kind === 'vineyard',
      beach: c.kind === 'beach',
      port: c.kind === 'port',
      originX: c.x,
      originZ: c.z,
      vehicles: def.vehicles,
      cost: Math.round((def.cost * p.land) / 10_000) * 10_000,
      level: def.level,
      traffic,
      heavy: def.heavy,
      competitor: def.competitor,
      shopping: +(def.shopping * p.tourism).toFixed(2),
      description: def.description,
      traits: def.traits,
    } satisfies RegionConfig;
  });
}

/** All 20 plots of a district. */
export function districtRegions(id: number): RegionConfig[] {
  const first = regionCache.get(slotId(id, 0));
  if (first) return Array.from({ length: SLOTS }, (_, i) => regionCache.get(slotId(id, i))!);
  const list = buildRegions(id);
  for (const r of list) regionCache.set(r.id, r);
  return list;
}

/** Plot configuration by slot id ("<district>-<index>"). */
export function regionOf(id: string): RegionConfig {
  const r = regionCache.get(id);
  if (r) return r;
  const { district, index } = parseSlot(id);
  const list = districtRegions(DISTRICT_MAP.has(district) ? district : DEFAULT_DISTRICT);
  return list[index] ?? list[CENTER_SLOT];
}

// ---------------------------------------------------------------- competitors already in town
const ownersCache = new Map<number, (string | null)[]>();
/** Owner (chain id) of every plot when the game starts; null = land for sale. */
export function defaultOwners(id: number): (string | null)[] {
  const cached = ownersCache.get(id);
  if (cached) return cached;
  const p = districtProfile(id);
  const regions = districtRegions(id);
  const r = rng(id * 1543 + 101);
  // the busiest plots were taken first
  const order = regions
    .map((g) => ({ i: g.index, score: g.traffic * (g.index === CENTER_SLOT ? 1.4 : 1) + r() * 0.5 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, p.occupied);
  const total = CHAINS.reduce((a, c) => a + c.weight, 0);
  const owners: (string | null)[] = Array(SLOTS).fill(null);
  for (const { i } of order) {
    let k = r() * total;
    const chain = CHAINS.find((c) => (k -= c.weight) < 0) ?? CHAINS[CHAINS.length - 1];
    owners[i] = chain.id;
  }
  ownersCache.set(id, owners);
  return owners;
}

/** Order in which plots are offered to a new player: the centre first, then outwards. */
export function plotsByCentrality(): number[] {
  return Array.from({ length: SLOTS }, (_, i) => i).sort((a, b) => {
    const A = cellPos(a);
    const B = cellPos(b);
    const da = Math.abs(A.col - 2) + Math.abs(A.row - 1.2);
    const db = Math.abs(B.col - 2) + Math.abs(B.row - 1.2);
    return da - db;
  });
}
