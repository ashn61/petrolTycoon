// Per-station rendering context: lets the same station components render any station.

import { createContext, useContext } from 'react';
import { useGame } from '../game/store';
import type { GameState } from '../game/types';
import type { World } from '../game/world/world';

export interface StationCtxValue {
  stationId: string;
  world: World;
}
export const StationCtx = createContext<StationCtxValue | null>(null);

export function useStationCtx(): StationCtxValue {
  const c = useContext(StationCtx);
  if (!c) throw new Error('StationCtx missing');
  return c;
}

/** Select from this station's flat view. */
export function useSt<T>(sel: (g: GameState) => T): T {
  const { stationId } = useStationCtx();
  return useGame((s) => sel(s.views[stationId] ?? s.game));
}
