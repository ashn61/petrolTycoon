// Station map layout (meters). +x = east, +z = south (towards the road / camera).

export interface Vec2 {
  x: number;
  z: number;
}
export const v2 = (x: number, z: number): Vec2 => ({ x, z });

export const ROAD = {
  z: 48,
  eastLaneZ: 46, // customers arrive on this lane, travelling +x
  westLaneZ: 50, // decorative traffic, travelling -x
  minX: -150, // local segment of the shared highway (sites are 300 m apart)
  maxX: 150,
  width: 10,
};

export const ENTRANCE_X = -30;
export const EXIT_X = 56;
export const QUEUE_SLOTS: Vec2[] = [v2(ENTRANCE_X, 18), v2(ENTRANCE_X, 24.5), v2(ENTRANCE_X, 31), v2(ENTRANCE_X, 37.5)];

export const ISLAND_Z = [7, -7, -21];
export const PUMP_X = 0;
/** Lane z of pump index i (2 pumps per island). */
export const pumpLaneZ = (i: number) => ISLAND_Z[Math.floor(i / 2)] + (i % 2 === 0 ? 3 : -3);
export const MAX_PUMPS = 6;

export const MARKET = { minX: 25, maxX: 47, minZ: -13, maxZ: -2 };
export const PARKING_Z = 3.5;
export const PARKING_ROW_Z = 8.5;
export const PARKING_X = [28, 33, 38, 43, 48];
export const parkingSpots = (marketLevel: number) => (marketLevel >= 3 ? 5 : marketLevel >= 2 ? 4 : 3);

export const WASH = { minX: 27, maxX: 41, minZ: 19.5, maxZ: 26.5, laneZ: 23, bayX: 34 };
export const WASH_QUEUE: Vec2[] = [v2(21, 23), v2(15, 23)];

export const SERVICE = { minX: -70, maxX: -46, minZ: -6, maxZ: 8, bays: [v2(-63, 2), v2(-53, 2)], laneX: -58 };

export const TANKS = { minX: -22, maxX: -6, minZ: 22, maxZ: 34, dock: v2(-14, 27) };

export const LAND = {
  core: { minX: -40, maxX: 62, minZ: -14, maxZ: 42 },
  north: { minX: -40, maxX: 62, minZ: -40, maxZ: -14 },
  west: { minX: -80, maxX: -40, minZ: -40, maxZ: 42 },
  east: { minX: 62, maxX: 104, minZ: -40, maxZ: 42 },
};

/** Replace interior corners with quadratic bezier arcs for smooth driving. */
export function smoothPath(points: Vec2[], radius = 4, segments = 5): Vec2[] {
  if (points.length < 3) return points.slice();
  const out: Vec2[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const d0 = Math.hypot(p1.x - p0.x, p1.z - p0.z);
    const d1 = Math.hypot(p2.x - p1.x, p2.z - p1.z);
    if (d0 < 0.01 || d1 < 0.01) {
      out.push(p1);
      continue;
    }
    // skip nearly straight corners
    const dot = ((p1.x - p0.x) * (p2.x - p1.x) + (p1.z - p0.z) * (p2.z - p1.z)) / (d0 * d1);
    if (dot > 0.995) {
      out.push(p1);
      continue;
    }
    const r = Math.min(radius, d0 * 0.5, d1 * 0.5);
    const a = v2(p1.x + ((p0.x - p1.x) / d0) * r, p1.z + ((p0.z - p1.z) / d0) * r);
    const b = v2(p1.x + ((p2.x - p1.x) / d1) * r, p1.z + ((p2.z - p1.z) / d1) * r);
    for (let k = 0; k <= segments; k++) {
      const t = k / segments;
      const u = 1 - t;
      out.push(v2(u * u * a.x + 2 * u * t * p1.x + t * t * b.x, u * u * a.z + 2 * u * t * p1.z + t * t * b.z));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
