import { FUELS, MARKET_ITEMS, MARKET_ITEM_IDS, SAVE_VERSION, SERVICE_BASE_PRICE, START_MONEY, START_TIME, WASH_BASE_PRICE } from './config/balance';
import type { CompanyState, DayLedger, FuelType, MarketItemId, MarketItemState, RegionId, StationState } from './types';
import { REGION_MAP } from './config/regions';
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
  const region = REGION_MAP[regionId];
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

export function createInitialCompany(companyName = 'Yolüstü Petrol'): CompanyState {
  const first = createStation('merkez', 'st-merkez', companyName, 1);
  return {
    version: SAVE_VERSION,
    companyName,
    money: START_MONEY,
    time: START_TIME,
    speed: 1,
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
    notifications: [],
    negativeDays: 0,
    gameOver: false,
    lastWeeklyReportDay: 0,
    stationCount: 1,
    rivals: createRivals(),
    rivalNews: [],
    standing: { rank: 1, total: 4, share: 0.25 },
    tutorialDone: false,
    stations: [first],
    activeStation: first.stationId,
  };
}
