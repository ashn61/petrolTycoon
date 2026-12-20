// Fills the open land between the built-up areas: crop fields, pastures with fences and animals,
// orchards, farmsteads, bushes, wind turbines on hills and power lines along the avenues.
// Everything is deterministic and mostly instanced / merged, so it stays cheap.

import * as THREE from 'three';
import { memo, useEffect, useMemo, useRef } from 'react';
import type { CellTheme } from '../game/config/regions';
import { CELLS, COASTAL, LAKE, LAYOUT, MAP_MAX_X, MAP_MAX_Z, MAP_MIN_X, MAP_MIN_Z, coastZ, heightAt, openness, roads, treeDensity } from '../game/world/geo';
import { Prop, useNearCamera, type PropSpec } from './Props';

// ---------------------------------------------------------------- deterministic helpers
function rng(seed: number) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length];

function cellAt(x: number, z: number) {
  let best = CELLS[0];
  let bd = Infinity;
  for (const c of CELLS) {
    const d = Math.max(Math.abs(x - c.x), Math.abs(z - c.z));
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/** Areas already used by a cell's own scenery (local z ranges), so the countryside stays out. */
function builtUp(theme: CellTheme, lx: number, lz: number) {
  switch (theme) {
    case 'city':
    case 'industrial':
      return lz > -150 && lz < 160;
    case 'suburban':
      return lz > -60 && lz < 125;
    case 'coast':
      return lz > -60 && lz < 160;
    case 'village':
      return Math.abs(lx) < 175 && lz > -180 && lz < 180; // koy fields / Bağlar vineyard
    case 'lake':
      return lz > -60 && lz < 215;
    case 'forest':
      return lz > -60 && lz < 62;
    case 'highway':
      return lz > -70 && lz < 70;
    default:
      return lz > -60 && lz < 62;
  }
}

// ---------------------------------------------------------------- parcels
type ParcelKind = 'field' | 'pasture' | 'orchard' | 'farm' | 'meadow';
interface Parcel {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: ParcelKind;
  seed: number;
  theme: CellTheme;
}

const PARCEL = 48;
function makeParcels(): Parcel[] {
  const out: Parcel[] = [];
  const r = rng(424242 + LAYOUT.id);
  for (let x = MAP_MIN_X - 150; x <= MAP_MAX_X + 150; x += PARCEL)
    for (let z = COASTAL ? MAP_MIN_Z : MAP_MIN_Z - 150; z <= MAP_MAX_Z + 150; z += PARCEL) {
      const px = x + (r() - 0.5) * 6;
      const pz = z + (r() - 0.5) * 6;
      const roll = r();
      const seed = Math.floor(r() * 1e6);
      const w = 36 + r() * 8;
      const d = 34 + r() * 10;
      if (pz - coastZ(px) < 75) continue;
      if (Math.hypot(px - LAKE.x, pz - LAKE.z) < LAKE.r + 40) continue;
      // all four corners must be open country
      let ok = true;
      for (const [cx, cz] of [[px - w / 2, pz - d / 2], [px + w / 2, pz - d / 2], [px - w / 2, pz + d / 2], [px + w / 2, pz + d / 2], [px, pz]])
        if (openness(cx, cz) < 0.55 || treeDensity(cx, cz) > 0.35 || heightAt(cx, cz) > 30) ok = false;
      if (!ok) continue;
      const cell = cellAt(px, pz);
      if (cell.theme === 'forest') continue;
      if (builtUp(cell.theme, px - cell.x, pz - cell.z)) continue;
      let kind: ParcelKind;
      if (cell.theme === 'highway') kind = roll < 0.45 ? 'field' : roll < 0.7 ? 'meadow' : roll < 0.88 ? 'pasture' : 'farm';
      else if (cell.theme === 'coast' || cell.theme === 'suburban') kind = roll < 0.35 ? 'orchard' : roll < 0.65 ? 'field' : roll < 0.85 ? 'meadow' : 'farm';
      else kind = roll < 0.42 ? 'field' : roll < 0.62 ? 'pasture' : roll < 0.78 ? 'orchard' : roll < 0.9 ? 'farm' : 'meadow';
      out.push({ x: px, z: pz, w, d, kind, seed, theme: cell.theme });
    }
  return out;
}

// crop colours (sRGB): wheat, young wheat, corn, plowed soil, sunflower, lavender, clover, barley
const CROPS = ['#c49a2c', '#5e9a2a', '#3f7a1f', '#6e4a2c', '#d7ae16', '#8573bd', '#4d8a38', '#b48a3a'];

/** All crop fields merged into one draped, vertex-coloured mesh with furrow stripes. */
function fieldGeometry(parcels: Parcel[]) {
  const pos: number[] = [];
  const col: number[] = [];
  const c1 = new THREE.Color();
  const c2 = new THREE.Color();
  const tmp = new THREE.Color();
  for (const p of parcels) {
    if (p.kind !== 'field' && p.kind !== 'farm') continue;
    const r = rng(p.seed);
    const crop = p.theme === 'coast' || p.theme === 'suburban' ? pick(r, [5, 5, 1, 0, 4]) : p.theme === 'highway' ? pick(r, [0, 0, 7, 3, 4]) : Math.floor(r() * CROPS.length);
    c1.set(CROPS[crop]);
    c2.copy(c1).multiplyScalar(0.8);
    const alongX = r() < 0.5;
    const w = p.kind === 'farm' ? p.w * 0.55 : p.w;
    const x0 = p.x - p.w / 2;
    const z0 = p.z - p.d / 2;
    const strip = 3;
    const seg = 6;
    const nS = Math.floor((alongX ? p.d : w) / strip);
    for (let s = 0; s < nS; s++) {
      tmp.copy(s % 2 ? c1 : c2);
      const along = alongX ? w : p.d;
      for (let t = 0; t < along; t += seg) {
        const t1 = Math.min(along, t + seg);
        const q = alongX
          ? [[x0 + t, z0 + s * strip], [x0 + t1, z0 + s * strip], [x0 + t1, z0 + (s + 1) * strip], [x0 + t, z0 + (s + 1) * strip]]
          : [[x0 + s * strip, z0 + t], [x0 + (s + 1) * strip, z0 + t], [x0 + (s + 1) * strip, z0 + t1], [x0 + s * strip, z0 + t1]];
        const v = q.map(([x, z]) => [x, heightAt(x, z) + 0.07, z]);
        for (const i of [0, 2, 1, 0, 3, 2]) {
          pos.push(...v[i]);
          col.push(tmp.r, tmp.g, tmp.b);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- instanced helpers
interface Inst {
  p: [number, number, number];
  s: [number, number, number];
  r?: number;
  c?: string;
}
function Instanced({ items, geo, color, cast = true }: { items: Inst[]; geo: THREE.BufferGeometry; color?: string; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p);
      o.rotation.set(0, it.r ?? 0, 0);
      o.scale.set(...it.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (it.c) m.setColorAt(i, c.set(it.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} castShadow={cast} receiveShadow>
      <meshStandardMaterial color={color ?? '#ffffff'} roughness={0.95} flatShading />
    </instancedMesh>
  );
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const ballGeo = new THREE.IcosahedronGeometry(1, 0);
const trunkGeo = new THREE.CylinderGeometry(0.25, 0.32, 1, 5).translate(0, 0.5, 0);
const roofGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateX(-Math.PI / 2); // triangular prism, ridge along z

const COWS = ['#f5f5f4', '#3f2a1d', '#7c4a2a', '#1c1917', '#a16207'];

// ---------------------------------------------------------------- component
export const Countryside = memo(function Countryside() {
  const data = useMemo(() => {
    const parcels = makeParcels();
    const fields = fieldGeometry(parcels);
    const posts: Inst[] = [];
    const rails: Inst[] = [];
    const bodies: Inst[] = [];
    const heads: Inst[] = [];
    const crowns: Inst[] = [];
    const trunks: Inst[] = [];
    const bushes: Inst[] = [];
    const barns: Inst[] = [];
    const roofs: Inst[] = [];
    const silos: Inst[] = [];
    const houses: { x: number; z: number; props: PropSpec[] }[] = [];
    const turbines: PropSpec[] = [];
    const H = heightAt;

    for (const p of parcels) {
      const r = rng(p.seed + 7);
      const x0 = p.x - p.w / 2;
      const x1 = p.x + p.w / 2;
      const z0 = p.z - p.d / 2;
      const z1 = p.z + p.d / 2;
      if (p.kind === 'pasture') {
        // fence around, cows or sheep inside
        for (let x = x0; x <= x1; x += 4) for (const z of [z0, z1]) posts.push({ p: [x, H(x, z), z], s: [0.18, 1.3, 0.18] });
        for (let z = z0 + 4; z < z1; z += 4) for (const x of [x0, x1]) posts.push({ p: [x, H(x, z), z], s: [0.18, 1.3, 0.18] });
        for (let x = x0; x < x1; x += 4) for (const z of [z0, z1]) rails.push({ p: [x + 2, H(x + 2, z) + 0.85, z], s: [4, 0.12, 0.08] });
        for (let z = z0; z < z1; z += 4) for (const x of [x0, x1]) rails.push({ p: [x, H(x, z + 2) + 0.85, z + 2], s: [0.08, 0.12, 4] });
        const sheep = r() < 0.45;
        const n = 5 + Math.floor(r() * 8);
        for (let i = 0; i < n; i++) {
          const x = x0 + 4 + r() * (p.w - 8);
          const z = z0 + 4 + r() * (p.d - 8);
          const rot = r() * 6.28;
          const y = H(x, z);
          if (sheep) {
            bodies.push({ p: [x, y + 0.35, z], s: [0.9, 0.75, 1.3], r: rot, c: r() < 0.1 ? '#292524' : '#f1efe9' });
            heads.push({ p: [x + Math.sin(rot) * 0.8, y + 0.65, z + Math.cos(rot) * 0.8], s: [0.4, 0.4, 0.45], r: rot, c: '#292524' });
          } else {
            bodies.push({ p: [x, y + 0.55, z], s: [1, 1, 2.1], r: rot, c: pick(r, COWS) });
            heads.push({ p: [x + Math.sin(rot) * 1.25, y + 1.05, z + Math.cos(rot) * 1.25], s: [0.6, 0.6, 0.7], r: rot, c: '#e7e5e4' });
          }
        }
        // a shade tree
        const tx = x0 + 6 + r() * (p.w - 12);
        const tz = z0 + 6 + r() * (p.d - 12);
        trunks.push({ p: [tx, H(tx, tz), tz], s: [1.4, 3, 1.4] });
        crowns.push({ p: [tx, H(tx, tz) + 5, tz], s: [3.6, 3, 3.6], c: '#3d6b22' });
      } else if (p.kind === 'orchard') {
        const fruit = pick(r, ['#4a7c23', '#3f7a2a', '#5b8a2a', '#5d7f1f']);
        for (let x = x0 + 3; x < x1 - 2; x += 5.5)
          for (let z = z0 + 3; z < z1 - 2; z += 5.5) {
            const y = H(x, z);
            const s = 1.5 + r() * 0.5;
            trunks.push({ p: [x, y, z], s: [0.9, 1.6, 0.9] });
            crowns.push({ p: [x, y + 2.4, z], s: [s, s * 0.9, s], c: r() < 0.15 ? '#9a3412' : fruit });
          }
      } else if (p.kind === 'farm') {
        // farmhouse (Kenney) + barn + silo on the free half of the parcel (crops on the other half)
        const fx = p.x + p.w * 0.25;
        const fz = p.z;
        const y = H(fx, fz);
        const rot = (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.2;
        barns.push({ p: [fx - 2, y, fz + 6], s: [9, 5, 13], r: rot, c: pick(r, ['#9f1d1d', '#a1462a', '#7c2d12', '#b45309']) });
        roofs.push({ p: [fx - 2, y + 5 + 1.6, fz + 6], s: [5.6, 3.2, 13.4], r: rot, c: '#44403c' });
        silos.push({ p: [fx + 6, y, fz + 10], s: [2.2, 11, 2.2], c: '#d6d3d1' });
        houses.push({
          x: fx,
          z: fz,
          props: [{ kit: 'city-suburban', name: `building-type-${pick(r, 'abcdefghijklmnop'.split(''))}`, p: [fx + 2, y, fz - 10], r: r() * 6.28, s: 10, paint: pick(r, ['#f5e6c8', '#f2d0a4', '#e9b384', '#f8fafc', '#e7d3b5', '#fde68a']) }],
        });
        for (let i = 0; i < 5; i++) {
          const tx = fx - 10 + r() * 20;
          const tz = fz - 18 + r() * 6;
          trunks.push({ p: [tx, H(tx, tz), tz], s: [1.2, 2.6, 1.2] });
          crowns.push({ p: [tx, H(tx, tz) + 4.3, tz], s: [2.8, 2.6, 2.8], c: '#3f6d24' });
        }
      } else if (p.kind === 'meadow') {
        for (let i = 0; i < 14; i++) {
          const x = x0 + r() * p.w;
          const z = z0 + r() * p.d;
          const s = 0.8 + r() * 1.4;
          bushes.push({ p: [x, H(x, z) + s * 0.4, z], s: [s * 1.3, s, s * 1.3], r: r() * 6, c: pick(r, ['#4d7c2a', '#3f6b22', '#65872d', '#b8693a', '#c9a227', '#a86a9a']) });
        }
      }
      // hedge along one edge of most parcels
      if (p.kind !== 'pasture' && r() < 0.6) {
        const z = r() < 0.5 ? z0 - 2 : z1 + 2;
        for (let x = x0; x <= x1; x += 2.6) bushes.push({ p: [x, H(x, z) + 0.6, z], s: [1.6, 1.3, 1.6], r: r() * 6, c: pick(r, ['#2f5d1c', '#3a6b22', '#467a28']) });
      }
      // wind turbines on the higher ground of the steppe / farmland
      if ((p.theme === 'highway' || p.theme === 'lake') && H(p.x, p.z) > 9 && r() < 0.3) turbines.push({ kit: 'city-industrial', name: 'windmill', p: [p.x, H(p.x, p.z), p.z], r: Math.PI, s: 16 });
    }

    // scattered bushes over all open land
    const r = rng(99 + LAYOUT.id);
    for (let x = MAP_MIN_X - 170; x < MAP_MAX_X + 170; x += 11)
      for (let z = COASTAL ? MAP_MIN_Z : MAP_MIN_Z - 170; z < MAP_MAX_Z + 170; z += 11) {
        const px = x + r() * 9;
        const pz = z + r() * 9;
        const o = openness(px, pz);
        if (o < 0.4 || pz - coastZ(px) < 50 || r() > 0.09 * o) continue;
        if (Math.hypot(px - LAKE.x, pz - LAKE.z) < LAKE.r + 6) continue;
        const s = 0.7 + r() * 1.2;
        bushes.push({ p: [px, heightAt(px, pz) + s * 0.4, pz], s: [s * 1.3, s, s * 1.3], r: r() * 6, c: pick(r, ['#3d6b22', '#4d7c2a', '#2f5d1c', '#5f7f2a']) });
      }

    // power lines along the avenues
    const poles: PropSpec[] = [];
    for (const rd of roads()) {
      if (!rd.id.startsWith('ave') && !rd.id.startsWith('lane')) continue;
      for (let i = 4; i < rd.pts.length - 1; i += rd.kind === 'lane' ? 8 : 7) {
        const a = rd.pts[i - 1];
        const b = rd.pts[i + 1];
        const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = -(b.z - a.z) / L;
        const nz = (b.x - a.x) / L;
        const px = rd.pts[i].x + nx * (rd.width / 2 + 3);
        const pz = rd.pts[i].z + nz * (rd.width / 2 + 3);
        poles.push({ kit: 'city-roads', name: 'electricity-pole', p: [px, heightAt(px, pz), pz], r: Math.atan2(b.x - a.x, b.z - a.z), s: 13 });
      }
    }

    return { fields, posts, rails, bodies, heads, crowns, trunks, bushes, barns, roofs, silos, houses, turbines, poles };
  }, []);
  const fieldMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), []);
  return (
    <group>
      <mesh geometry={data.fields} material={fieldMat} receiveShadow />
      <Instanced items={data.posts} geo={boxGeo} color="#6b4a2b" />
      <Instanced items={data.rails} geo={boxGeo} color="#8b6a43" cast={false} />
      <Instanced items={data.bodies} geo={boxGeo} />
      <Instanced items={data.heads} geo={boxGeo} />
      <Instanced items={data.trunks} geo={trunkGeo} color="#6b4423" />
      <Instanced items={data.crowns} geo={ballGeo} />
      <Instanced items={data.bushes} geo={ballGeo} />
      <Instanced items={data.barns} geo={boxGeo} />
      <Instanced items={data.roofs} geo={roofGeo} />
      <Instanced items={data.silos} geo={trunkGeo} />
      {data.houses.map((h, i) => (
        <NearProps key={i} x={h.x} z={h.z} props={h.props} />
      ))}
      <NearProps x={0} z={0} props={data.poles} range={2000} />
      {data.turbines.map((t, i) => (
        <NearProps key={`t${i}`} x={t.p[0]} z={t.p[2]} props={[t]} range={700} />
      ))}
    </group>
  );
});

function NearProps({ x, z, props, range = 420 }: { x: number; z: number; props: PropSpec[]; range?: number }) {
  const near = useNearCamera(x, z, range);
  if (!near) return null;
  return (
    <group>
      {props.map((p, i) => (
        <Prop key={i} {...p} />
      ))}
    </group>
  );
}

