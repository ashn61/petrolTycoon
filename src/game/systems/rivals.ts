// Competitor chains: they earn money, race the player for land in the districts the player
// is in, run price campaigns, press on neighbouring stations, and can be bought out.

import { regionOf } from '../config/regions';
import { UPGRADES } from '../config/content';
import { MAX_CHAIN_PER_DISTRICT, RIVAL_BASE_REVENUE, STRATEGY, cellDist, createRivals, ownersOf, rivalOf, rivalPlots } from '../config/rivals';
import { dayOf, levelOf, sumRecord } from '../derived';
import { createStation } from '../initialState';
import { applyTo } from '../lens';
import { defaultOwners, districtLabel, districtProfile, parseSlot, slotId } from '../world/turkey';
import type { CompanyState, RegionId, RivalState, Standing } from '../types';
import { addExpense, addXp, notify } from './common';
import type { CompanyResult } from './stations';

/** Player's company value: cash minus debt plus stations and what was invested in them. */
export function playerValue(c: CompanyState): number {
  let assets = 0;
  for (const s of c.stations) {
    assets += Math.max(300_000, regionOf(s.regionId).cost);
    for (const u of UPGRADES) if (s.upgrades[u.id]) assets += u.cost * 0.7;
  }
  return Math.round(c.money - c.loan.principal + assets);
}
export function rivalValue(c: CompanyState, r: RivalState): number {
  return Math.round(r.money + rivalPlots(c).reduce((a, [g, x]) => a + (x.id === r.id ? regionOf(g).cost * 1.1 : 0), 0));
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

/** League table of the districts the player operates in, ranked by company value. */
export function standings(c: CompanyState): StandingRow[] {
  const last = c.history[c.history.length - 1];
  const playerRev = last ? sumRecord(last.income) - last.income.quest : 0;
  const plots = rivalPlots(c);
  const rows: StandingRow[] = [
    { id: 'player', name: c.companyName, color: '#f59e0b', player: true, stations: c.stations.length, dayRevenue: playerRev, value: playerValue(c), share: 0 },
    ...c.rivals
      .filter((r) => !r.independent)
      .map((r) => ({ id: r.id, name: r.name, color: r.color, player: false, stations: plots.filter(([, x]) => x.id === r.id).length, dayRevenue: r.dayRevenue, value: rivalValue(c, r), share: 0 })),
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

const nearPlayer = (c: CompanyState, g: RegionId) => c.stations.some((s) => {
  const { dx, dz } = cellDist(s.regionId, g);
  return dx + dz === 1;
});

/** Make a district's plot ownership part of the save (the player has a stake there now). */
export function ensureDistrict(c: CompanyState, district: number): CompanyState {
  if (c.districts[district]) return c;
  const owners = [...defaultOwners(district)];
  for (const s of c.stations) {
    const p = parseSlot(s.regionId);
    if (p.district === district) owners[p.index] = null;
  }
  return { ...c, districts: { ...c.districts, [district]: owners } };
}

const setOwner = (c: CompanyState, slot: RegionId, owner: string | null): CompanyState => {
  const { district, index } = parseSlot(slot);
  const owners = [...ownersOf(c, district)];
  owners[index] = owner;
  return { ...c, districts: { ...c.districts, [district]: owners } };
};

/** Once a day: rival revenue, expansion, campaigns, sell-offs, then the league table. */
export function rivalsDaily(c: CompanyState): CompanyState {
  let next: CompanyState = { ...c, rivals: c.rivals.map((r) => ({ ...r, since: { ...r.since } })) };
  const day = dayOf(c.time);
  const mine = new Set(c.stations.map((s) => s.regionId));
  let expanded = false; // at most one new rival station per day
  for (const r of next.rivals) {
    if (r.independent) continue;
    const st = STRATEGY[r.strategy];
    const plots = rivalPlots(next).filter(([, x]) => x.id === r.id).map(([g]) => g);
    // revenue & profit
    let rev = 0;
    let profit = 0;
    for (const g of plots) {
      const reg = regionOf(g);
      const age = r.since[g] != null ? day - r.since[g] : 25;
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
    r.money = Math.round(r.money + profit + 6_000); // the chain's stations elsewhere in Turkey
    r.reputation = Math.min(85, Math.max(30, r.reputation + (Math.random() - 0.45) * 2));
    if (r.campaign && r.campaign.until <= next.time) r.campaign = undefined;

    // expansion: race the player for free land in the player's districts
    if (!expanded && day >= 3 && Math.random() < st.aggression * 0.6) {
      const maxLevel = 2 + Math.floor(day / 2.5);
      const options: RegionId[] = [];
      for (const [d, owners] of Object.entries(next.districts)) {
        if (owners.filter((o) => o === r.id).length >= MAX_CHAIN_PER_DISTRICT) continue;
        // a district only feeds so many stations
        const p = districtProfile(Number(d));
        const standing = owners.filter(Boolean).length + next.stations.filter((s) => parseSlot(s.regionId).district === Number(d)).length;
        if (standing >= Math.min(20, Math.round(p.occupied * 1.25) + 2)) continue;
        owners.forEach((o, i) => {
          const g = slotId(Number(d), i);
          const reg = regionOf(g);
          if (!o && !mine.has(g) && reg.level <= maxLevel && r.money >= reg.cost * 1.05) options.push(g);
        });
      }
      if (options.length) {
        // prefer busy roads for the money
        options.sort((a, b) => regionOf(b).traffic / regionOf(b).cost - regionOf(a).traffic / regionOf(a).cost);
        const pick = options[Math.random() < 0.7 ? 0 : Math.floor(Math.random() * options.length)];
        const reg = regionOf(pick);
        r.money -= reg.cost;
        r.since[pick] = day;
        expanded = true;
        next = setOwner(next, pick, r.id);
        next = news(next, `🏁 ${r.name}, ${districtLabel(reg.district)} ${reg.name} arsasını satın aldı ve istasyon açıyor!`, r.color, true, 'warning');
      }
    }

    // price campaign next to the player
    if (!r.campaign && r.money > 40_000 && Math.random() < st.aggression * 0.45) {
      const target = plots.find((g) => nearPlayer(next, g));
      if (target) {
        r.campaign = { region: target, until: next.time + 2 * 1440 };
        r.money -= 15_000;
        next = news(next, `📣 ${r.name} ${regionOf(target).short} istasyonunda 2 günlük indirim kampanyası başlattı — komşu istasyonunda müşteri azalabilir, fiyatlarını gözden geçir!`, r.color, true, 'warning');
      }
    }

    // trouble: sell a station (it becomes free land again)
    if (r.money < -150_000 && plots.length > 0) {
      const g = plots[plots.length - 1];
      r.money += regionOf(g).cost * 0.7;
      next = setOwner(next, g, null);
      next = news(next, `💸 ${r.name} zor durumda: ${regionOf(g).name} istasyonunu kapattı. Arsa satışta!`, r.color, true, 'info');
    }
  }
  return { ...next, standing: computeStanding(next) };
}

/** What an owner asks for one of its stations. */
export function buyoutPrice(c: CompanyState, region: RegionId): number | null {
  const r = rivalOf(c, region);
  if (!r) return null;
  const reg = regionOf(region);
  const k = (r.independent ? 1.3 : 1.55) * (1 + (r.reputation - 50) / 400);
  return Math.round((reg.cost * k) / 1000) * 1000;
}

export function buyoutAvailability(c: CompanyState, region: RegionId): { ok: boolean; reason?: string; price?: number } {
  const price = buyoutPrice(c, region);
  if (price == null) return { ok: false, reason: 'Rakip yok' };
  const lvl = regionOf(region).level;
  if (levelOf(c.xp) < lvl && !c.cheats?.unlockAll) return { ok: false, reason: `Seviye ${lvl} gerekli`, price };
  if (c.money < price) return { ok: false, reason: 'Yetersiz bakiye', price };
  return { ok: true, price };
}

/** Buy a rival's running station: it keeps its fuel and becomes yours. */
export function acquireRival(c: CompanyState, region: RegionId, name?: string): CompanyResult {
  const av = buyoutAvailability(c, region);
  if (!av.ok || av.price == null) return { ok: false, error: av.reason ?? 'Satın alınamaz' };
  const r = rivalOf(c, region)!;
  const reg = regionOf(region);
  const day = dayOf(c.time);
  const station = { ...createStation(region, `st-${region}`, name?.trim() || `${c.companyName} ${reg.short}`, day, true), reputation: Math.round(r.reputation) };
  let next = ensureDistrict(c, reg.district);
  next = setOwner(next, region, null);
  next = {
    ...next,
    rivals: next.rivals.map((x) => (x.id !== r.id ? x : { ...x, money: x.money + Math.round(av.price! * 0.6), campaign: x.campaign?.region === region ? undefined : x.campaign })),
    stations: [...next.stations, station],
    stationCount: next.stations.length + 1,
    stats: { ...next.stats, acquisitions: (next.stats.acquisitions ?? 0) + 1 },
  };
  next = applyTo(next, station.stationId, (v) => addXp(addExpense(v, 'investment', av.price!), Math.round(av.price! / 3000)));
  next = news(next, `🤝 ${r.independent ? 'Bağımsız işletmeci' : r.name}, ${reg.name} istasyonunu sana sattı!`, '#f59e0b', true, 'success');
  next = { ...next, activeStation: station.stationId };
  return { ok: true, state: { ...next, standing: computeStanding(next) } };
}

/** Repairs rival data (missing chains, the player's plots listed as a rival's). */
export function sanitizeRivals(c: CompanyState): CompanyState {
  const fresh = createRivals();
  const rivals = fresh.map((f) => {
    const old = c.rivals?.find((r) => r.id === f.id);
    return old ? { ...f, ...old, since: old.since ?? {} } : f;
  });
  let next: CompanyState = { ...c, rivals, rivalNews: c.rivalNews ?? [], districts: c.districts ?? {} };
  for (const s of next.stations) {
    const { district } = parseSlot(s.regionId);
    next = ensureDistrict(next, district);
    if (ownersOf(next, district)[parseSlot(s.regionId).index]) next = setOwner(next, s.regionId, null);
  }
  return { ...next, standing: computeStanding(next) };
}
