// Pure derived values computed from GameState. No side effects.

import {
  FUELS,
  HOURLY_TRAFFIC,
  MARKET_ITEMS,
  MARKET_LEVELS,
  MINUTES_PER_DAY,
  PRICE_ELASTICITY,
  BASE_CUSTOMERS_PER_HOUR,
  PUMP_FLOW_BASE,
  PUMP_FLOW_FAST,
  STAFF_ROLES_CONFIG,
  WEATHER,
  XP_LEVEL_BASE,
  XP_LEVEL_GROWTH,
  ELECTRICITY,
  MAINTENANCE_PER_DAY,
} from './config/balance';
import { UPGRADE_MAP, type UpgradeMods } from './config/content';
import { isSeaside, regionOf } from './config/regions';
import type { FuelType, GameState, MarketItemId, StaffMember, StaffRole, UpgradeId } from './types';
import { rivalPressure } from './config/rivals';

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

// ---------- time ----------
export const dayOf = (time: number) => Math.floor(time / MINUTES_PER_DAY) + 1;
export const minuteOfDay = (time: number) => ((time % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
export const hourOf = (time: number) => Math.floor(minuteOfDay(time) / 60);
export const isNight = (time: number) => {
  const h = minuteOfDay(time) / 60;
  return h < 6.25 || h >= 19.75;
};
export const formatClock = (time: number) => {
  const m = minuteOfDay(time);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
};
export const weekdayName = (time: number) =>
  ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'][(dayOf(time) - 1) % 7];

// ---------- level ----------
export function xpForLevel(level: number): number {
  // total xp required to reach `level` (level 1 = 0)
  let total = 0;
  for (let l = 1; l < level; l++) total += Math.round(XP_LEVEL_BASE * Math.pow(XP_LEVEL_GROWTH, l - 1));
  return total;
}
export function levelOf(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1) && level < 50) level++;
  return level;
}

// ---------- facilities ----------
export const has = (s: GameState, id: UpgradeId) => !!s.upgrades[id];

/** Combined numeric effects of every owned upgrade (cached per upgrades object). */
type Mods = Required<UpgradeMods>;
const MULT_KEYS = ['traffic', 'heavy', 'electricity', 'maintenance', 'marketSales', 'washDemand', 'serviceDemand', 'wholesale', 'fuelPremium'] as const;
const modsCache = new WeakMap<object, Mods>();
export function mods(s: GameState): Mods {
  let m = modsCache.get(s.upgrades);
  if (m) return m;
  m = { traffic: 1, heavy: 1, satisfaction: 0, cleanPerHour: 0, reputationPerHour: 0, electricity: 1, electricityAdd: 0, maintenance: 1, marketSales: 1, washDemand: 1, serviceDemand: 1, passive: 0, morale: 0, overhead: 0, flow: 0, wholesale: 1, fuelPremium: 1 };
  for (const id of Object.keys(s.upgrades) as UpgradeId[]) {
    const u = UPGRADE_MAP[id];
    if (!s.upgrades[id] || !u?.mods) continue;
    for (const [k, v] of Object.entries(u.mods) as [keyof Mods, number][]) {
      if ((MULT_KEYS as readonly string[]).includes(k)) m[k] *= v;
      else m[k] += v;
    }
  }
  modsCache.set(s.upgrades, m);
  return m;
}
export const pumpIslands = (s: GameState) => 1 + (has(s, 'pump_island_2') ? 1 : 0) + (has(s, 'pump_island_3') ? 1 : 0);
export const pumpCount = (s: GameState) => pumpIslands(s) * 2;
export const pumpFlow = (s: GameState) => (has(s, 'fast_pumps') ? PUMP_FLOW_FAST : PUMP_FLOW_BASE) + mods(s).flow;
export const marketLevel = (s: GameState) =>
  has(s, 'market_4') ? 4 : has(s, 'market_3') ? 3 : has(s, 'market_2') ? 2 : 1;
export const marketLevelInfo = (s: GameState) => MARKET_LEVELS[marketLevel(s) - 1];
export const fuelEnabled = (s: GameState, f: FuelType) => f !== 'lpg' || has(s, 'lpg_unit');
export const tankMultiplier = (s: GameState) => (has(s, 'tanks_3') ? 3.5 : has(s, 'tanks_2') ? 2 : 1);
export const tankCapacity = (s: GameState, f: FuelType) => FUELS[f].baseCapacity * tankMultiplier(s);
export const marketCapacity = (s: GameState, id: MarketItemId) =>
  Math.round(MARKET_ITEMS[id].baseCapacity * marketLevelInfo(s).capacityMul);
export const marketItemEnabled = (s: GameState, id: MarketItemId) => marketLevel(s) >= MARKET_ITEMS[id].minLevel;
export const washOpen = (s: GameState) =>
  has(s, 'car_wash') && (has(s, 'car_wash_auto') || staffOf(s, 'yikamaci').length > 0);
export const serviceOpen = (s: GameState) => has(s, 'service');
export const pendingLiters = (s: GameState, f: FuelType) =>
  s.orders.filter((o) => o.fuel === f).reduce((a, o) => a + o.liters, 0);

export function upgradeAvailability(s: GameState, id: UpgradeId): { ok: boolean; reason?: string } {
  const u = UPGRADE_MAP[id];
  if (has(s, id)) return { ok: false, reason: 'Satın alındı' };
  if (u.seaside && !isSeaside(regionOf(s.regionId))) return { ok: false, reason: 'Sadece deniz kenarında' };
  const lvl = levelOf(s.xp);
  if (lvl < u.level && !s.cheats?.unlockAll) return { ok: false, reason: `Seviye ${u.level} gerekli` };
  const missing = u.requires.filter((r) => !has(s, r));
  if (missing.length) return { ok: false, reason: `Gerekli: ${missing.map((m) => UPGRADE_MAP[m].name).join(', ')}` };
  if (s.money < u.cost) return { ok: false, reason: 'Yetersiz bakiye' };
  return { ok: true };
}

// ---------- staff ----------
export const staffOf = (s: GameState, role: StaffRole) => s.staff.filter((m) => m.role === role);
export function managerBonus(s: GameState): number {
  const managers = staffOf(s, 'yonetici');
  if (!managers.length) return 1;
  const best = Math.max(...managers.map((m) => memberEfficiencyRaw(m)));
  return 1 + 0.15 * best;
}
export function memberEfficiencyRaw(m: StaffMember): number {
  return m.skill * (0.6 + 0.4 * (m.morale / 100));
}
export function memberEfficiency(s: GameState, m: StaffMember): number {
  return clamp(memberEfficiencyRaw(m) * (m.role === 'yonetici' ? 1 : managerBonus(s)), 0, 1.3);
}
/** Sum of efficiencies of a role. */
export function rolePower(s: GameState, role: StaffRole): number {
  return staffOf(s, role).reduce((a, m) => a + memberEfficiency(s, m), 0);
}
export const dailySalaries = (s: GameState) => s.staff.reduce((a, m) => a + m.salary, 0);
export const marketWage = (role: StaffRole, skill: number) =>
  Math.round((STAFF_ROLES_CONFIG[role].baseSalary * (0.7 + 0.5 * skill)) / 10) * 10;

/** Attendant coverage 0..1 — each attendant serves 2 pumps. */
export const attendantCoverage = (s: GameState) => clamp(rolePower(s, 'pompaci') * 2 / pumpCount(s), 0, 1);

/** Game minutes spent at the pump excluding pure liters flow. */
export function pumpOverheadMinutes(s: GameState): number {
  const cov = attendantCoverage(s);
  const setup = 2.0 - 1.3 * cov; // self-service is slower
  const cashier = rolePower(s, 'kasiyer');
  const pay = cov > 0.5 ? 0.6 : 2.2 / (1 + cashier * 1.2);
  return Math.max(0.4, setup + pay + mods(s).overhead);
}

// ---------- demand ----------
export function priceFactor(ours: number, competitor: number): number {
  return clamp(Math.exp(-PRICE_ELASTICITY * (ours / competitor - 1)), 0.05, 2.2);
}
/** Weighted price attractiveness of enabled fuels. */
export function fuelPriceFactor(s: GameState): number {
  let sum = 0;
  let w = 0;
  for (const f of ['benzin', 'motorin', 'lpg'] as FuelType[]) {
    if (!fuelEnabled(s, f)) continue;
    const weight = f === 'lpg' ? 0.2 : 1;
    sum += priceFactor(s.fuels[f].sellPrice, s.fuels[f].competitor) * weight;
    w += weight;
  }
  return w ? sum / w : 1;
}

export function trafficMultiplier(s: GameState): number {
  let m = WEATHER[s.weather].traffic * (regionOf(s.regionId).traffic ?? 1);
  if (has(s, 'sign_pylon')) m *= 1.15;
  m *= 0.55 + s.reputation / 100 * 0.9; // rep 50 -> 1.0
  m *= 1 + (marketLevel(s) - 1) * 0.06;
  if (has(s, 'car_wash')) m *= 1.04;
  if (isNight(s.time) && has(s, 'canopy_led')) m *= 1.2;
  // competitor stations on the same road take their share
  if (s.rivals) m *= 1 - rivalPressure(s, s.regionId);
  return m * mods(s).traffic;
}

/** Expected entering fuel customers per game hour right now. */
export function customersPerHour(s: GameState): number {
  const traffic = HOURLY_TRAFFIC[hourOf(s.time)];
  const growth = 1 + Math.min(1.6, (levelOf(s.xp) - 1) * 0.1);
  return BASE_CUSTOMERS_PER_HOUR * traffic * trafficMultiplier(s) * fuelPriceFactor(s) * growth;
}

// ---------- satisfaction ----------
export interface SatisfactionInput {
  waitMinutes: number;
  priceRatio: number; // ours / competitor
  attendantCoverage: number;
  cleanliness: number;
  decor: boolean;
  /** flat bonus from comfort upgrades */
  bonus?: number;
}
export function customerSatisfaction(i: SatisfactionInput): number {
  let v = 78;
  v -= Math.max(0, i.waitMinutes - 5) * 1.5; // waiting > 5 min hurts
  v -= (i.priceRatio - 1) * 160; // 5% more expensive -> -8
  v += i.attendantCoverage * 10;
  v += (i.cleanliness - 60) * 0.2;
  if (i.decor) v += 5;
  v += i.bonus ?? 0;
  return clamp(v, 0, 100);
}

// ---------- costs ----------
export function electricityPerHour(s: GameState): number {
  let kwh = pumpCount(s) * ELECTRICITY.perPumpHour + marketLevel(s) * ELECTRICITY.marketHourPerLevel;
  if (has(s, 'car_wash')) kwh += ELECTRICITY.washHour;
  if (has(s, 'service')) kwh += ELECTRICITY.serviceHour;
  if (isNight(s.time)) kwh += ELECTRICITY.nightLightingHour * (has(s, 'canopy_led') ? 0.7 : 1) * pumpIslands(s) * 0.7;
  let mul = 1;
  if (has(s, 'canopy_led')) mul *= 0.85;
  if (has(s, 'solar')) mul *= 0.6;
  kwh += mods(s).electricityAdd;
  mul *= mods(s).electricity;
  return kwh * mul * 4.2; // TL per kWh
}

export function maintenancePerDay(s: GameState): number {
  let m = MAINTENANCE_PER_DAY.base + pumpCount(s) * MAINTENANCE_PER_DAY.perPump + marketLevel(s) * MAINTENANCE_PER_DAY.perMarketLevel;
  if (has(s, 'car_wash')) m += MAINTENANCE_PER_DAY.wash;
  if (has(s, 'service')) m += MAINTENANCE_PER_DAY.service;
  m += (['land_north', 'land_west', 'land_east'] as UpgradeId[]).filter((l) => has(s, l)).length * MAINTENANCE_PER_DAY.land;
  return Math.round(m * mods(s).maintenance);
}

export const sumRecord = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
