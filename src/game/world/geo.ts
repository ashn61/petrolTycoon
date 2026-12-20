// World geography of the district being played: coastline, terrain height and biome colours.
// One continuous landscape: the sea along the north edge (coastal districts), hills inland,
// mountains at the rim. Roads and station plots are always flat (height 0).
// setWorldLayout() switches the whole geography to another district.

import { CELL_ROAD_Z, type CellTheme } from '../config/regions';
import { CELL, COLS, ROWS, districtLayout, DEFAULT_DISTRICT, type DistrictLayout } from './turkey';

export const SEA_LEVEL = -0.25;
/** World z of the east-west road of each grid row. */
export const ROW_ROADS = ROWS.map((z) => z + CELL_ROAD_Z);
/** World x of the north-south avenues (between the plot columns). */
export const AVENUES = COLS.slice(0, -1).map((x) => x + CELL / 2);
export const COASTAL_ROAD_Z = ROW_ROADS[0];
/** Playable area (camera target limits). */
export const MAP_MIN_X = COLS[0] - CELL / 2;
export const MAP_MAX_X = COLS[COLS.length - 1] + CELL / 2;
export const MAP_MIN_Z = ROWS[0] - CELL / 2;
export const MAP_MAX_Z = ROWS[ROWS.length - 1] + CELL / 2;
/** Where the mountains around the map begin. */
const RIM_X = MAP_MAX_X + 90;
const RIM_Z = MAP_MAX_Z + 70;

/** The district currently shown (live bindings: importers always see the current one). */
export let LAYOUT: DistrictLayout = districtLayout(DEFAULT_DISTRICT);
export let CELLS: Cell[] = [];
export let COASTAL = false;
/** The district's lake (far away and empty when there is none). */
export let LAKE = { x: 0, z: 1e6, r: 0 };
export let HAS_LAKE = false;
let MOUNT = 1;
let ARID = 0;
let NOISE_DX = 0;
let NOISE_DZ = 0;

/** Switch the geography to a district (clears the road network caches). */
export function setWorldLayout(L: DistrictLayout) {
  LAYOUT = L;
  CELLS = L.cells.map((c) => ({ x: c.x, z: c.z, theme: c.theme }));
  COASTAL = L.coastal;
  HAS_LAKE = !!L.lake;
  LAKE = L.lake ?? { x: 0, z: 1e6, r: 0 };
  MOUNT = L.profile.mountains;
  ARID = L.profile.aridity;
  NOISE_DX = (L.id % 97) * 53.7;
  NOISE_DZ = (L.id % 89) * 41.3;
  ROADS_CACHE = null;
  INDEX = null;
}

/** z of the coastline at x (sea is north of it, i.e. smaller z); far away inland. */
export function coastZ(x: number): number {
  if (!COASTAL) return -1e5;
  return ROWS[0] - 98 + 10 * Math.sin(x / 90) + 6 * Math.sin(x / 37 + 1.3) + 4 * Math.sin(x / 13 + 0.4);
}

// ---------------------------------------------------------------- noise
function hash(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function valueNoise(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
export function fbm(x: number, z: number) {
  return valueNoise(x / 140, z / 140) * 0.55 + valueNoise(x / 60 + 7, z / 60 + 3) * 0.3 + valueNoise(x / 23 + 1, z / 23 + 9) * 0.15;
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- biomes
interface Cell {
  x: number;
  z: number;
  theme: CellTheme;
}

const HILLS: Record<CellTheme, number> = { city: 3, industrial: 1, suburban: 5, coast: 6, village: 11, forest: 20, highway: 14, lake: 10 };
const COLORS: Record<CellTheme, [number, number, number]> = {
  city: [0.53, 0.72, 0.37],
  industrial: [0.62, 0.6, 0.5],
  suburban: [0.6, 0.76, 0.4],
  coast: [0.6, 0.75, 0.42],
  village: [0.47, 0.69, 0.29],
  forest: [0.33, 0.53, 0.24],
  highway: [0.72, 0.7, 0.42],
  lake: [0.52, 0.73, 0.38],
};
const SAND: [number, number, number] = [0.9, 0.84, 0.64];
const WET_SAND: [number, number, number] = [0.66, 0.6, 0.44];
const ROCK: [number, number, number] = [0.55, 0.53, 0.47];
/** dry steppe grass of Central / Eastern / South-eastern Anatolia */
const STEPPE: [number, number, number] = [0.74, 0.66, 0.4];

/** Normalised influence of each grid cell at a point (smooth, so biomes blend). */
function weights(x: number, z: number): number[] {
  const w = CELLS.map((c) => {
    const dx = (x - c.x) / 175;
    const dz = (z - c.z) / 175;
    return Math.exp(-(dx * dx + dz * dz));
  });
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  return w.map((v) => v / sum);
}


/** 0 on station plots, road junctions and the lake shore, rising to 1 in open country (roads excluded). */
function plotOpenness(x: number, z: number): number {
  let d = Infinity;
  for (const c of CELLS) {
    // plot, rest area and roadside buildings of every cell
    const lx = x - c.x;
    const lz = z - c.z;
    const ox = Math.max(-135 - lx, 0, lx - 160);
    const oz = Math.max(-50 - lz, 0, lz - 58);
    d = Math.min(d, Math.hypot(ox, oz));
  }
  for (const [jx, jz] of JUNCTIONS) d = Math.min(d, Math.max(0, Math.hypot(x - jx, z - jz) - 14));
  d = Math.min(d, Math.max(0, Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r - 10));
  return smooth(12, 70, d);
}

/** 0 on roads / station plots / the lake shore, rising to 1 in open country. */
export function openness(x: number, z: number): number {
  const r = nearestRoad(x, z);
  const ro = r ? smooth(r.half + 3, r.half + 40, r.dist) : 1;
  return Math.min(plotOpenness(x, z), ro);
}

/** Terrain height without the roads cut in. */
function baseHeight(x: number, z: number): number {
  const d = z - coastZ(x); // > 0 inland
  if (d < 0) return Math.max(-9, -0.6 + d * 0.08); // sea floor
  if (d < 25) return -0.6 + (d / 25) * 0.6; // beach slope
  // lake bowl
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < LAKE.r) return -0.4 - 3 * (1 - ld / LAKE.r);
  const w = weights(x, z);
  let amp = 0;
  CELLS.forEach((c, i) => (amp += w[i] * HILLS[c.theme]));
  const n = fbm(x + NOISE_DX, z + NOISE_DZ);
  const h = amp * (0.55 + MOUNT * 0.6) * Math.max(0, n - 0.3) * 2;
  // mountains around the map rim (and in the north when there is no sea)
  const rim = Math.max(Math.abs(x) - RIM_X, z - RIM_Z, COASTAL ? -1e9 : -RIM_Z - z);
  const mountains = smooth(0, 520, rim) * (22 + 70 * MOUNT * fbm(x * 0.6 + 50 + NOISE_DX, z * 0.6 + NOISE_DZ)) * (COASTAL ? smooth(40, 260, d) : 1);
  return (h + mountains) * plotOpenness(x, z) * (COASTAL ? smooth(25, 90, d) : 1);
}

/** Terrain height (m) at a world position: the landscape with the roads graded into it. */
export function heightAt(x: number, z: number): number {
  const b = baseHeight(x, z);
  const r = nearestRoad(x, z);
  if (!r) return b;
  const t = smooth(r.half + 1.5, r.half + 26, r.dist);
  return r.h + (b - r.h) * t;
}

/** Vertex colour of the terrain at a world position. */
export function colorAt(x: number, z: number, h: number): [number, number, number] {
  const d = z - coastZ(x);
  if (d < 0) {
    // sea floor: sand in the shallows, deep blue further out (shows through the water)
    const t = smooth(0, 70, -d);
    return [WET_SAND[0] * (1 - t) + 0.08 * t, WET_SAND[1] * (1 - t) + 0.22 * t, WET_SAND[2] * (1 - t) + 0.36 * t];
  }
  if (d < 14) return WET_SAND;
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r;
  if (ld < 0) return [0.35, 0.42, 0.3];
  if (ld < 7) return SAND;
  if (d < 40) return SAND;
  const w = weights(x, z);
  const c: [number, number, number] = [0, 0, 0];
  CELLS.forEach((cell, i) => {
    const col = COLORS[cell.theme];
    c[0] += col[0] * w[i];
    c[1] += col[1] * w[i];
    c[2] += col[2] * w[i];
  });
  // steppe: yellowed grass, patchy
  const dry = ARID * (0.55 + 0.45 * fbm(x * 0.7 + 900, z * 0.7)) * 0.85;
  for (let k = 0; k < 3; k++) c[k] = c[k] * (1 - dry) + STEPPE[k] * dry;
  // sand fading into grass behind the beach
  const beach = 1 - smooth(40, 70, d);
  // rock on high mountain slopes
  const rock = smooth(20, 55, h);
  const v = 0.9 + fbm(x * 3, z * 3) * 0.2; // patchy variation
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    let col = c[k] * (1 - beach) + SAND[k] * beach;
    col = col * (1 - rock) + ROCK[k] * rock;
    out[k] = Math.min(1, col * v);
  }
  return out;
}

/** Distance inland from the coast where the terrain meets sea level. */
export const WATERLINE_D = 25 * (1 - SEA_LEVEL / -0.6);
/** Local z (relative to a cell origin) of the waterline at local x. */
export const localCoast = (ox: number, oz: number, lx: number) => coastZ(ox + lx) + WATERLINE_D - oz;

const TREE_DENSITY: Record<CellTheme, number> = { forest: 0.75, lake: 0.22, village: 0.06, coast: 0.07, suburban: 0.06, highway: 0.05, city: 0.04, industrial: 0.02 };
/** Probability (0..1) of a wild tree at a point: biome density, clustered by noise, none on roads/plots/water. */
export function treeDensity(x: number, z: number): number {
  const d = z - coastZ(x);
  if (d < 45) return 0;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 12) return 0;
  const w = weights(x, z);
  let dens = 0;
  CELLS.forEach((c, i) => (dens += w[i] * TREE_DENSITY[c.theme]));
  const cluster = smooth(0.35, 0.7, fbm(x * 1.7 + 300 + NOISE_DX, z * 1.7 - 200));
  const rim = Math.max(Math.abs(x) - RIM_X, z - RIM_Z, COASTAL ? -1e9 : -RIM_Z - z);
  dens = Math.max(dens, 0.35 * (1 - ARID * 0.7) * smooth(0, 200, rim)); // wooded mountain feet
  return dens * (1 - ARID * 0.55) * cluster * 1.6 * smooth(0.2, 0.6, openness(x, z));
}

// ---------------------------------------------------------------- road network
export interface RoadPoint {
  x: number;
  z: number;
  h: number;
}
export interface Road {
  id: string;
  kind: 'main' | 'lane';
  width: number;
  pts: RoadPoint[];
  /** draw a sidewalk on the +z side (row roads through the towns) */
  sidewalk?: boolean;
}

const LAST_ROW = ROW_ROADS[ROW_ROADS.length - 1];
/** Country lanes: [id, start x, start road z, direction (+1 south / -1 north)]. */
const LANES: [string, number, number, number][] = [
  ['s1', COLS[1] + 130, LAST_ROW, 1],
  ['s2', COLS[3] + 130, LAST_ROW, 1],
  ['n1', COLS[2] + 130, ROW_ROADS[0], -1],
];
/** Avenue/row crossings and lane junctions: always level ground. */
const JUNCTIONS: [number, number][] = [...AVENUES.flatMap((x) => ROW_ROADS.map((z) => [x, z] as [number, number])), ...LANES.map(([, x, z]) => [x, z] as [number, number])];

/** Catmull-Rom through control points, resampled every `step` metres. */
function spline(ctrl: [number, number][], step = 6): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  const last = ctrl[ctrl.length - 1];
  out.push({ x: last[0], z: last[1] });
  return out;
}

/** Heights along a road: the terrain smoothed along its length, level at plots and junctions. */
function profile(pts: { x: number; z: number }[]): RoadPoint[] {
  let h = pts.map((p) => baseHeight(p.x, p.z));
  for (let pass = 0; pass < 4; pass++) {
    const win = 6;
    h = h.map((_, i) => {
      let sum = 0;
      let n = 0;
      for (let k = -win; k <= win; k++) {
        const j = Math.min(h.length - 1, Math.max(0, i + k));
        sum += h[j];
        n++;
      }
      return sum / n;
    });
  }
  return pts.map((p, i) => ({ x: p.x, z: p.z, h: Math.max(0, h[i]) * smooth(0, 0.35, plotOpenness(p.x, p.z)) }));
}

function buildRoads(): Road[] {
  const roads: Road[] = [];
  const X0 = -1400;
  const X1 = 1400;
  const EDGE = MAP_MAX_X;
  // rows: straight past the stations, winding into the hills beyond the map; the coastal
  // road (first row of a seaside district) stays dead straight along the shore
  ROW_ROADS.forEach((rz, i) => {
    const pts: { x: number; z: number }[] = [];
    const straight = i === 0 && COASTAL;
    for (let x = X0; x <= X1; x += straight ? 8 : 6) {
      const ax = Math.abs(x);
      const sgn = x < 0 ? 1 : -1;
      const wander = straight ? 0 : smooth(EDGE, EDGE + 125, ax) * (40 * Math.sin((ax - EDGE) / 75 + i) + 18 * Math.sin((ax - EDGE) / 29)) * sgn;
      pts.push({ x, z: rz + wander });
    }
    roads.push({ id: straight ? 'coastal' : `row${i}`, kind: 'main', width: 10, pts: profile(pts), sidewalk: true });
  });
  // avenues: winding between the rows, straight where they cross them
  AVENUES.forEach((ax, i) => {
    const pts: { x: number; z: number }[] = [];
    const zStart = COASTAL ? ROW_ROADS[0] : -1400;
    for (let z = zStart; z <= 1400; z += 6) {
      let env = 1;
      for (const rz of ROW_ROADS) env *= smooth(14, 75, Math.abs(z - rz));
      const k = i * 2.1;
      const beyond = smooth(LAST_ROW + 30, LAST_ROW + 420, z) + (COASTAL ? 0 : smooth(-ROW_ROADS[0] + 30, -ROW_ROADS[0] + 420, -z));
      const dx = env * (24 * Math.sin(z / 58 + k) + 9 * Math.sin(z / 21 + k * 1.7)) + beyond * 70 * Math.sin(z / 95 + k);
      pts.push({ x: ax + dx, z });
    }
    roads.push({ id: `ave${i + 1}`, kind: 'main', width: 10, pts: profile(pts) });
  });
  // country lanes over the hills
  for (const [id, x0, z0, dir] of LANES) {
    if (dir < 0 && COASTAL) continue; // the sea is there
    const ctrl: [number, number][] = [[x0, z0]];
    let z = z0;
    for (let k = 1; k <= 7; k++) {
      z += dir * (60 + ((k * 37) % 30));
      ctrl.push([x0 + (k % 2 ? 1 : -1) * (25 + ((k * 53) % 40)), z]);
    }
    roads.push({ id: `lane-${id}`, kind: 'lane', width: 6, pts: profile(spline(ctrl)) });
  }
  return roads;
}

// spatial index over road segments
const GRID = 40;
let ROADS_CACHE: Road[] | null = null;
let INDEX: Map<number, [Road, number][]> | null = null;
const key = (gx: number, gz: number) => (gx + 500) * 1000 + gz + 500;
export function roads(): Road[] {
  if (!ROADS_CACHE) {
    ROADS_CACHE = buildRoads();
    INDEX = new Map();
    for (const r of ROADS_CACHE)
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i];
        const b = r.pts[i + 1];
        const gx0 = Math.floor((Math.min(a.x, b.x) - 40) / GRID);
        const gx1 = Math.floor((Math.max(a.x, b.x) + 40) / GRID);
        const gz0 = Math.floor((Math.min(a.z, b.z) - 40) / GRID);
        const gz1 = Math.floor((Math.max(a.z, b.z) + 40) / GRID);
        for (let gx = gx0; gx <= gx1; gx++)
          for (let gz = gz0; gz <= gz1; gz++) {
            const k = key(gx, gz);
            let l = INDEX.get(k);
            if (!l) INDEX.set(k, (l = []));
            l.push([r, i]);
          }
      }
  }
  return ROADS_CACHE;
}
let building = false;
/** Nearest road within ~40 m: distance to its centre line, its height there and half width. */
export function nearestRoad(x: number, z: number): { dist: number; h: number; half: number; road: Road } | null {
  if (building) return null; // road profiles are computed from the road-free terrain
  if (!INDEX) {
    building = true;
    roads();
    building = false;
  }
  const l = INDEX!.get(key(Math.floor(x / GRID), Math.floor(z / GRID)));
  if (!l) return null;
  let best: { dist: number; h: number; half: number; road: Road } | null = null;
  for (const [r, i] of l) {
    const a = r.pts[i];
    const b = r.pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const L = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / L));
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d > 40) continue;
    // prefer the main road at junctions
    const score = d - (r.kind === 'main' ? 0.5 : 0);
    if (!best || score < best.dist - (best.road.kind === 'main' ? 0.5 : 0)) best = { dist: d, h: a.h + (b.h - a.h) * t, half: r.width / 2, road: r };
  }
  return best;
}

setWorldLayout(LAYOUT);
