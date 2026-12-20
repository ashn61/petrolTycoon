import { FUELS, MARKET_ITEMS, MARKET_ITEM_IDS, SAVE_VERSION, SERVICE_BASE_PRICE, START_MONEY, START_TIME, WASH_BASE_PRICE } from './config/balance';
import type { CompanyState, DayLedger, FuelType, MarketItemId, MarketItemState, RegionId, StationState } from './types';
import { regionOf } from './config/regions';
import { CENTER_SLOT, DEFAULT_DISTRICT, DISTRICT_MAP, defaultOwners, districtLabel, plotsByCentrality, slotId } from './world/turkey';
import { CHAINS } from './config/chains';
import { generateCandidates } from './systems/staff';
import { createRivals } from './config/rivals';

export function emptyLedger(day: number): DayLedger {
  return {
    day,
    income: { fuel: 0, market: 0, wash: 0, service: 0, truckPark: 0, quest: 0, other: 0 },
    expense: { fuelPurchase: 0, goodsPurchase: 0, salaries: 0, electricity: 0, maintenance: 0, investment: 0, interest: 0, hiring: 0 },
    customers: 0,
    lostCustomers: 0,
    litersSold: { benzin: 0, motorin: 0, lpg: 0 },
    satisfactionSum: 0,
    satisfactionCount: 0,
    washes: 0,
    services: 0,
    marketSales: 0,
  };
}

export function createStation(regionId: RegionId, stationId: string, stationName: string, day: number, starterStock = true): StationState {
  const fuels = {} as StationState['fuels'];
  const region = regionOf(regionId);
  for (const f of Object.keys(FUELS) as FuelType[]) {
    const c = FUELS[f];
    fuels[f] = {
      stock: starterStock ? c.startStock : f === 'lpg' ? 0 : 2000,
      sellPrice: +(c.baseSell * region.competitor).toFixed(2),
      wholesale: c.baseWholesale,
      competitor: +(c.baseSell * 1.005 * region.competitor).toFixed(2),
    };
  }
  const market = {} as Record<MarketItemId, MarketItemState>;
  for (const id of MARKET_ITEM_IDS) {
    const c = MARKET_ITEMS[id];
    market[id] = { stock: c.minLevel === 1 ? Math.round(c.baseCapacity * 0.6) : 0, sellPrice: c.baseSell };
  }
  return {
    stationId,
    stationName,
    regionId,
    reputation: 45,
    cleanliness: 70,
    satisfaction: 70,
    fuels,
    market,
    washPrice: WASH_BASE_PRICE,
    servicePrice: SERVICE_BASE_PRICE,
    upgrades: {},
    staff: [],
    orders: [],
    autoOrder: false,
    dayCustomers: 0,
    dayRevenue: 0,
    openedDay: day,
  };
}

/**
 * Picks the start plot in a district: the most central free plot. If every plot already has
 * a station, the player still gets one: the most central competitor hands its station over.
 */
export function startPlot(district: number): { index: number; from: string | null } {
  const owners = defaultOwners(district);
  const order = plotsByCentrality();
  const free = order.find((i) => !owners[i]);
  if (free != null) return { index: free, from: null };
  const indep = order.find((i) => CHAINS.find((c) => c.id === owners[i])?.independent);
  const index = indep ?? CENTER_SLOT;
  return { index, from: owners[index] };
}

export function createInitialCompany(companyName = 'Yolüstü Petrol', district = DEFAULT_DISTRICT, setupDone = true): CompanyState {
  if (!DISTRICT_MAP.has(district)) district = DEFAULT_DISTRICT;
  const start = startPlot(district);
  const slot = slotId(district, start.index);
  const first = createStation(slot, `st-${slot}`, companyName, 1);
  const owners = [...defaultOwners(district)];
  owners[start.index] = null;
  const chain = CHAINS.find((c) => c.id === start.from);
  const welcome = chain
    ? `🔑 ${districtLabel(district)} ilçesinde boş istasyon arsası kalmamıştı. ${chain.independent ? 'Bir bağımsız işletmeci' : chain.name} buradaki istasyonunu başlangıç için sana devretti!`
    : `⛽ ${districtLabel(district)} — ${regionOf(slot).name} istasyonun hazır. Bol kazançlar!`;
  return {
    version: SAVE_VERSION,
    companyName,
    money: START_MONEY,
    time: START_TIME,
    speed: setupDone ? 1 : 0,
    xp: 0,
    candidates: generateCandidates(1),
    candidatesDay: 1,
    loan: { principal: 0, dailyRate: 0.004 },
    weather: 'gunesli',
    weatherUntil: START_TIME + 6 * 60,
    rainedToday: false,
    today: emptyLedger(1),
    history: [],
    quests: { index: 0, completed: [] },
    stats: {
      totalCustomers: 0,
      totalRevenue: 0,
      totalLiters: 0,
      totalWashes: 0,
      totalServices: 0,
      totalMarketSales: 0,
      fuelOrders: 0,
      hires: 0,
      bestDayRevenue: 0,
    },
    notifications: [{ id: 'welcome', text: welcome, kind: chain ? 'warning' : 'success', time: START_TIME }],
    negativeDays: 0,
    gameOver: false,
    lastWeeklyReportDay: 0,
    stationCount: 1,
    rivals: createRivals(),
    rivalNews: [],
    standing: { rank: 1, total: CHAINS.filter((c) => !c.independent).length + 1, share: 0 },
    tutorialDone: false,
    districts: { [district]: owners },
    homeDistrict: district,
    setupDone,
    stations: [first],
    activeStation: first.stationId,
  };
}
