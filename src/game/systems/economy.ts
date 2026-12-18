// Player-driven economy actions and customer transactions.
// All functions are pure: (state, args) => result.

import { FUELS, LOAN, MARKET_ITEMS, MARKET_RESTOCK_FEE, SERVICE_COST_PER, VEHICLE_KINDS, WASH_COST_PER } from '../config/balance';
import { SUPPLIERS, UPGRADE_MAP } from '../config/content';
import { mods,
  attendantCoverage,
  clamp,
  customerSatisfaction,
  fuelEnabled,
  has,
  marketCapacity,
  marketItemEnabled,
  marketLevelInfo,
  pendingLiters,
  priceFactor,
  rolePower,
  tankCapacity,
  upgradeAvailability,
} from '../derived';
import type { FuelType, GameState, MarketItemId, UpgradeId, VehicleKind } from '../types';
import { addExpense, addIncome, addXp, notify, uid, type ActionResult } from './common';
import { MARKET_ITEM_IDS } from '../config/balance';
import { REGION_MAP } from '../config/regions';

// ---------------- pricing ----------------
export function setFuelPrice(s: GameState, fuel: FuelType, price: number): ActionResult {
  if (!Number.isFinite(price)) return { ok: false, error: 'Geçersiz fiyat' };
  const p = +clamp(price, FUELS[fuel].baseWholesale * 0.8, FUELS[fuel].baseWholesale * 1.6).toFixed(2);
  return { ok: true, state: { ...s, fuels: { ...s.fuels, [fuel]: { ...s.fuels[fuel], sellPrice: p } } } };
}

export function setMarketPrice(s: GameState, id: MarketItemId, price: number): ActionResult {
  if (!Number.isFinite(price)) return { ok: false, error: 'Geçersiz fiyat' };
  const c = MARKET_ITEMS[id];
  const p = Math.round(clamp(price, c.unitCost * 0.8, c.baseSell * 3));
  return { ok: true, state: { ...s, market: { ...s.market, [id]: { ...s.market[id], sellPrice: p } } } };
}

export function setServicePrice(s: GameState, kind: 'wash' | 'service', price: number): ActionResult {
  if (!Number.isFinite(price)) return { ok: false, error: 'Geçersiz fiyat' };
  const p = Math.round(clamp(price, 50, 3000));
  return { ok: true, state: kind === 'wash' ? { ...s, washPrice: p } : { ...s, servicePrice: p } };
}

// ---------------- fuel orders ----------------
export function supplierPrice(s: GameState, fuel: FuelType, supplierId: string): number {
  const sup = SUPPLIERS.find((x) => x.id === supplierId);
  return +(s.fuels[fuel].wholesale * (sup?.priceMul ?? 1) * mods(s).wholesale).toFixed(2);
}

export function maxOrderable(s: GameState, fuel: FuelType): number {
  return Math.max(0, Math.floor(tankCapacity(s, fuel) - s.fuels[fuel].stock - pendingLiters(s, fuel)));
}

export function orderFuel(s: GameState, fuel: FuelType, liters: number, supplierId: string): ActionResult {
  const sup = SUPPLIERS.find((x) => x.id === supplierId);
  if (!sup) return { ok: false, error: 'Tedarikçi bulunamadı' };
  if (!fuelEnabled(s, fuel)) return { ok: false, error: 'Bu yakıt türü için ünite yok' };
  liters = Math.floor(liters);
  if (liters < sup.minLiters) return { ok: false, error: `Minimum sipariş ${sup.minLiters.toLocaleString('tr-TR')} L` };
  if (liters > maxOrderable(s, fuel)) return { ok: false, error: 'Tank kapasitesi yetersiz' };
  const cost = Math.round(liters * supplierPrice(s, fuel, supplierId));
  if (cost > s.money) return { ok: false, error: 'Bakiye yetersiz' };
  let next: GameState = {
    ...s,
    orders: [
      ...s.orders,
      { id: uid(), fuel, liters, supplierId, cost, arrivalTime: s.time + sup.deliveryHours * 60, dispatched: false },
    ],
    stats: { ...s.stats, fuelOrders: s.stats.fuelOrders + 1 },
  };
  next = addExpense(next, 'fuelPurchase', cost);
  next = notify(next, `${liters.toLocaleString('tr-TR')} L ${FUELS[fuel].name} sipariş edildi (${sup.name})`, 'info');
  return { ok: true, state: next };
}

/** Called when the tanker unloads. */
export function deliverOrder(s: GameState, orderId: string): GameState {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o) return s;
  const cap = tankCapacity(s, o.fuel);
  const stock = Math.min(cap, s.fuels[o.fuel].stock + o.liters);
  let next: GameState = {
    ...s,
    orders: s.orders.filter((x) => x.id !== orderId),
    fuels: { ...s.fuels, [o.fuel]: { ...s.fuels[o.fuel], stock } },
  };
  next = notify(next, `🚚 ${o.liters.toLocaleString('tr-TR')} L ${FUELS[o.fuel].name} teslim alındı`, 'success');
  return next;
}

/** Manager-driven automatic reordering with the balanced supplier. */
export function autoOrderCheck(s: GameState): GameState {
  if (!s.autoOrder || !s.staff.some((m) => m.role === 'yonetici')) return s;
  let next = s;
  for (const f of ['benzin', 'motorin', 'lpg'] as FuelType[]) {
    if (!fuelEnabled(next, f)) continue;
    const cap = tankCapacity(next, f);
    const projected = next.fuels[f].stock + pendingLiters(next, f);
    if (projected < cap * 0.3) {
      const liters = Math.floor((cap * 0.85 - projected) / 100) * 100;
      const res = orderFuel(next, f, liters, 'marmara');
      if (res.ok) next = res.state;
    }
  }
  return next;
}

// ---------------- market ----------------
export function restockCost(s: GameState, id: MarketItemId): { units: number; cost: number } {
  const units = Math.max(0, marketCapacity(s, id) - s.market[id].stock);
  return { units, cost: units * MARKET_ITEMS[id].unitCost };
}

export function restockMarket(s: GameState, ids: MarketItemId[]): ActionResult {
  const valid = ids.filter((id) => marketItemEnabled(s, id) && restockCost(s, id).units > 0);
  if (!valid.length) return { ok: false, error: 'Raflar zaten dolu' };
  const total = valid.reduce((a, id) => a + restockCost(s, id).cost, 0) + MARKET_RESTOCK_FEE;
  if (total > s.money) return { ok: false, error: 'Bakiye yetersiz' };
  const market = { ...s.market };
  for (const id of valid) market[id] = { ...market[id], stock: marketCapacity(s, id) };
  let next: GameState = { ...s, market };
  next = addExpense(next, 'goodsPurchase', total);
  next = notify(next, `Market stoku yenilendi (${Math.round(total).toLocaleString('tr-TR')} TL)`, 'info');
  return { ok: true, state: next };
}

// ---------------- upgrades ----------------
export function buyUpgrade(s: GameState, id: UpgradeId): ActionResult {
  const av = upgradeAvailability(s, id);
  if (!av.ok) return { ok: false, error: av.reason ?? 'Satın alınamaz' };
  const u = UPGRADE_MAP[id];
  let next: GameState = { ...s, upgrades: { ...s.upgrades, [id]: true } };
  next = addExpense(next, 'investment', u.cost);
  next = addXp(next, Math.round(u.cost / 2500));
  if (id === 'decor') next = { ...next, reputation: clamp(next.reputation + 5, 0, 100) };
  if (id === 'market_4') next = { ...next, reputation: clamp(next.reputation + 5, 0, 100) };
  next = notify(next, `✅ ${u.name} tamamlandı`, 'success');
  if (id === 'car_wash' && !next.staff.some((m) => m.role === 'yikamaci'))
    next = notify(next, 'Oto yıkamanın çalışması için bir yıkama personeli işe al.', 'warning');
  return { ok: true, state: next };
}

// ---------------- finance ----------------
export function takeLoan(s: GameState, amount: number): ActionResult {
  if (amount <= 0) return { ok: false, error: 'Geçersiz tutar' };
  if (s.loan.principal + amount > LOAN.maxPrincipal) return { ok: false, error: 'Kredi limiti aşıldı' };
  let next: GameState = { ...s, money: s.money + amount, loan: { ...s.loan, principal: s.loan.principal + amount } };
  next = notify(next, `${amount.toLocaleString('tr-TR')} TL kredi kullanıldı`, 'info');
  return { ok: true, state: next };
}

export function repayLoan(s: GameState, amount: number): ActionResult {
  const pay = Math.min(amount, s.loan.principal);
  if (pay <= 0) return { ok: false, error: 'Ödenecek kredi yok' };
  if (pay > s.money) return { ok: false, error: 'Bakiye yetersiz' };
  return { ok: true, state: { ...s, money: s.money - pay, loan: { ...s.loan, principal: s.loan.principal - pay } } };
}

// ---------------- customer transactions (called by the world sim) ----------------
export interface FuelSaleResult {
  state: GameState;
  liters: number;
  amount: number;
  satisfaction: number;
}

/** How many liters can actually be sold given stock. */
export function availableLiters(s: GameState, fuel: FuelType, wanted: number) {
  if (!fuelEnabled(s, fuel)) return 0;
  return Math.max(0, Math.min(wanted, Math.floor(s.fuels[fuel].stock)));
}

export function completeFuelSale(
  s: GameState,
  fuel: FuelType,
  liters: number,
  waitMinutes: number,
  kind: VehicleKind,
): FuelSaleResult {
  const price = s.fuels[fuel].sellPrice;
  const amount = Math.round(liters * price * mods(s).fuelPremium * 100) / 100;
  const satisfaction = customerSatisfaction({
    waitMinutes,
    priceRatio: price / s.fuels[fuel].competitor,
    attendantCoverage: attendantCoverage(s),
    cleanliness: s.cleanliness,
    decor: has(s, 'decor'),
    bonus: mods(s).satisfaction,
  });
  let next: GameState = {
    ...s,
    fuels: { ...s.fuels, [fuel]: { ...s.fuels[fuel], stock: s.fuels[fuel].stock - liters } },
    today: {
      ...s.today,
      customers: s.today.customers + 1,
      litersSold: { ...s.today.litersSold, [fuel]: s.today.litersSold[fuel] + liters },
      satisfactionSum: s.today.satisfactionSum + satisfaction,
      satisfactionCount: s.today.satisfactionCount + 1,
    },
    stats: { ...s.stats, totalCustomers: s.stats.totalCustomers + 1, totalLiters: s.stats.totalLiters + liters },
    dayCustomers: s.dayCustomers + 1,
    satisfaction: s.satisfaction * 0.96 + satisfaction * 0.04,
    cleanliness: clamp(s.cleanliness - 0.22, 0, 100),
  };
  next = addIncome(next, 'fuel', amount);
  next = addXp(next, VEHICLE_KINDS[kind].xp);
  if (next.fuels[fuel].stock < tankCapacity(next, fuel) * 0.15 && s.fuels[fuel].stock >= tankCapacity(s, fuel) * 0.15)
    next = notify(next, `⚠️ ${FUELS[fuel].name} stoğu %15’in altına düştü!`, 'warning');
  return { state: next, liters, amount, satisfaction };
}

/** Record a customer who left without service. */
export function loseCustomer(s: GameState, reason: string, silent = false): GameState {
  let next: GameState = {
    ...s,
    today: { ...s.today, lostCustomers: s.today.lostCustomers + 1 },
    satisfaction: s.satisfaction * 0.985 + 20 * 0.015,
  };
  if (!silent && Math.random() < 0.25) next = notify(next, `Müşteri kaybedildi: ${reason}`, 'warning');
  return next;
}

/** A customer visits the market. Returns basket total (0 if nothing bought). */
export function marketVisit(s: GameState, kind: VehicleKind): { state: GameState; total: number } {
  const lvl = marketLevelInfo(s);
  const cashier = rolePower(s, 'kasiyer');
  const conv = lvl.conversion * (cashier > 0 ? 1 : 0.55) * (0.7 + s.cleanliness / 230) * (REGION_MAP[s.regionId]?.shopping ?? 1) * mods(s).marketSales;
  const persons = kind === 'bus' ? 4 + Math.floor(Math.random() * 8) : 1;
  const market = { ...s.market };
  let total = 0;
  let profitCost = 0;
  let units = 0;
  for (let p = 0; p < persons; p++) {
    for (const id of MARKET_ITEM_IDS) {
      if (!marketItemEnabled(s, id)) continue;
      const item = market[id];
      if (item.stock <= 0) continue;
      const c = MARKET_ITEMS[id];
      const pf = priceFactor(item.sellPrice, c.baseSell) ** 0.6; // goods are less elastic
      const chance = 0.32 * c.popularity * conv * pf;
      if (Math.random() < chance) {
        const qty = Math.min(item.stock, 1 + (Math.random() < 0.3 ? 1 : 0));
        market[id] = { ...item, stock: item.stock - qty };
        total += qty * item.sellPrice;
        profitCost += qty * c.unitCost;
        units += qty;
      }
    }
  }
  if (total <= 0) return { state: s, total: 0 };
  let next: GameState = {
    ...s,
    market,
    today: { ...s.today, marketSales: s.today.marketSales + units },
    stats: { ...s.stats, totalMarketSales: s.stats.totalMarketSales + units },
    cleanliness: clamp(s.cleanliness - 0.08 * persons, 0, 100),
  };
  next = addIncome(next, 'market', total);
  void profitCost;
  return { state: next, total };
}

export function completeWash(s: GameState): GameState {
  let next: GameState = {
    ...s,
    today: { ...s.today, washes: s.today.washes + 1 },
    stats: { ...s.stats, totalWashes: s.stats.totalWashes + 1 },
  };
  next = addIncome(next, 'wash', s.washPrice);
  next = addExpense(next, 'goodsPurchase', WASH_COST_PER);
  return addXp(next, 1);
}

export function completeService(s: GameState): GameState {
  let next: GameState = {
    ...s,
    today: { ...s.today, services: s.today.services + 1, customers: s.today.customers + 1 },
    stats: { ...s.stats, totalServices: s.stats.totalServices + 1, totalCustomers: s.stats.totalCustomers + 1 },
    dayCustomers: s.dayCustomers + 1,
  };
  next = addIncome(next, 'service', s.servicePrice);
  next = addExpense(next, 'goodsPurchase', SERVICE_COST_PER);
  return addXp(next, 2);
}

/** Probability that a fueling customer also wants a wash given current price. */
export function washDemandMultiplier(s: GameState): number {
  return priceFactor(s.washPrice, 250) ** 0.8 * (s.rainedToday ? 1.6 : 1) * mods(s).washDemand;
}
export function serviceDemandMultiplier(s: GameState): number {
  return priceFactor(s.servicePrice, 650) ** 0.7 * mods(s).serviceDemand;
}
