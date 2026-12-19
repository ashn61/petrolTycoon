// Buying new station sites in other regions.

import { REGION_MAP } from '../config/regions';
import { levelOf } from '../derived';
import { rivalOf } from '../config/rivals';
import { createStation } from '../initialState';
import { applyTo, view } from '../lens';
import type { CompanyState, RegionId } from '../types';
import { addExpense, addXp, notify } from './common';
import { computeStanding } from './rivals';

export type CompanyResult = { ok: true; state: CompanyState } | { ok: false; error: string };

export function regionAvailability(c: CompanyState, regionId: RegionId): { ok: boolean; reason?: string } {
  const r = REGION_MAP[regionId];
  if (c.stations.some((s) => s.regionId === regionId)) return { ok: false, reason: 'Sahipsin' };
  const rival = rivalOf(c, regionId);
  if (rival) return { ok: false, reason: `${rival.short} istasyonu var` };
  if (levelOf(c.xp) < r.level && !c.cheats?.unlockAll) return { ok: false, reason: `Seviye ${r.level} gerekli` };
  if (c.money < r.cost) return { ok: false, reason: 'Yetersiz bakiye' };
  return { ok: true };
}

export function buyStation(c: CompanyState, regionId: RegionId, name?: string): CompanyResult {
  const av = regionAvailability(c, regionId);
  if (!av.ok) return { ok: false, error: av.reason ?? 'Satın alınamaz' };
  const r = REGION_MAP[regionId];
  const day = Math.floor(c.time / 1440) + 1;
  const station = createStation(regionId, `st-${regionId}`, name?.trim() || `${c.companyName} ${r.short}`, day, false);
  let next: CompanyState = { ...c, stations: [...c.stations, station], stationCount: c.stations.length + 1 };
  // the purchase is booked on the new station's ledger scope (ledger itself is company-wide)
  next = applyTo(next, station.stationId, (v) => {
    let x = addExpense(v, 'investment', r.cost);
    x = addXp(x, Math.round(r.cost / 4000));
    return notify(x, `🏗️ ${r.name} istasyonu açıldı! Yakıt siparişi vermeyi unutma.`, 'success');
  });
  next = { ...next, activeStation: station.stationId };
  void view;
  return { ok: true, state: { ...next, standing: computeStanding(next) } };
}

export function switchStation(c: CompanyState, stationId: string): CompanyState {
  return c.stations.some((s) => s.stationId === stationId) ? { ...c, activeStation: stationId } : c;
}
