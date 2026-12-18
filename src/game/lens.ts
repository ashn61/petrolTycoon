// Lens between the persisted CompanyState and the flat per-station GameState "view"
// that all economy systems operate on.

import type { CompanyGlobals, CompanyState, GameState, StationState } from './types';

export const STATION_KEYS: (keyof StationState)[] = [
  'stationId', 'stationName', 'regionId', 'reputation', 'cleanliness', 'satisfaction', 'fuels', 'market',
  'washPrice', 'servicePrice', 'upgrades', 'staff', 'orders', 'autoOrder', 'dayCustomers', 'dayRevenue', 'openedDay',
];
const STATION_KEY_SET = new Set<string>(STATION_KEYS);

export function stationOf(c: CompanyState, id = c.activeStation): StationState {
  return c.stations.find((s) => s.stationId === id) ?? c.stations[0];
}

/** Flat view of one station + company globals. */
export function view(c: CompanyState, id = c.activeStation): GameState {
  const { stations, activeStation, ...globals } = c;
  void stations;
  void activeStation;
  return { ...globals, ...stationOf(c, id) };
}

/** Write a (possibly modified) view back into the company. */
export function commit(c: CompanyState, v: GameState): CompanyState {
  const station = {} as Record<string, unknown>;
  const globals = {} as Record<string, unknown>;
  for (const [k, val] of Object.entries(v)) (STATION_KEY_SET.has(k) ? station : globals)[k] = val;
  return {
    ...c,
    ...(globals as unknown as CompanyGlobals),
    stations: c.stations.map((s) => (s.stationId === v.stationId ? (station as unknown as StationState) : s)),
  };
}

/** Apply a view transform to one station. */
export function applyTo(c: CompanyState, id: string, fn: (v: GameState) => GameState): CompanyState {
  return commit(c, fn(view(c, id)));
}

/** View used for quests: upgrades merged across all stations, best satisfaction. */
export function questView(c: CompanyState): GameState {
  const v = view(c);
  const upgrades = Object.assign({}, ...c.stations.map((s) => s.upgrades));
  const satisfaction = Math.max(...c.stations.map((s) => s.satisfaction));
  return { ...v, upgrades, satisfaction };
}
