// Global balance constants. Every tunable number of the economy lives here or
// in the other config files so gameplay can be tuned without touching logic.

import type { FuelType, MarketItemId, StaffRole, VehicleKind, WeatherKind } from '../types';

export const SAVE_VERSION = 2;
export const START_MONEY = 250_000;
export const START_TIME = 6 * 60; // day 1, 06:00
export const MINUTES_PER_DAY = 24 * 60;

/** Real seconds per game minute at 1x speed. */
export const REAL_SECONDS_PER_GAME_MINUTE = 1;
export const SPEEDS = [0, 1, 2, 4, 8] as const;

export interface FuelConfig {
  id: FuelType;
  name: string;
  color: string;
  baseWholesale: number;
  baseSell: number;
  baseCapacity: number;
  startStock: number;
}

export const FUELS: Record<FuelType, FuelConfig> = {
  benzin: { id: 'benzin', name: 'Benzin', color: '#22c55e', baseWholesale: 42.1, baseSell: 47.4, baseCapacity: 10_000, startStock: 6_000 },
  motorin: { id: 'motorin', name: 'Motorin', color: '#3b82f6', baseWholesale: 43.6, baseSell: 48.9, baseCapacity: 10_000, startStock: 6_000 },
  lpg: { id: 'lpg', name: 'LPG', color: '#f59e0b', baseWholesale: 20.2, baseSell: 24.1, baseCapacity: 5_000, startStock: 0 },
};

/** Price elasticity: demand multiplier = exp(-k * (ours/competitor - 1)). */
export const PRICE_ELASTICITY = 7;
/** Base flow of entering customers per game hour at peak traffic, neutral price, rep 50. */
export const BASE_CUSTOMERS_PER_HOUR = 6.5;

/** Traffic intensity by hour of day (0..23), 1 = peak. */
export const HOURLY_TRAFFIC = [
  0.12, 0.08, 0.06, 0.06, 0.1, 0.25, 0.55, 0.85, 1.0, 0.8, 0.65, 0.65,
  0.75, 0.7, 0.62, 0.68, 0.82, 1.0, 0.95, 0.75, 0.55, 0.4, 0.28, 0.18,
];

export const PUMP_FLOW_BASE = 12; // liters per game minute
export const PUMP_FLOW_FAST = 20;
export const QUEUE_CAPACITY = 4;

export interface VehicleKindConfig {
  kind: VehicleKind;
  name: string;
  weight: number;
  litersMin: number;
  litersMax: number;
  fuelMix: Record<FuelType, number>;
  length: number;
  marketChance: number;
  washChance: number;
  serviceChance: number;
  xp: number;
}

export const VEHICLE_KINDS: Record<VehicleKind, VehicleKindConfig> = {
  car: { kind: 'car', name: 'Otomobil', weight: 52, litersMin: 18, litersMax: 45, fuelMix: { benzin: 0.6, motorin: 0.25, lpg: 0.15 }, length: 4.4, marketChance: 0.45, washChance: 0.16, serviceChance: 0.05, xp: 1 },
  suv: { kind: 'suv', name: 'SUV', weight: 22, litersMin: 30, litersMax: 65, fuelMix: { benzin: 0.4, motorin: 0.55, lpg: 0.05 }, length: 4.8, marketChance: 0.5, washChance: 0.2, serviceChance: 0.05, xp: 1 },
  van: { kind: 'van', name: 'Kamyonet', weight: 15, litersMin: 35, litersMax: 70, fuelMix: { benzin: 0.1, motorin: 0.85, lpg: 0.05 }, length: 5.2, marketChance: 0.35, washChance: 0.1, serviceChance: 0.08, xp: 1 },
  truck: { kind: 'truck', name: 'Kamyon', weight: 7, litersMin: 120, litersMax: 300, fuelMix: { benzin: 0, motorin: 1, lpg: 0 }, length: 8.5, marketChance: 0.55, washChance: 0, serviceChance: 0.06, xp: 2 },
  pickup: { kind: 'pickup', name: 'Pikap', weight: 6, litersMin: 35, litersMax: 75, fuelMix: { benzin: 0.15, motorin: 0.85, lpg: 0 }, length: 5.3, marketChance: 0.4, washChance: 0.12, serviceChance: 0.07, xp: 1 },
  tractor: { kind: 'tractor', name: 'Traktör', weight: 0, litersMin: 40, litersMax: 140, fuelMix: { benzin: 0, motorin: 1, lpg: 0 }, length: 4.3, marketChance: 0.3, washChance: 0, serviceChance: 0.04, xp: 1 },
  moto: { kind: 'moto', name: 'Motosiklet', weight: 4, litersMin: 5, litersMax: 14, fuelMix: { benzin: 1, motorin: 0, lpg: 0 }, length: 2.2, marketChance: 0.35, washChance: 0, serviceChance: 0.02, xp: 1 },
  bus: { kind: 'bus', name: 'Otobüs', weight: 4, litersMin: 120, litersMax: 260, fuelMix: { benzin: 0, motorin: 1, lpg: 0 }, length: 11, marketChance: 0.7, washChance: 0, serviceChance: 0.03, xp: 3 },
};

export interface MarketItemConfig {
  id: MarketItemId;
  name: string;
  unitCost: number;
  baseSell: number;
  minLevel: number;
  baseCapacity: number;
  popularity: number;
}

export const MARKET_ITEMS: Record<MarketItemId, MarketItemConfig> = {
  icecek: { id: 'icecek', name: 'Su & İçecek', unitCost: 14, baseSell: 30, minLevel: 1, baseCapacity: 200, popularity: 1.0 },
  atistirmalik: { id: 'atistirmalik', name: 'Atıştırmalık', unitCost: 18, baseSell: 38, minLevel: 1, baseCapacity: 200, popularity: 0.9 },
  otobakim: { id: 'otobakim', name: 'Oto Bakım Ürünleri', unitCost: 140, baseSell: 260, minLevel: 1, baseCapacity: 40, popularity: 0.18 },
  kahve: { id: 'kahve', name: 'Kahve & Sıcak İçecek', unitCost: 15, baseSell: 55, minLevel: 2, baseCapacity: 150, popularity: 0.7 },
  yiyecek: { id: 'yiyecek', name: 'Sandviç & Tost', unitCost: 45, baseSell: 120, minLevel: 3, baseCapacity: 120, popularity: 0.55 },
};
export const MARKET_ITEM_IDS = Object.keys(MARKET_ITEMS) as MarketItemId[];
export const MARKET_RESTOCK_FEE = 250; // fixed delivery fee per restock order

/** Market capacity multiplier and conversion bonus by market level. */
export const MARKET_LEVELS = [
  { level: 1, name: 'Küçük Market', capacityMul: 1, conversion: 1 },
  { level: 2, name: 'Market', capacityMul: 2, conversion: 1.25 },
  { level: 3, name: 'Süpermarket', capacityMul: 3.5, conversion: 1.5 },
  { level: 4, name: 'Kafe & Market', capacityMul: 5, conversion: 1.8 },
];

export const WASH_BASE_PRICE = 250;
export const WASH_COST_PER = 35; // water, chemicals
export const WASH_TIME = 9; // game minutes (manual)
export const WASH_TIME_AUTO = 5;
export const SERVICE_BASE_PRICE = 650;
export const SERVICE_COST_PER = 180; // parts
export const SERVICE_TIME = 28;
export const SERVICE_CUSTOMERS_PER_HOUR = 1.1; // dedicated service-only visitors at peak
export const TRUCK_PARK_PER_HOUR = 260; // passive TL per game hour

export interface StaffRoleConfig {
  role: StaffRole;
  name: string;
  baseSalary: number;
  description: string;
  icon: string;
}

export const STAFF_ROLES_CONFIG: Record<StaffRole, StaffRoleConfig> = {
  kasiyer: { role: 'kasiyer', name: 'Kasiyer', baseSalary: 950, icon: '🧾', description: 'Ödemeleri hızlandırır, market satışlarını artırır.' },
  pompaci: { role: 'pompaci', name: 'Pompa Görevlisi', baseSalary: 850, icon: '⛽', description: 'Her görevli ~2 pompaya hizmet eder; dolum hızlanır, memnuniyet artar.' },
  temizlik: { role: 'temizlik', name: 'Temizlik Personeli', baseSalary: 750, icon: '🧹', description: 'İstasyonun temizliğini korur.' },
  yikamaci: { role: 'yikamaci', name: 'Oto Yıkama Personeli', baseSalary: 850, icon: '🚿', description: 'Manuel oto yıkamanın çalışması için gereklidir.' },
  yonetici: { role: 'yonetici', name: 'Yönetici', baseSalary: 2000, icon: '💼', description: 'Tüm personeli %15 verimli yapar, otomatik yakıt siparişini açar.' },
};
export const HIRING_FEE_DAYS = 1; // one day of salary paid as hiring fee

export const ELECTRICITY = {
  perPumpHour: 6,
  marketHourPerLevel: 14,
  washHour: 28,
  serviceHour: 22,
  nightLightingHour: 40,
  pricePerKwh: 1,
};
export const MAINTENANCE_PER_DAY = {
  base: 900,
  perPump: 150,
  perMarketLevel: 250,
  wash: 500,
  service: 600,
  land: 300,
};

export const LOAN = { maxPrincipal: 400_000, dailyRate: 0.004, step: 50_000 };
export const BANKRUPTCY_DAYS = 3;

export interface WeatherConfig {
  id: WeatherKind;
  name: string;
  icon: string;
  traffic: number;
  minHours: number;
  maxHours: number;
}
export const WEATHER: Record<WeatherKind, WeatherConfig> = {
  gunesli: { id: 'gunesli', name: 'Güneşli', icon: '☀️', traffic: 1.05, minHours: 4, maxHours: 12 },
  bulutlu: { id: 'bulutlu', name: 'Bulutlu', icon: '⛅', traffic: 1.0, minHours: 3, maxHours: 8 },
  yagmurlu: { id: 'yagmurlu', name: 'Yağmurlu', icon: '🌧️', traffic: 0.82, minHours: 2, maxHours: 6 },
  sisli: { id: 'sisli', name: 'Sisli', icon: '🌫️', traffic: 0.9, minHours: 2, maxHours: 4 },
};
export const WEATHER_TRANSITIONS: Record<WeatherKind, Record<WeatherKind, number>> = {
  gunesli: { gunesli: 0.35, bulutlu: 0.45, yagmurlu: 0.1, sisli: 0.1 },
  bulutlu: { gunesli: 0.4, bulutlu: 0.2, yagmurlu: 0.3, sisli: 0.1 },
  yagmurlu: { gunesli: 0.15, bulutlu: 0.55, yagmurlu: 0.25, sisli: 0.05 },
  sisli: { gunesli: 0.5, bulutlu: 0.4, yagmurlu: 0.1, sisli: 0 },
};

export const XP_LEVEL_BASE = 60;
export const XP_LEVEL_GROWTH = 1.55;
