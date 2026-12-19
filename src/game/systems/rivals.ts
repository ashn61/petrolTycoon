// Competitor chains: they earn money, race the player for land, run price campaigns,
// press on neighbouring stations, and can be bought out.

import { REGIONS, REGION_MAP } from '../config/regions';
import { UPGRADES } from '../config/content';
import { MAX_RIVAL_STATIONS, RIVAL_BASE_REVENUE, STRATEGY, cellDist, createRivals, rivalOf } from '../config/rivals';
import { dayOf, levelOf, sumRecord } from '../derived';
import { createStation } from '../initialState';
import { applyTo } from '../lens';
import type { CompanyState, RegionId, RivalState, Standing } from '../types';
import { addExpense, addXp, notify } from './common';
import type { CompanyResult } from './stations';

/** Player's company value: cash minus debt plus stations and what was invested in them. */
export function playerValue(c: CompanyState): number {
  let assets = 0;
  for (const s of c.stations) {
    assets += Math.max(300_000, REGION_MAP[s.regionId].cost); // the first (free) site is still worth something
    for (const u of UPGRADES) if (s.upgrades[u.id]) assets += u.cost * 0.7;
  }
  return Math.round(c.money - c.loan.principal + assets);
}
export function rivalValue(r: RivalState): number {
  return Math.round(r.money + r.regions.reduce((a, g) => a + REGION_MAP[g].cost * 1.1, 0));
}

export interface StandingRow {
  id: string;
  name: string;
  color: string;
  player: boolean;
  stations: number;
  dayRevenue: number;
  value: number;
  share: number;
}

/** League table: ranked by company value. */
export function standings(c: CompanyState): StandingRow[] {
  const last = c.history[c.history.length - 1];
  const playerRev = last ? sumRecord(last.income) - last.income.quest : 0;
  const rows: StandingRow[] = [
    { id: 'player', name: c.companyName, color: '#f59e0b', player: true, stations: c.stations.length, dayRevenue: playerRev, value: playerValue(c), share: 0 },
    ...c.rivals.filter((r) => !r.out).map((r) => ({ id: r.id, name: r.name, color: r.color, player: false, stations: r.regions.length, dayRevenue: r.dayRevenue, value: rivalValue(r), share: 0 })),
  ];
  const total = rows.reduce((a, r) => a + r.dayRevenue, 0);
  for (const r of rows) r.share = total > 0 ? r.dayRevenue / total : r.player ? 1 / rows.length : 0;
  return rows.sort((a, b) => b.value - a.value);
}

export function computeStanding(c: CompanyState): Standing {
  const rows = standings(c);
  const me = rows.findIndex((r) => r.player);
  return { rank: me + 1, total: rows.length, share: rows[me].share };
}

function news(c: CompanyState, text: string, color: string, alsoNotify = true, kind: 'info' | 'warning' | 'danger' | 'success' = 'warning'): CompanyState {
  let next: CompanyState = { ...c, rivalNews: [...c.rivalNews, { day: dayOf(c.time), text, color }].slice(-25) };
  if (alsoNotify) next = applyTo(next, next.activeStation, (v) => notify(v, text, kind));
  return next;
}

const takenBy = (c: CompanyState) => new Set<RegionId>([...c.stations.map((s) => s.regionId), ...c.rivals.flatMap((r) => (r.out ? [] : r.regions))]);
const nearPlayer = (c: CompanyState, g: RegionId) => c.stations.some((s) => {
  const { dx, dz } = cellDist(s.regionId, g);
  return dx + dz === 1;
});

/** Once a day: rival revenue, expansion, campaigns, bankruptcies, then the league table. */
export function rivalsDaily(c: CompanyState): CompanyState {
  let next: CompanyState = c;
  const day = dayOf(c.time);
  const rivals = next.rivals.map((r) => ({ ...r, regions: [...r.regions], since: { ...r.since } }));
  next = { ...next, rivals };
  for (const r of rivals) {
    if (r.out) continue;
    const st = STRATEGY[r.strategy];
    // revenue & profit
    let rev = 0;
    let profit = 0;
    for (const g of r.regions) {
      const reg = REGION_MAP[g];
      const age = day - (r.since[g] ?? day);
      const growth = Math.min(1.4, 1 + age * 0.015);
      // player's stations next door take customers away from the rival too
      const press = next.stations.reduce((a, s) => {
        const { dx, dz } = cellDist(s.regionId, g);
        return a + (dz === 0 && dx === 1 ? 0.07 : dx + dz === 1 ? 0.03 : 0);
      }, 0);
      const campaign = r.campaign && r.campaign.region === g && r.campaign.until > next.time;
      const x = RIVAL_BASE_REVENUE * reg.traffic * st.volume * (0.8 + r.reputation / 250) * growth * (1 - Math.min(0.3, press)) * (campaign ? 1.2 : 1) * (0.88 + Math.random() * 0.24);
      rev += x;
      profit += x * st.profit * (campaign ? 0.4 : 1);
    }
    r.dayRevenue = Math.round(rev);
    r.totalRevenue += r.dayRevenue;
    r.money = Math.round(r.money + profit);
    r.reputation = Math.min(85, Math.max(30, r.reputation + (Math.random() - 0.45) * 2));
    if (r.campaign && r.campaign.until <= next.time) r.campaign = undefined;

    // expansion: race the player for land
    if (day >= 3 && r.regions.length < MAX_RIVAL_STATIONS && Math.random() < st.aggression) {
      const taken = takenBy(next);
      const maxLevel = 2 + Math.floor(day / 2.5);
      const options = REGIONS.filter((g) => !taken.has(g.id) && g.level <= maxLevel && r.money >= g.cost * 1.05);
      if (options.length) {
        // prefer busy roads for the money
        options.sort((a, b) => b.traffic / b.cost - a.traffic / a.cost + (Math.random() - 0.5) * 1e-6);
        const pick = options[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * options.length)];
        r.money -= pick.cost;
        r.regions.push(pick.id);
        r.since[pick.id] = day;
        next = news(next, `🏁 ${r.name}, ${pick.name} arsasını satın aldı ve istasyon açıyor!`, r.color, true, 'warning');
      }
    }

    // price campaign next to the player
    if (!r.campaign && r.money > 40_000 && Math.random() < st.aggression * 0.45) {
      const target = r.regions.find((g) => nearPlayer(next, g)) ?? (Math.random() < 0.4 ? r.regions[0] : undefined);
      if (target) {
        r.campaign = { region: target, until: next.time + 2 * 1440 };
        r.money -= 15_000;
        const near = nearPlayer(next, target);
        next = news(
          next,
          `📣 ${r.name} ${REGION_MAP[target].short} istasyonunda 2 günlük indirim kampanyası başlattı${near ? ' — komşu istasyonunda müşteri azalabilir, fiyatlarını gözden geçir!' : '.'}`,
          r.color,
          near,
          'warning',
        );
      }
    }

    // trouble: sell a station (it becomes free land again)
    if (r.money < -150_000 && r.regions.length > 0) {
      const g = r.regions.pop()!;
      r.money += REGION_MAP[g].cost * 0.7;
      next = news(next, `💸 ${r.name} zor durumda: ${REGION_MAP[g].name} istasyonunu kapattı. Arsa satışta!`, r.color, true, 'info');
      if (!r.regions.length) {
        r.out = true;
        next = news(next, `🏳️ ${r.name} piyasadan çekildi.`, r.color, true, 'success');
      }
    }
  }
  next = { ...next, rivals };
  return { ...next, standing: computeStanding(next) };
}

/** What a rival asks for one of its stations (their last one costs extra). */
export function buyoutPrice(c: CompanyState, region: RegionId): number | null {
  const r = rivalOf(c, region);
  if (!r) return null;
  const reg = REGION_MAP[region];
  const k = (r.regions.length === 1 ? 2.0 : 1.55) * (1 + (r.reputation - 50) / 400);
  return Math.round((reg.cost * k) / 1000) * 1000;
}

export function buyoutAvailability(c: CompanyState, region: RegionId): { ok: boolean; reason?: string; price?: number } {
  const price = buyoutPrice(c, region);
  if (price == null) return { ok: false, reason: 'Rakip yok' };
  if (levelOf(c.xp) < REGION_MAP[region].level && !c.cheats?.unlockAll) return { ok: false, reason: `Seviye ${REGION_MAP[region].level} gerekli`, price };
  if (c.money < price) return { ok: false, reason: 'Yetersiz bakiye', price };
  return { ok: true, price };
}

/** Buy a rival's running station: it keeps its fuel and becomes yours. */
export function acquireRival(c: CompanyState, region: RegionId, name?: string): CompanyResult {
  const av = buyoutAvailability(c, region);
  if (!av.ok || av.price == null) return { ok: false, error: av.reason ?? 'Satın alınamaz' };
  const r = rivalOf(c, region)!;
  const reg = REGION_MAP[region];
  const day = dayOf(c.time);
  const station = { ...createStation(region, `st-${region}`, name?.trim() || `${c.companyName} ${reg.short}`, day, true), reputation: Math.round(r.reputation) };
  const rivals = c.rivals.map((x) => {
    if (x.id !== r.id) return x;
    const regions = x.regions.filter((g) => g !== region);
    return { ...x, regions, money: x.money + Math.round(av.price! * 0.6), campaign: x.campaign?.region === region ? undefined : x.campaign, out: regions.length === 0 };
  });
  let next: CompanyState = { ...c, rivals, stations: [...c.stations, station], stationCount: c.stations.length + 1, stats: { ...c.stats, acquisitions: (c.stats.acquisitions ?? 0) + 1 } };
  next = applyTo(next, station.stationId, (v) => addXp(addExpense(v, 'investment', av.price!), Math.round(av.price! / 3000)));
  next = news(next, `🤝 ${r.name}'in ${reg.name} istasyonunu satın aldın!`, '#f59e0b', true, 'success');
  if (rivals.find((x) => x.id === r.id)?.out) next = news(next, `🏳️ ${r.name} son istasyonunu sattı ve piyasadan çekildi.`, r.color, true, 'success');
  next = { ...next, activeStation: station.stationId };
  return { ok: true, state: { ...next, standing: computeStanding(next) } };
}

/** Repairs rival data (old saves, conflicts with stations the player already owns). */
export function sanitizeRivals(c: CompanyState): CompanyState {
  const mine = new Set(c.stations.map((s) => s.regionId));
  const used = new Set<RegionId>(mine);
  const rivals = (c.rivals?.length ? c.rivals : createRivals()).map((r) => {
    const regions = r.regions.filter((g) => REGION_MAP[g] && !used.has(g));
    regions.forEach((g) => used.add(g));
    return { ...r, regions };
  });
  for (const r of rivals) {
    if (r.regions.length || r.out) continue;
    const free = REGIONS.find((g) => !used.has(g.id));
    if (free) {
      r.regions = [free.id];
      r.since = { ...r.since, [free.id]: dayOf(c.time) };
      used.add(free.id);
    } else r.out = true;
  }
  const next = { ...c, rivals, rivalNews: c.rivalNews ?? [] };
  return { ...next, standing: computeStanding(next) };
}
