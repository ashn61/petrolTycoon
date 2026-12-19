// Competitor chains: fixed definitions and the pure maths of how they affect the player.

import { CELL, REGION_MAP } from './regions';
import type { RegionId, RivalState, RivalStrategy } from '../types';

export const STRATEGY: Record<RivalStrategy, { label: string; margin: number; volume: number; profit: number; aggression: number; desc: string }> = {
  ucuz: { label: 'Ucuzcu', margin: 1.075, volume: 1.15, profit: 0.075, aggression: 0.42, desc: 'Düşük fiyatla hacim peşinde, sık kampanya yapar.' },
  dengeli: { label: 'Dengeli', margin: 1.11, volume: 1.0, profit: 0.09, aggression: 0.3, desc: 'Orta fiyat, istikrarlı büyüme.' },
  premium: { label: 'Premium', margin: 1.15, volume: 0.86, profit: 0.11, aggression: 0.24, desc: 'Pahalı ama kaliteli; az istasyon, yüksek kâr.' },
};

/** Fictional competitor chains. */
export function createRivals(): RivalState[] {
  const mk = (id: string, name: string, short: string, color: string, strategy: RivalStrategy, start: RegionId, money: number): RivalState => ({
    id, name, short, color, strategy, money, regions: [start], since: { [start]: 1 }, reputation: 55, dayRevenue: 0, totalRevenue: 0,
  });
  return [
    mk('kartal', 'Kartal Akaryakıt', 'Kartal', '#dc2626', 'ucuz', 'otoyol', 260_000),
    mk('mavi', 'Mavi Damla Enerji', 'Mavi Damla', '#2563eb', 'premium', 'kasaba', 220_000),
    mk('ekoyol', 'Ekoyol Petrol', 'Ekoyol', '#16a34a', 'dengeli', 'baglar', 240_000),
  ];
}

export const MAX_RIVAL_STATIONS = 4;
export const RIVAL_BASE_REVENUE = 200_000;

export const rivalOf = (c: { rivals: RivalState[] }, region: RegionId) => c.rivals.find((r) => !r.out && r.regions.includes(region));
export const cellDist = (a: RegionId, b: RegionId) => {
  const A = REGION_MAP[a];
  const B = REGION_MAP[b];
  return { dx: Math.round(Math.abs(A.originX - B.originX) / CELL), dz: Math.round(Math.abs(A.originZ - B.originZ) / CELL) };
};

/**
 * How much neighbouring competitor stations eat into a station's traffic (0..0.3).
 * Same road (row) neighbours hurt most; a running campaign hurts more.
 */
export function rivalPressure(c: { rivals: RivalState[]; time: number }, region: RegionId): number {
  let p = 0;
  for (const r of c.rivals) {
    if (r.out) continue;
    for (const g of r.regions) {
      if (g === region) continue;
      const { dx, dz } = cellDist(region, g);
      let k = 0;
      if (dz === 0 && dx === 1) k = r.strategy === 'ucuz' ? 0.075 : 0.06;
      else if (dz === 0 && dx === 2) k = 0.03;
      else if (dx === 0 && dz === 1) k = 0.03;
      if (k && r.campaign && r.campaign.region === g && r.campaign.until > c.time) k *= 1.5;
      p += k;
    }
  }
  return Math.min(0.25, p);
}

/** Lowest competitor pump price a station sees from nearby rivals (null if none near). */
export function rivalPrice(c: { rivals: RivalState[]; time: number }, region: RegionId, wholesale: number): number | null {
  let best: number | null = null;
  for (const r of c.rivals) {
    if (r.out) continue;
    for (const g of r.regions) {
      const { dx, dz } = cellDist(region, g);
      if (dx + dz !== 1) continue;
      let price = wholesale * STRATEGY[r.strategy].margin * (dz === 0 ? 1 : 1.006);
      if (r.campaign && r.campaign.region === g && r.campaign.until > c.time) price *= 0.955;
      best = best == null ? price : Math.min(best, price);
    }
  }
  return best;
}

