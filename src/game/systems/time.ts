// Clock-driven systems: hourly costs, daily settlement, weather, quests.

import { BANKRUPTCY_DAYS, FUELS, MINUTES_PER_DAY, TRUCK_PARK_PER_HOUR, WEATHER, WEATHER_TRANSITIONS } from '../config/balance';
import { QUESTS } from '../config/content';
import { mods,
  clamp,
  dailySalaries,
  dayOf,
  electricityPerHour,
  has,
  hourOf,
  maintenancePerDay,
  rolePower,
  sumRecord,
} from '../derived';
import { emptyLedger } from '../initialState';
import type { CompanyState, DayLedger, FuelType, GameState, WeatherKind } from '../types';
import { REGION_MAP } from '../config/regions';
import { applyTo, questView } from '../lens';
import { addExpense, addIncome, addXp, notify } from './common';
import { autoOrderCheck } from './economy';
import { rivalsDaily } from './rivals';
import { rivalPrice } from '../config/rivals';
import { generateCandidates, updateMoraleHourly } from './staff';

export function rollWeather(s: CompanyState): CompanyState {
  if (s.time < s.weatherUntil) return s;
  const probs = WEATHER_TRANSITIONS[s.weather];
  let r = Math.random();
  let next: WeatherKind = s.weather;
  for (const [k, p] of Object.entries(probs) as [WeatherKind, number][]) {
    if ((r -= p) <= 0) {
      next = k;
      break;
    }
  }
  // fog only in early morning / night
  const h = hourOf(s.time);
  if (next === 'sisli' && h > 10 && h < 20) next = 'bulutlu';
  const w = WEATHER[next];
  const dur = (w.minHours + Math.random() * (w.maxHours - w.minHours)) * 60;
  return { ...s, weather: next, weatherUntil: s.time + dur, rainedToday: s.rainedToday || next === 'yagmurlu' };
}

/** Hourly systems of one station. */
export function stationHourly(v: GameState): GameState {
  let next = v;
  next = addExpense(next, 'electricity', Math.round(electricityPerHour(next)));
  if (has(next, 'truck_park')) next = addIncome(next, 'truckPark', Math.round(TRUCK_PARK_PER_HOUR * (0.6 + Math.random() * 0.8)));

  // cleaning: cleaners restore; without cleaners slow natural decay already applied per customer
  const cleaners = rolePower(next, 'temizlik');
  const ownerCleaning = next.stationCount > 1 ? 0.5 : 0.9; // the owner can't sweep everywhere
  const md = mods(next);
  if (md.passive > 0) next = addIncome(next, 'other', Math.round(md.passive * (0.75 + Math.random() * 0.5)));
  next = { ...next, cleanliness: clamp(next.cleanliness + ownerCleaning + cleaners * 9 + md.cleanPerHour - (next.weather === 'yagmurlu' ? 1.5 : 0), 0, 100) };

  // reputation slowly follows satisfaction
  next = { ...next, reputation: clamp(next.reputation + (next.satisfaction - next.reputation) * 0.02 + md.reputationPerHour, 0, 100) };

  const busy = Math.min(1, next.dayCustomers / Math.max(1, (hourOf(next.time) + 1) * 6));
  next = updateMoraleHourly(next, busy);
  next = autoOrderCheck(next);
  return next;
}

/** Runs once per game hour. */
export function hourlyTick(c: CompanyState): CompanyState {
  let next = rollWeather(c);
  for (const st of next.stations) next = applyTo(next, st.stationId, stationHourly);
  return checkQuests(next);
}

/** Fluctuate wholesale (company-wide market) and competitor prices (per region) each day. */
function marketPrices(c: CompanyState): CompanyState {
  const trend = (Math.random() - 0.47) * 0.04; // slight inflation bias
  const ref = c.stations[0].fuels;
  const wholesale = {} as Record<FuelType, number>;
  for (const f of Object.keys(ref) as FuelType[]) {
    const base = FUELS[f].baseWholesale;
    wholesale[f] = +clamp(ref[f].wholesale * (1 + trend + (Math.random() - 0.5) * 0.015), base * 0.85, base * 1.35).toFixed(2);
  }
  return {
    ...c,
    stations: c.stations.map((st) => {
      const fuels = { ...st.fuels };
      const mul = REGION_MAP[st.regionId]?.competitor ?? 1;
      for (const f of Object.keys(fuels) as FuelType[]) {
        let competitor = wholesale[f] * (1.1 + Math.random() * 0.05) * mul;
        // a rival chain next door sets the local price
        const rp = rivalPrice(c, st.regionId, wholesale[f]);
        if (rp != null) competitor = Math.max(wholesale[f] * 1.04, Math.min(competitor, rp));
        fuels[f] = { ...fuels[f], wholesale: wholesale[f], competitor: +competitor.toFixed(2) };
      }
      return { ...st, fuels };
    }),
  };
}

/** Daily costs of one station. */
function stationDaily(v: GameState): GameState {
  let next = addExpense(v, 'salaries', dailySalaries(v));
  next = addExpense(next, 'maintenance', maintenancePerDay(next));
  return { ...next, dayCustomers: 0, dayRevenue: 0 };
}

export interface DayEndResult {
  state: CompanyState;
  report: DayLedger;
  weekly: boolean;
}

/** Settles the finished day: salaries, maintenance, interest; archives ledger. */
export function endOfDay(c: CompanyState): DayEndResult {
  let next = c;
  for (const st of next.stations) next = applyTo(next, st.stationId, stationDaily);
  if (next.loan.principal > 0) {
    const interest = Math.round(next.loan.principal * next.loan.dailyRate);
    next = applyTo(next, next.activeStation, (v) => addExpense(v, 'interest', interest));
  }

  const report = next.today;
  const revenue = sumRecord(report.income) - report.income.quest;
  const finishedDay = report.day;
  const day = dayOf(next.time);

  next = {
    ...next,
    history: [...next.history, report].slice(-60),
    today: emptyLedger(day),
    rainedToday: next.weather === 'yagmurlu',
    stats: { ...next.stats, bestDayRevenue: Math.max(next.stats.bestDayRevenue, revenue) },
  };
  next = rivalsDaily(next);
  next = marketPrices(next);
  next = { ...next, candidates: generateCandidates(day), candidatesDay: day };

  const say = (text: string, kind: Parameters<typeof notify>[2]) => {
    next = applyTo(next, next.activeStation, (v) => notify(v, text, kind));
  };
  // bankruptcy tracking
  if (next.money < 0) {
    const nd = next.negativeDays + 1;
    next = { ...next, negativeDays: nd };
    if (nd >= BANKRUPTCY_DAYS) {
      next = { ...next, gameOver: true, speed: 0 };
      say('💥 İflas! Kasa 3 gündür ekside.', 'danger');
    } else {
      say(`⚠️ Kasa ekside! ${BANKRUPTCY_DAYS - nd} gün içinde düzeltmezsen iflas edeceksin. Finans menüsünden kredi alabilirsin.`, 'danger');
    }
  } else if (next.negativeDays) {
    next = { ...next, negativeDays: 0 };
  }

  const weekly = finishedDay % 7 === 0;
  if (weekly) next = { ...next, lastWeeklyReportDay: finishedDay };
  say(`📊 Gün ${finishedDay} kapandı. Ciro ${Math.round(revenue).toLocaleString('tr-TR')} TL`, 'info');
  return { state: next, report, weekly };
}

export function checkQuests(c: CompanyState): CompanyState {
  let next = c;
  // complete as many sequential quests as possible (progress uses all stations)
  for (let guard = 0; guard < QUESTS.length; guard++) {
    const q = QUESTS[next.quests.index];
    if (!q || q.progress(questView(next)) < 1) break;
    next = applyTo(next, next.activeStation, (v) => {
      let r: GameState = { ...v, quests: { index: v.quests.index + 1, completed: [...v.quests.completed, q.id] } };
      r = addIncome(r, 'quest', q.reward);
      r = addXp(r, q.xp);
      return notify(r, `🏆 Görev tamamlandı: ${q.title} (+${q.reward.toLocaleString('tr-TR')} TL)`, 'success');
    });
  }
  return next;
}

/**
 * Advances the clock by `minutes`, running hourly/daily systems at boundaries.
 * Returns finished day reports so the UI can show them.
 */
export function advanceClock(c: CompanyState, minutes: number): { state: CompanyState; dayReports: DayEndResult[] } {
  let next = c;
  const reports: DayEndResult[] = [];
  const target = c.time + minutes;
  let nextHour = Math.floor(next.time / 60) * 60 + 60;
  while (nextHour <= target) {
    next = { ...next, time: nextHour };
    if (nextHour % MINUTES_PER_DAY === 0) {
      const r = endOfDay(next);
      next = r.state;
      reports.push(r);
    }
    next = hourlyTick(next);
    nextHour += 60;
  }
  next = { ...next, time: target };
  return { state: next, dayReports: reports };
}
