// Competitor chains: their definitions and the pure maths of how they affect the player.
// Who owns which plot lives in CompanyState.districts (districts the player has entered);
// any other district is still in its starting state (world/turkey.ts defaultOwners).

import { CHAINS } from './chains';
import { cellPos, defaultOwners, districtOfSlot, parseSlot, slotId } from '../world/turkey';
import type { RegionId, RivalState, RivalStrategy } from '../types';

export const STRATEGY: Record<RivalStrategy, { label: string; margin: number; volume: number; profit: number; aggression: number; desc: string }> = {
  ucuz: { label: 'Ucuzcu', margin: 1.075, volume: 1.15, profit: 0.075, aggression: 0.42, desc: 'Düşük fiyatla hacim peşinde, sık kampanya yapar.' },
  dengeli: { label: 'Dengeli', margin: 1.11, volume: 1.0, profit: 0.09, aggression: 0.3, desc: 'Orta fiyat, istikrarlı büyüme.' },
  premium: { label: 'Premium', margin: 1.15, volume: 0.86, profit: 0.11, aggression: 0.24, desc: 'Pahalı ama kaliteli; az istasyon, yüksek kâr.' },
};

/** Fictional competitor chains (plus the pool of independent stations). */
export function createRivals(): RivalState[] {
  return CHAINS.map((c) => ({
    id: c.id,
    name: c.name,
    short: c.short,
    color: c.color,
    strategy: c.strategy,
    independent: c.independent,
    money: c.independent ? 0 : 450_000,
    since: {},
    reputation: c.independent ? 50 : 55,
    dayRevenue: 0,
    totalRevenue: 0,
  }));
}

/** At most this many stations of one chain in a single district. */
export const MAX_CHAIN_PER_DISTRICT = 6;
export const RIVAL_BASE_REVENUE = 200_000;

interface Market {
  rivals: RivalState[];
  districts: Record<string, (string | null)[]>;
  time: number;
}

/** Plot owners of a district (chain ids, null = free or the player's). */
export const ownersOf = (c: Pick<Market, 'districts'>, district: number): (string | null)[] => c.districts?.[district] ?? defaultOwners(district);

export function rivalOf(c: Pick<Market, 'districts' | 'rivals'>, region: RegionId): RivalState | undefined {
  const { district, index } = parseSlot(region);
  const owner = ownersOf(c, district)[index];
  return owner ? c.rivals.find((r) => r.id === owner) : undefined;
}

/** Every rival plot in the districts the player is in: [slot id, chain]. */
export function rivalPlots(c: Pick<Market, 'districts' | 'rivals'>): [RegionId, RivalState][] {
  const out: [RegionId, RivalState][] = [];
  for (const [d, owners] of Object.entries(c.districts ?? {}))
    owners.forEach((o, i) => {
      const r = o ? c.rivals.find((x) => x.id === o) : undefined;
      if (r) out.push([slotId(Number(d), i), r]);
    });
  return out;
}

export const cellDist = (a: RegionId, b: RegionId) => {
  if (districtOfSlot(a) !== districtOfSlot(b)) return { dx: 99, dz: 99 };
  const A = cellPos(parseSlot(a).index);
  const B = cellPos(parseSlot(b).index);
  return { dx: Math.abs(A.col - B.col), dz: Math.abs(A.row - B.row) };
};

/** Neighbouring plots of a slot in the same district, with the distance on the grid. */
function neighbours(c: Pick<Market, 'districts' | 'rivals'>, region: RegionId): { slot: RegionId; dx: number; dz: number; r: RivalState }[] {
  const { district, index } = parseSlot(region);
  const me = cellPos(index);
  const out: { slot: RegionId; dx: number; dz: number; r: RivalState }[] = [];
  ownersOf(c, district).forEach((o, i) => {
    if (!o || i === index) return;
    const r = c.rivals.find((x) => x.id === o);
    if (!r) return;
    const p = cellPos(i);
    out.push({ slot: slotId(district, i), dx: Math.abs(p.col - me.col), dz: Math.abs(p.row - me.row), r });
  });
  return out;
}

const campaigning = (r: RivalState, slot: RegionId, time: number) => !!r.campaign && r.campaign.region === slot && r.campaign.until > time;

/**
 * How much neighbouring competitor stations eat into a station's traffic (0..0.25).
 * Same road (row) neighbours hurt most; a running campaign hurts more.
 */
export function rivalPressure(c: Market, region: RegionId): number {
  let p = 0;
  for (const n of neighbours(c, region)) {
    let k = 0;
    if (n.dz === 0 && n.dx === 1) k = n.r.strategy === 'ucuz' ? 0.075 : 0.06;
    else if (n.dz === 0 && n.dx === 2) k = 0.03;
    else if (n.dx === 0 && n.dz === 1) k = 0.03;
    if (k && campaigning(n.r, n.slot, c.time)) k *= 1.5;
    p += k;
  }
  return Math.min(0.25, p);
}

/** Lowest competitor pump price a station sees from nearby rivals (null if none near). */
export function rivalPrice(c: Market, region: RegionId, wholesale: number): number | null {
  let best: number | null = null;
  for (const n of neighbours(c, region)) {
    if (n.dx + n.dz !== 1) continue;
    let price = wholesale * STRATEGY[n.r.strategy].margin * (n.dz === 0 ? 1 : 1.006);
    if (campaigning(n.r, n.slot, c.time)) price *= 0.955;
    best = best == null ? price : Math.min(best, price);
  }
  return best;
}
