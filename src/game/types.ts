// Central type definitions for the persisted game state.
// Runtime-only (non-persisted) world types live in world/worldTypes.ts.

export type FuelType = 'benzin' | 'motorin' | 'lpg';
export const FUEL_TYPES: FuelType[] = ['benzin', 'motorin', 'lpg'];

export type StaffRole = 'kasiyer' | 'pompaci' | 'temizlik' | 'yikamaci' | 'yonetici';
export const STAFF_ROLES: StaffRole[] = ['kasiyer', 'pompaci', 'temizlik', 'yikamaci', 'yonetici'];

export type VehicleKind = 'car' | 'suv' | 'van' | 'truck' | 'bus' | 'pickup' | 'tractor' | 'moto';

export type WeatherKind = 'gunesli' | 'bulutlu' | 'yagmurlu' | 'sisli';

export type MarketItemId = 'icecek' | 'atistirmalik' | 'kahve' | 'otobakim' | 'yiyecek';

export type UpgradeId =
  | 'sign_pylon'
  | 'pump_island_2'
  | 'lpg_unit'
  | 'market_2'
  | 'tanks_2'
  | 'canopy_led'
  | 'car_wash'
  | 'fast_pumps'
  | 'land_north'
  | 'market_3'
  | 'land_west'
  | 'service'
  | 'pump_island_3'
  | 'decor'
  | 'solar'
  | 'car_wash_auto'
  | 'tanks_3'
  | 'land_east'
  | 'truck_park'
  | 'market_4'
  | 'marine_dock'
  | 'pay_terminal'
  | 'nozzle_upgrade'
  | 'premium_fuel'
  | 'truck_lane'
  | 'ev_charger'
  | 'vending'
  | 'atm'
  | 'bakery'
  | 'self_checkout'
  | 'cold_storage'
  | 'air_water'
  | 'vacuum'
  | 'wash_foam'
  | 'tire_hotel'
  | 'oil_change'
  | 'wc_renovation'
  | 'mescit'
  | 'pet_area'
  | 'picnic'
  | 'playground'
  | 'wifi'
  | 'motel'
  | 'security_cam'
  | 'staff_lounge'
  | 'heat_pump'
  | 'smart_tanks'
  | 'rainwater'
  | 'battery'
  | 'social_media'
  | 'billboard'
  | 'loyalty_card'
  | 'mobile_app'
  | 'fleet_deals'
  | 'bulk_contract'
  | 'brand_campaign';

export type IncomeCategory = 'fuel' | 'market' | 'wash' | 'service' | 'truckPark' | 'quest' | 'other';
export type ExpenseCategory =
  | 'fuelPurchase'
  | 'goodsPurchase'
  | 'salaries'
  | 'electricity'
  | 'maintenance'
  | 'investment'
  | 'interest'
  | 'hiring';

export interface FuelState {
  stock: number; // liters
  sellPrice: number; // TL / L, set by player
  wholesale: number; // current supplier base price TL / L
  competitor: number; // competitor sell price TL / L
}

export interface MarketItemState {
  stock: number;
  sellPrice: number;
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  skill: number; // 0.5 .. 1.0
  salary: number; // TL per day
  morale: number; // 0 .. 100
  hiredDay: number;
}

export interface Candidate {
  id: string;
  name: string;
  role: StaffRole;
  skill: number;
  askingSalary: number;
}

export interface FuelOrder {
  id: string;
  fuel: FuelType;
  liters: number;
  supplierId: string;
  cost: number;
  arrivalTime: number; // absolute game minutes
  dispatched: boolean; // tanker truck visual spawned
}

export interface Loan {
  principal: number;
  dailyRate: number;
}

export interface DayLedger {
  day: number;
  income: Record<IncomeCategory, number>;
  expense: Record<ExpenseCategory, number>;
  customers: number;
  lostCustomers: number;
  litersSold: Record<FuelType, number>;
  satisfactionSum: number;
  satisfactionCount: number;
  washes: number;
  services: number;
  marketSales: number;
}

export interface QuestProgress {
  index: number; // current quest index in QUESTS
  completed: string[];
}

export interface GameStats {
  totalCustomers: number;
  totalRevenue: number;
  totalLiters: number;
  totalWashes: number;
  totalServices: number;
  totalMarketSales: number;
  acquisitions?: number;
  fuelOrders: number;
  hires: number;
  bestDayRevenue: number;
}

export interface Notification {
  id: string;
  text: string;
  kind: 'info' | 'success' | 'warning' | 'danger';
  time: number;
}

/** Station plot id: "<districtId>-<plot index 0..19>" (see world/turkey.ts). */
export type RegionId = string;

export type RivalStrategy = 'ucuz' | 'dengeli' | 'premium';

/** An AI-run competitor chain. */
export interface RivalState {
  id: string;
  name: string;
  short: string;
  color: string;
  strategy: RivalStrategy;
  money: number;
  /** a pool of single local owners (not a real chain): never expands, not ranked */
  independent?: boolean;
  /** day a plot was acquired (for growth); plots owned from the start are missing */
  since: Record<RegionId, number>;
  reputation: number;
  /** revenue of the last finished day */
  dayRevenue: number;
  totalRevenue: number;
  /** price campaign: region and end time (absolute game minutes) */
  campaign?: { region: RegionId; until: number };
  /** left the market */
  out?: boolean;
}

export interface RivalNews {
  day: number;
  text: string;
  color: string;
}

/** Company league table, refreshed daily. */
export interface Standing {
  rank: number;
  total: number;
  share: number; // 0..1 market share of yesterday's revenue
}

/** Per-station state (each station has its own pumps, stock, prices, staff...). */
export interface StationState {
  stationId: string;
  stationName: string;
  regionId: RegionId;
  reputation: number; // 0..100
  cleanliness: number; // 0..100
  satisfaction: number; // rolling 0..100
  fuels: Record<FuelType, FuelState>;
  market: Record<MarketItemId, MarketItemState>;
  washPrice: number;
  servicePrice: number;
  upgrades: Partial<Record<UpgradeId, boolean>>;
  staff: StaffMember[];
  orders: FuelOrder[];
  autoOrder: boolean;
  dayCustomers: number;
  dayRevenue: number;
  openedDay: number;
}

/** Company-wide (global) state. */
export interface CompanyGlobals {
  version: number;
  companyName: string;
  money: number;
  /** absolute game minutes since start (day 1, 06:00) */
  time: number;
  speed: number; // 0 = paused
  xp: number;
  candidates: Candidate[];
  candidatesDay: number;
  loan: Loan;
  weather: WeatherKind;
  weatherUntil: number;
  rainedToday: boolean;
  today: DayLedger;
  history: DayLedger[]; // finished days, newest last, max 60
  quests: QuestProgress;
  stats: GameStats;
  notifications: Notification[];
  negativeDays: number;
  gameOver: boolean;
  lastWeeklyReportDay: number;
  stationCount: number;
  /** test helpers toggled in Settings */
  cheats?: { infiniteMoney?: boolean; unlockAll?: boolean };
  /** competitor chains */
  rivals: RivalState[];
  /** plot owners (chain id or null) of every district the player has entered */
  districts: Record<string, (string | null)[]>;
  /** district chosen at the start */
  homeDistrict: number;
  /** province / district picked on the start screen */
  setupDone?: boolean;
  rivalNews: RivalNews[];
  standing: Standing;
  /** guided tour seen (per save) */
  tutorialDone?: boolean;
}

/** Persisted root: the company and all of its stations. */
export interface CompanyState extends CompanyGlobals {
  stations: StationState[];
  activeStation: string;
}

/**
 * Flat "scope" of one station inside the company. All economy systems operate on this
 * view; see lens.ts for how it is read from / written back to CompanyState.
 */
export type GameState = CompanyGlobals & StationState;
