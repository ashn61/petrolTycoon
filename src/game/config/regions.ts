// Map regions along the main road. Each region can host one station.

import type { RegionId, VehicleKind } from '../types';

export type RegionTheme = 'village' | 'suburban' | 'city' | 'industrial' | 'highway' | 'coast' | 'forest' | 'lake';

export interface RegionConfig {
  id: RegionId;
  name: string;
  short: string;
  icon: string;
  theme: RegionTheme;
  /** world x offset of the station site (sites are 300 m apart along the road) */
  originX: number;
  originZ: number;
  /** vehicle mix (weights) on this region's roads; falls back to the default weights */
  vehicles?: Partial<Record<VehicleKind, number>>;
  /** price to buy the land and build a basic 2-pump station */
  cost: number;
  level: number;
  /** traffic multiplier for customers */
  traffic: number;
  /** multiplier for trucks & buses in the vehicle mix */
  heavy: number;
  /** competitor price level (higher = you can charge more) */
  competitor: number;
  /** market basket multiplier */
  shopping: number;
  description: string;
  traits: string[];
  /** village variant planted with vineyards */
  vineyard?: boolean;
}

/** Regions sit on a 3x3 grid of land cells joined by a road network. */
export const CELL = 380;
export const GRID_COLS = [-CELL, 0, CELL];
export const GRID_ROWS = [-CELL, 0, CELL];
/** Local z of each cell's east-west road, local x of the north-south roads (cell edges). */
export const CELL_ROAD_Z = 48;
export const CELL_EDGE = CELL / 2;

export const REGIONS: RegionConfig[] = [
  {
    id: 'koy', name: 'Köy Yolu', short: 'Köy', icon: '🌾', theme: 'village', originX: -380, originZ: 380, vehicles: { car: 30, suv: 10, van: 12, pickup: 18, tractor: 14, truck: 6, bus: 3, moto: 7 }, cost: 280_000, level: 3,
    traffic: 0.6, heavy: 1.3, competitor: 0.98, shopping: 0.8,
    description: 'Tarlalar arasında sakin bir yol. Ucuz arsa, az ama sadık müşteri.',
    traits: ['Düşük trafik', 'Ucuz arsa', 'Traktör & kamyon'],
  },
  {
    id: 'sahil', name: 'Sahil Yolu', short: 'Sahil', icon: '🏖️', theme: 'suburban', originX: -380, originZ: -380, vehicles: { car: 50, suv: 28, van: 8, pickup: 3, moto: 10, truck: 2, bus: 4 }, cost: 520_000, level: 4,
    traffic: 1.1, heavy: 0.45, competitor: 1.04, shopping: 1.35,
    description: 'Deniz kenarındaki sahil yolu; yazlıklar, plaj ve marina. Market satışları yüksek.',
    traits: ['Çok otomobil', 'Yüksek market satışı', 'Rakip pahalı'],
  },
  {
    id: 'merkez', name: 'Merkez — Şehir Girişi', short: 'Merkez', icon: '🏙️', theme: 'city', originX: 0, originZ: 0, vehicles: { car: 50, suv: 20, van: 14, pickup: 5, moto: 6, truck: 6, bus: 5 }, cost: 0, level: 1,
    traffic: 1, heavy: 1, competitor: 1, shopping: 1,
    description: 'İlk istasyonunun bulunduğu şehir girişi.',
    traits: ['Dengeli trafik'],
  },
  {
    id: 'sanayi', name: 'Liman & Organize Sanayi', short: 'Liman', icon: '🏭', theme: 'industrial', originX: 380, originZ: -380, vehicles: { car: 25, suv: 8, van: 25, pickup: 12, truck: 22, bus: 4, moto: 4 }, cost: 700_000, level: 6,
    traffic: 0.95, heavy: 3.2, competitor: 0.99, shopping: 0.7,
    description: 'Limanın hemen yanında fabrikalar ve lojistik depoları. Konteyner kamyonları büyük depolarla motorin alır.',
    traits: ['Çok kamyon', 'Yüksek motorin satışı', 'Servis talebi'],
  },
  {
    id: 'otoyol', name: 'Otoyol Kavşağı', short: 'Otoyol', icon: '🛣️', theme: 'highway', originX: 380, originZ: 380, vehicles: { car: 40, suv: 18, van: 10, pickup: 5, truck: 16, bus: 10, moto: 1 }, cost: 1_400_000, level: 9,
    traffic: 1.75, heavy: 1.8, competitor: 1.06, shopping: 1.2,
    description: 'Şehirlerarası otoyol bağlantısı. Gece gündüz yoğun trafik, otobüsler.',
    traits: ['Çok yüksek trafik', 'Otobüs & TIR', 'Rakip pahalı'],
  },
];

// the former empty cells, now station sites too (expansion)
REGIONS.push(
  {
    id: 'orman', name: 'Çam Ormanı Yolu', short: 'Orman', icon: '🌲', theme: 'forest', originX: -380, originZ: 0, vehicles: { car: 35, suv: 20, pickup: 16, truck: 14, van: 8, moto: 5, bus: 2 }, cost: 240_000, level: 2,
    traffic: 0.55, heavy: 1.4, competitor: 0.97, shopping: 0.75,
    description: 'Ormanın içinden geçen sakin yol. Kereste kamyonları ve hafta sonu doğaseverler.',
    traits: ['En ucuz arsa', 'Kereste kamyonu', 'Düşük trafik'],
  },
  {
    id: 'kasaba', name: 'Balıkçı Kasabası', short: 'Kasaba', icon: '⚓', theme: 'coast', originX: 0, originZ: -380, vehicles: { car: 45, suv: 15, van: 14, pickup: 12, moto: 10, truck: 4, bus: 4 }, cost: 420_000, level: 3,
    traffic: 0.85, heavy: 0.6, competitor: 1.02, shopping: 1.15,
    description: 'Limanlı küçük sahil kasabası. Balıkçılar, turistler ve kasaba halkı.',
    traits: ['Turist', 'İyi market satışı', 'Orta trafik'],
  },
  {
    id: 'baglar', name: 'Bağlar', short: 'Bağlar', icon: '🍇', theme: 'village', vineyard: true, originX: 380, originZ: 0, vehicles: { car: 35, pickup: 18, tractor: 12, van: 14, suv: 12, truck: 6, moto: 3 }, cost: 330_000, level: 4,
    traffic: 0.75, heavy: 1.1, competitor: 1.0, shopping: 0.95,
    description: 'Bağ evleri ve şarapçılar arasında, şehre yakın kırsal yol.',
    traits: ['Traktör & pikap', 'Şehre yakın', 'Orta trafik'],
  },
  {
    id: 'gol', name: 'Göl Kenarı', short: 'Göl', icon: '🛶', theme: 'lake', originX: 0, originZ: 380, vehicles: { car: 50, suv: 26, van: 8, pickup: 6, moto: 6, bus: 4 }, cost: 480_000, level: 5,
    traffic: 0.8, heavy: 0.5, competitor: 1.05, shopping: 1.3,
    description: 'Göl kıyısında piknikçilerin ve hafta sonu tatilcilerinin yolu. Market satışı yüksek.',
    traits: ['Yüksek market satışı', 'Rakip pahalı', 'Tatilci'],
  },
);

export const REGION_MAP: Record<RegionId, RegionConfig> = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, RegionConfig>;
export const MAP_MIN_X = -CELL - CELL_EDGE;
export const MAP_MAX_X = CELL + CELL_EDGE;
export const MAP_MIN_Z = -CELL - CELL_EDGE;
export const MAP_MAX_Z = CELL + CELL_EDGE;

/** Grid cells that hold no buyable region: countryside filler. */
/** Themes of empty grid cells (no station plot). */
export type CellTheme = RegionTheme;
/** Empty grid cells (all cells are station sites now; kept for future map growth). */
export const FILLER_CELLS: { x: number; z: number; theme: CellTheme; name: string }[] = [];
