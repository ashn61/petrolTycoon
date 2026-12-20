// Station plots. Every district of Turkey has 20 plots on a 5 x 4 grid (see world/turkey.ts);
// a plot ("region") is addressed by its slot id "<districtId>-<index>".

import type { RegionId, VehicleKind } from '../types';

export type RegionTheme = 'village' | 'suburban' | 'city' | 'industrial' | 'highway' | 'coast' | 'forest' | 'lake';
export type CellTheme = RegionTheme;

export interface RegionConfig {
  id: RegionId;
  district: number;
  /** 0..19, row-major on the district grid */
  index: number;
  name: string;
  short: string;
  icon: string;
  theme: RegionTheme;
  /** world position of the plot inside its district */
  originX: number;
  originZ: number;
  /** vehicle mix (weights) on this region's roads; falls back to the default weights */
  vehicles?: Partial<Record<VehicleKind, number>>;
  /** price to buy the land and build a basic 2-pump station */
  cost: number;
  level: number;
  /** traffic multiplier for customers */
  traffic: number;
  /** multiplier for trucks & buses in the vehicle mix */
  heavy: number;
  /** competitor price level (higher = you can charge more) */
  competitor: number;
  /** market basket multiplier */
  shopping: number;
  description: string;
  traits: string[];
  /** village variant planted with vineyards */
  vineyard?: boolean;
  /** suburban plot on the beach (sea traffic, marine dock) */
  beach?: boolean;
  /** industrial plot at the harbour */
  port?: boolean;
}

/** Plots on the water (marine dock upgrade). */
export const isSeaside = (r: RegionConfig) => !!r.beach || r.theme === 'coast';

export { CELL, COLS, ROWS, regionOf, districtRegions, districtOfSlot, slotId, parseSlot } from '../world/turkey';
/** Local z of each cell's east-west road. */
export const CELL_ROAD_Z = 48;
