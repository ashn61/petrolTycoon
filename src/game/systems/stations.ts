// Buying new station plots anywhere in Turkey.

import { regionOf } from '../config/regions';
import { levelOf } from '../derived';
import { rivalOf } from '../config/rivals';
import { createStation } from '../initialState';
import { applyTo } from '../lens';
import { districtLabel } from '../world/turkey';
import type { CompanyState, RegionId } from '../types';
import { addExpense, addXp, notify } from './common';
import { computeStanding, ensureDistrict } from './rivals';

export type CompanyResult = { ok: true; state: CompanyState } | { ok: false; error: string };

export function regionAvailability(c: CompanyState, regionId: RegionId): { ok: boolean; reason?: string } {
  const r = regionOf(regionId);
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
  const r = regionOf(regionId);
  const day = Math.floor(c.time / 1440) + 1;
  const station = createStation(regionId, `st-${regionId}`, name?.trim() || `${c.companyName} ${r.short}`, day, false);
  let next: CompanyState = ensureDistrict(c, r.district);
  next = { ...next, stations: [...next.stations, station], stationCount: next.stations.length + 1 };
  // the purchase is booked on the new station's ledger scope (ledger itself is company-wide)
  next = applyTo(next, station.stationId, (v) => {
    let x = addExpense(v, 'investment', r.cost);
    x = addXp(x, Math.round(r.cost / 4000));
    return notify(x, `🏗️ ${districtLabel(r.district)} — ${r.name} istasyonu açıldı! Yakıt siparişi vermeyi unutma.`, 'success');
  });
  next = { ...next, activeStation: station.stationId };
  return { ok: true, state: { ...next, standing: computeStanding(next) } };
}

export function switchStation(c: CompanyState, stationId: string): CompanyState {
  return c.stations.some((s) => s.stationId === stationId) ? { ...c, activeStation: stationId } : c;
}
