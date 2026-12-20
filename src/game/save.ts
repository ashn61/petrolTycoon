// LocalStorage persistence with validation, migration and a rolling backup.

import { SAVE_VERSION } from './config/balance';
import { createInitialCompany, createStation } from './initialState';
import { STATION_KEYS } from './lens';
import type { CompanyState } from './types';
import { sanitizeRivals } from './systems/rivals';

/** Optional save slot from the URL (?slot=test) — keeps test/preview sessions separate. */
export const saveSlot = (() => {
  try {
    const v = new URLSearchParams(location.search).get('slot');
    return v && /^[a-z0-9_-]{1,24}$/i.test(v) ? v : 'main';
  } catch {
    return 'main';
  }
})();
const KEY = saveSlot === 'main' ? 'pst.save.v1' : `pst.save.${saveSlot}`;
const BACKUP_KEY = saveSlot === 'main' ? 'pst.save.backup' : `pst.save.${saveSlot}.backup`;

interface SaveEnvelope {
  version: number;
  savedAt: number;
  state: CompanyState;
}

type AnyObj = Record<string, unknown>;

function isValidState(x: unknown): boolean {
  if (!x || typeof x !== 'object') return false;
  const s = x as AnyObj;
  const hasStations = Array.isArray(s.stations) && (s.stations as unknown[]).length > 0;
  const legacy = !!s.fuels && !!s.market && Array.isArray(s.staff);
  return typeof s.money === 'number' && Number.isFinite(s.money) && typeof s.time === 'number' && !!s.today && !!s.quests && (hasStations || legacy);
}

/** v1 saves were a single flat station; convert them to company + 1 station ("Merkez"). */
function migrateV1(old: AnyObj): AnyObj {
  const name = (old.stationName as string) || 'Yolüstü Petrol';
  const station: AnyObj = { stationId: 'st-merkez', stationName: name, regionId: 'merkez', dayCustomers: 0, dayRevenue: 0, openedDay: 1 };
  const globals: AnyObj = { companyName: name };
  for (const [k, v] of Object.entries(old)) {
    if (k === 'stationName') continue;
    if ((STATION_KEYS as string[]).includes(k)) station[k] = v;
    else globals[k] = v;
  }
  station.dayCustomers = (old.today as AnyObj | undefined)?.customers ?? 0;
  console.info('[save] v1 kaydı çoklu istasyon yapısına taşındı');
  return { ...globals, stations: [station], activeStation: 'st-merkez', stationCount: 1 };
}

/** Fill any fields added in later versions with defaults. */
function migrate(raw: AnyObj): CompanyState {
  const state = (Array.isArray(raw.stations) ? raw : migrateV1(raw)) as unknown as CompanyState;
  const base = createInitialCompany(state.companyName, state.homeDistrict);
  const stations = state.stations.map((st) => {
    const def = createStation(st.regionId, st.stationId, st.stationName, st.openedDay ?? 1);
    return {
      ...def,
      ...st,
      fuels: { ...def.fuels, ...st.fuels },
      market: { ...def.market, ...st.market },
      // vehicles in transit are not persisted; undispatch pending deliveries
      orders: (st.orders ?? []).map((o) => ({ ...o, dispatched: false })),
    };
  });
  const merged: CompanyState = {
    ...base,
    ...state,
    stations,
    stationCount: stations.length,
    activeStation: stations.some((x) => x.stationId === state.activeStation) ? state.activeStation : stations[0].stationId,
    stats: { ...base.stats, ...state.stats },
    today: {
      ...base.today,
      ...state.today,
      income: { ...base.today.income, ...state.today?.income },
      expense: { ...base.today.expense, ...state.today?.expense },
    },
    version: SAVE_VERSION,
  };
  merged.gameOver = !!merged.gameOver;
  return sanitizeRivals(merged);
}

export function saveGame(state: CompanyState): boolean {
  try {
    const env: SaveEnvelope = { version: SAVE_VERSION, savedAt: Date.now(), state };
    const prev = localStorage.getItem(KEY);
    if (prev) localStorage.setItem(BACKUP_KEY, prev);
    localStorage.setItem(KEY, JSON.stringify(env));
    return true;
  } catch (err) {
    console.error('[save] Kayıt başarısız:', err);
    return false;
  }
}

function parse(raw: string | null): CompanyState | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as SaveEnvelope;
    // saves from before the Turkey map are not used (all old data is reset)
    if (env && (env.version ?? 1) < SAVE_VERSION) return null;
    if (!env || !isValidState(env.state)) {
      console.error('[save] Kayıt dosyası geçersiz');
      return null;
    }
    return migrate(env.state as unknown as AnyObj);
  } catch (err) {
    console.error('[save] Kayıt okunamadı:', err);
    return null;
  }
}

/**
 * Turkey map release: every older save (all slots, backups and legacy copies) is deleted once,
 * so everybody starts fresh on the new map.
 */
function purgeOldSaves() {
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith('pst.save')) continue;
    let version = 0;
    try {
      version = (JSON.parse(localStorage.getItem(k) ?? '') as SaveEnvelope)?.version ?? 0;
    } catch {
      version = 0;
    }
    if (k.includes('.legacy') || version < SAVE_VERSION) localStorage.removeItem(k);
  }
}

export function loadGame(): CompanyState | null {
  try {
    purgeOldSaves();
    const main = parse(localStorage.getItem(KEY));
    if (main) return main;
    const backup = parse(localStorage.getItem(BACKUP_KEY));
    if (backup) console.warn('[save] Ana kayıt bozuk, yedek kayıt yüklendi');
    return backup;
  } catch (err) {
    console.error('[save] localStorage erişilemiyor:', err);
    return null;
  }
}

export function savedAt(): number | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return (JSON.parse(raw) as SaveEnvelope).savedAt ?? null;
  } catch {
    return null;
  }
}

export function deleteSave() {
  try {
    const prev = localStorage.getItem(KEY);
    if (prev) localStorage.setItem(BACKUP_KEY, prev); // keep one backup even after reset
    localStorage.removeItem(KEY);
  } catch (err) {
    console.error('[save] Silme başarısız:', err);
  }
}

export function exportSave(state: CompanyState): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify({ version: SAVE_VERSION, savedAt: Date.now(), state }))));
}

export function importSave(code: string): CompanyState | null {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    return parse(json);
  } catch (err) {
    console.error('[save] İçe aktarma başarısız:', err);
    return null;
  }
}
