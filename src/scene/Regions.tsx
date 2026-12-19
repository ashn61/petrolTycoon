// Regions along the highway: themed Kenney scenery, owned stations, and land for sale.

import * as THREE from 'three';
import { memo, useEffect, useMemo, useRef } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useShallow } from 'zustand/react/shallow';
import { FILLER_CELLS, REGIONS, type CellTheme, type RegionConfig, type RegionTheme } from '../game/config/regions';
import { useGame } from '../game/store';
import { worldFor } from '../game/world/world';
import { LAND, ROAD } from '../game/world/layout';
import { levelOf } from '../game/derived';
import { mats, signTexture } from './materials';
import { Prop, preloadProps, useNearCamera, type PropSpec } from './Props';
import { StationSite } from './Station';
import { StationVehicles, StationTexts } from './Dynamic';
import { RivalSite } from './RivalSite';
import { rivalOf } from '../game/config/rivals';
import { FishingHarbor, LakeBoats, Port, SeaTraffic } from './Boats';
import { heightAt, nearestRoad } from '../game/world/geo';

// ---------------------------------------------------------------- deterministic scenery
function rng(seed: number) {
  let s = Math.abs(Math.floor(seed)) % 2147483646 + 1; // always positive
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length];
const letters = (s: string) => s.split('');

// wall paints: warm Mediterranean house tones, and muted city facades
const HOUSE_PAINTS = ['#f5e6c8', '#f2d0a4', '#e9b384', '#f4c2b0', '#d97757', '#fde68a', '#c7e3d4', '#b8d4e8', '#e8dff5', '#f8fafc', '#e7d3b5', '#a7c4a0', '#f0a9a0', '#d6c4a8'];
const CITY_PAINTS = ['#e2e8f0', '#cbd5e1', '#d6c4a8', '#c9a27e', '#b45f45', '#94a3b8', '#f1e4c8', '#8fa9bf', '#a3b18a', '#e5c7a0', '#6b7280'];
const INDUSTRY_PAINTS = ['#cbd5e1', '#94a3b8', '#b6c3cf', '#c9b79c', '#8aa1b1', '#d4d4d8', '#a8a29e'];

const FACE_ROAD_FAR = Math.PI; // buildings across the road face -z (towards the road)
const FACE_ROAD_NEAR = 0;

function trees(r: () => number, n: number, x0: number, x1: number, z0: number, z1: number, out: PropSpec[]) {
  for (let i = 0; i < n; i++)
    out.push({ kit: 'city-suburban', name: r() < 0.6 ? 'tree-large' : 'tree-small', p: [x0 + r() * (x1 - x0), 0, z0 + r() * (z1 - z0)], r: r() * 6.28, s: 10 + r() * 5 });
}

function roadside(r: () => number, out: PropSpec[]) {
  // power line along the far side of the highway + a highway sign
  for (let x = -140; x <= 140; x += 35) out.push({ kit: 'city-roads', name: 'electricity-pole', p: [x, 0, ROAD.z + 9], r: Math.PI / 2, s: 13 });
  out.push({ kit: 'city-roads', name: 'sign-highway-wide', p: [-110 + r() * 20, 0, ROAD.z + 8.5], r: Math.PI, s: 12 });
}

export function sceneryFor(theme: RegionTheme, seed: number): PropSpec[] {
  // (themeExtras handles forest / coast / lake)
  const r = rng(seed);
  const out: PropSpec[] = [];
  roadside(r, out);
  switch (theme) {
    case 'forest':
    case 'coast':
    case 'lake':
      themeExtras(theme, r, out);
      break;
    case 'city': {
      // the camera looks from +z: keep that side low, put the skyline behind the station
      const shops = letters('abcdefghijklmn').map((c) => `building-${c}`);
      for (let x = -140; x <= 140; x += 15) out.push({ kit: 'city-commercial', name: pick(r, shops), p: [x, 0, 86], r: FACE_ROAD_FAR, s: 8, paint: pick(r, CITY_PAINTS) });
      for (let x = -135; x <= 135; x += 14) out.push({ kit: 'city-commercial', name: pick(r, shops), p: [x, 0, -62 - r() * 4], r: FACE_ROAD_NEAR, s: 11, paint: pick(r, CITY_PAINTS) });
      for (let x = -140; x <= 140; x += 22) out.push({ kit: 'city-commercial', name: `building-skyscraper-${pick(r, letters('abcde'))}`, p: [x + r() * 6, 0, -95 - r() * 20], r: 0, paint: pick(r, CITY_PAINTS) });
      trees(r, 12, -150, 150, 58, 64, out);
      break;
    }
    case 'suburban': {
      const houses = letters('abcdefghijklmnop').map((c) => `building-type-${c}`);
      for (let x = -140; x <= 140; x += 17) {
        out.push({ kit: 'city-suburban', name: pick(r, houses), p: [x, 0, 70], r: FACE_ROAD_FAR, s: 11, paint: pick(r, HOUSE_PAINTS) });
        out.push({ kit: 'city-suburban', name: 'fence-low', p: [x, 0, 62], r: 0, s: 11 });
      }
      for (let x = -140; x <= 140; x += 21) out.push({ kit: 'city-suburban', name: pick(r, houses), p: [x + 6, 0, 95], r: FACE_ROAD_FAR, s: 11, paint: pick(r, HOUSE_PAINTS) });
      trees(r, 26, -150, 150, 80, 110, out);
      // beach umbrellas on the sand behind the station
      for (let i = 0; i < 16; i++) out.push({ kit: 'city-commercial', name: 'detail-parasol-a', p: [-140 + r() * 280, 0, -62 - r() * 16], r: r() * 6.28, s: 7 });
      break;
    }
    case 'industrial': {
      // port-side industry: warehouses on the quay, factories and tanks inland
      const halls = letters('abcdefghij').map((c) => `building-${c}`);
      for (let x = -130; x <= 130; x += 30) out.push({ kit: 'city-industrial', name: pick(r, halls), p: [x, 0, 76], r: FACE_ROAD_FAR, s: 12, paint: pick(r, INDUSTRY_PAINTS) });
      for (let x = -140; x <= 140; x += 28) out.push({ kit: 'city-industrial', name: pick(r, halls), p: [x + 8, 0, -66], r: 0, s: 12, paint: pick(r, INDUSTRY_PAINTS) });
      for (let i = 0; i < 7; i++) out.push({ kit: 'city-industrial', name: r() < 0.5 ? 'detail-tank-large' : 'detail-tank', p: [-140 + i * 40 + r() * 10, 0, 112 + r() * 12], r: r() * 6.28, s: 12 });
      out.push({ kit: 'city-industrial', name: 'water-tower', p: [150, 0, 140], s: 13 });
      out.push({ kit: 'city-industrial', name: 'chimney-large', p: [-110, 0, 145], s: 14 });
      out.push({ kit: 'city-industrial', name: 'chimney-large', p: [60, 0, 150], s: 14 });
      break;
    }
    case 'highway': {
      for (let i = 0; i < 9; i++) out.push({ kit: 'city-industrial', name: 'windmill', p: [-140 + i * 35, 0, i % 2 ? 120 : -120], r: Math.PI, s: 16 });
      for (let x = -140; x <= 140; x += 30) out.push({ kit: 'city-roads', name: 'light-curved-double', p: [x, 0, ROAD.z], r: Math.PI / 2, s: 12 });
      out.push({ kit: 'city-commercial', name: 'building-skyscraper-b', p: [110, 0, -90], r: 0 });
      out.push({ kit: 'city-commercial', name: 'building-h', p: [-120, 0, -75], r: 0 });
      trees(r, 24, -150, 150, 62, 100, out);
      trees(r, 14, -150, 150, -70, -110, out);
      break;
    }
    case 'village': {
      const houses = letters('abcdefghijklmnop').map((c) => `building-type-${c}`);
      for (let i = 0; i < 7; i++) out.push({ kit: 'city-suburban', name: pick(r, houses), p: [-140 + r() * 280, 0, 72 + r() * 40], r: Math.PI + (r() - 0.5) * 0.8, s: 11, paint: pick(r, HOUSE_PAINTS) });
      for (let i = 0; i < 4; i++) out.push({ kit: 'city-suburban', name: pick(r, houses), p: [-140 + r() * 280, 0, -75 - r() * 40], r: (r() - 0.5) * 0.8, s: 11, paint: pick(r, HOUSE_PAINTS) });
      out.push({ kit: 'city-industrial', name: 'windmill', p: [-90, 0, 115], r: Math.PI, s: 15 });
      out.push({ kit: 'city-industrial', name: 'water-tower', p: [100, 0, -100], s: 11 });
      trees(r, 40, -150, 150, 60, 140, out);
      trees(r, 20, -150, 150, -60, -140, out);
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------- ground that follows the terrain
/** Bakes a flat XZ geometry onto the terrain (geometry is in mesh-local coords, mesh at [x,0,z] in a cell). */
function drape(g: THREE.BufferGeometry, wx: number, wz: number, lift: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(wx + pos.getX(i), wz + pos.getZ(i)) + lift);
  g.computeVertexNormals();
  return g;
}
function DrapedRect({ ox, oz, x, z, w, d, material, lift = 0.06, rot = 0 }: { ox: number; oz: number; x: number; z: number; w: number; d: number; material: THREE.Material; lift?: number; rot?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 5), Math.ceil(d / 5));
    g.rotateX(-Math.PI / 2);
    g.rotateY(rot);
    return drape(g, ox + x, oz + z, lift);
  }, [ox, oz, x, z, w, d, lift, rot]);
  return <mesh geometry={geo} material={material} position={[x, 0, z]} receiveShadow />;
}

const FIELD_COLORS = ['#a68a3a', '#5f8a2a', '#b39a4a', '#4f7a25', '#8f9a3a', '#7a6236'];
const fieldMats = FIELD_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
const vineMat = new THREE.MeshStandardMaterial({ color: '#4d7c2a', roughness: 1 });
const vineGeo = new THREE.BoxGeometry(1, 1.2, 1.4);

/** Patchwork of fields behind and in front of the road (village landscapes). */
function Fields({ ox, oz, seed }: { ox: number; oz: number; seed: number }) {
  const list = useMemo(() => {
    const r = rng(seed);
    const out: { x: number; z: number; w: number; d: number; k: number; rot: number }[] = [];
    for (const zc of [100, -105, 150]) for (let x = -150; x <= 150; x += 48) out.push({ x: x + r() * 6, z: zc + (r() - 0.5) * 10, w: 40 + r() * 6, d: 34 + r() * 14, k: Math.floor(r() * FIELD_COLORS.length), rot: (r() - 0.5) * 0.25 });
    return out;
  }, [seed]);
  return (
    <group>
      {list.map((f, i) => (
        <DrapedRect key={i} ox={ox} oz={oz} x={f.x} z={f.z} w={f.w} d={f.d} rot={f.rot} material={fieldMats[f.k]} />
      ))}
    </group>
  );
}

/** Vineyard rows (instanced), following the hills. */
function Vineyard({ ox, oz }: { ox: number; oz: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const out: [number, number, number][] = [];
    for (const [x0, z0, x1, z1] of [[-160, 80, 160, 170], [-160, -170, 160, -70]])
      for (let z = z0; z <= z1; z += 5) for (let x = x0; x <= x1; x += 3.2) out.push([x, heightAt(ox + x, oz + z), z]);
    return out;
  }, [ox, oz]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    spots.forEach(([x, y, z], i) => {
      o.position.set(x, y + 0.6, z);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [spots]);
  return <instancedMesh ref={ref} args={[vineGeo, vineMat, spots.length]} castShadow receiveShadow />;
}

function ThemeGround({ theme, ox, oz, vineyard }: { theme: CellTheme; ox: number; oz: number; vineyard?: boolean }) {
  const m = mats();
  if (theme === 'village') return vineyard ? <Vineyard ox={ox} oz={oz} /> : <Fields ox={ox} oz={oz} seed={ox * 3 + oz} />;
  if (theme === 'industrial' || theme === 'city')
    return (
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.concrete}>
        <planeGeometry args={[300, 8]} />
      </mesh>
    );
  return null;
}

/** Put props on the terrain; drop the ones that would stand in water. */
function grounded(props: PropSpec[], ox: number, oz: number): PropSpec[] {
  const out: PropSpec[] = [];
  for (const p of props) {
    const h = heightAt(ox + p.p[0], oz + p.p[2]);
    if (h < -0.2) continue;
    // keep clear of roads (except the row road's own roadside furniture)
    const rd = nearestRoad(ox + p.p[0], oz + p.p[2]);
    const roadside = p.name.startsWith('electricity') || p.name.startsWith('sign') || p.name.startsWith('light') || p.name.startsWith('fence');
    if (rd && !roadside && rd.dist < rd.half + 6) continue;
    out.push({ ...p, p: [p.p[0], h, p.p[2]] });
  }
  return out;
}

// ---------------------------------------------------------------- land for sale
function ForSaleSite({ region }: { region: RegionConfig }) {
  const m = mats();
  const open = useGame((s) => s.openPanel);
  const level = useGame((s) => levelOf(s.company.xp));
  const r = LAND.core;
  const tex = useMemo(
    () =>
      signTexture(
        [
          { text: 'SATILIK İSTASYON ARSASI', size: 44, color: '#fde68a' },
          { text: region.name.toUpperCase(), size: 52 },
          { text: `${region.cost.toLocaleString('tr-TR')} ₺`, size: 60, color: '#4ade80' },
          { text: level >= region.level ? 'Satın almak için dokun' : `Seviye ${region.level} gerekli`, size: 34, color: '#cbd5e1' },
        ],
        '#7f1d1d',
        512,
        300,
      ),
    [region, level >= region.level],
  );
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    open('harita');
  };
  const posts: [number, number][] = [];
  for (let x = r.minX; x <= r.maxX; x += 8) posts.push([x, r.minZ], [x, r.maxZ - 2]);
  for (let z = r.minZ; z <= r.maxZ; z += 8) posts.push([r.minX, z], [r.maxX, z]);
  return (
    <group onClick={onClick}>
      <mesh position={[(r.minX + r.maxX) / 2, 0.02, (r.minZ + r.maxZ) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[r.maxX - r.minX, r.maxZ - r.minZ]} />
        <meshStandardMaterial color="#8a9a5b" roughness={1} />
      </mesh>
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.6, z]} scale={[0.15, 1.2, 0.15]} material={m.fence}>
          <boxGeometry />
        </mesh>
      ))}
      <mesh position={[0, 2.5, 34]} scale={[0.4, 5, 0.4]} material={m.darkSteel}>
        <boxGeometry />
      </mesh>
      <mesh position={[0, 6.5, 34.25]}>
        <planeGeometry args={[14, 8.2]} />
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.45} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- one region
const RegionView = memo(function RegionView({ region }: { region: RegionConfig }) {
  const station = useGame(useShallow((s) => {
    const st = s.company.stations.find((x) => x.regionId === region.id);
    return st ? st.stationId : null;
  }));
  const rivalId = useGame((s) => rivalOf(s.company, region.id)?.id ?? null);
  const rival = useGame((s) => (rivalId ? s.company.rivals.find((r) => r.id === rivalId) ?? null : null));
  const near = useNearCamera(region.originX, region.originZ, 480);
  const props = useMemo(() => grounded(sceneryFor(region.theme, region.originX * 7 + region.originZ * 3 + 5000), region.originX, region.originZ), [region]);
  const world = station ? worldFor(station, region.id) : null;
  useEffect(() => {
    if (world) world.visible = near;
  }, [world, near]);
  if (!near) return null;
  return (
    <group>
      <group position={[region.originX, 0, region.originZ]}>
        <ThemeGround theme={region.theme} ox={region.originX} oz={region.originZ} vineyard={region.vineyard} />
        {region.theme === 'suburban' && <SeaTraffic ox={region.originX} oz={region.originZ} />}
        {region.theme === 'coast' && <FishingHarbor ox={region.originX} oz={region.originZ} />}
        {region.theme === 'lake' && <LakeBoats />}
        {region.theme === 'industrial' && <Port ox={region.originX} oz={region.originZ} />}
        <Landscape theme={region.theme} seed={region.originX * 3 + region.originZ * 11 + 17} ox={region.originX} oz={region.originZ} />
        {props.map((p, i) => (
          <Prop key={i} {...p} />
        ))}
        {!station && rival && <RivalSite region={region} rival={rival} />}
        {!station && !rival && <ForSaleSite region={region} />}
      </group>
      {station && world && (
        <>
          <StationSite stationId={station} world={world} originX={region.originX} originZ={region.originZ} />
          <group position={[region.originX, 0, region.originZ]}>
            <StationVehicles world={world} />
            <StationTexts world={world} />
          </group>
        </>
      )}
    </group>
  );
});

// ---------------------------------------------------------------- landscape details
const rockGeo = new THREE.DodecahedronGeometry(1, 0);
const hayGeo = new THREE.CylinderGeometry(1, 1, 1, 16).rotateZ(Math.PI / 2);
const dirtMat = new THREE.MeshStandardMaterial({ color: '#8a7a5c', roughness: 1 });
const puddleMat = new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.1, metalness: 0.3 });

/** Rocks, hay bales, dirt patches — all sitting on the terrain. */
const Landscape = memo(function Landscape({ theme, seed, ox, oz }: { theme: CellTheme; seed: number; ox: number; oz: number }) {
  const data = useMemo(() => {
    const r = rng(seed);
    const rocks: [number, number, number, number, number][] = [];
    const hay: [number, number, number, number][] = [];
    const patches: [number, number, number, number][] = [];
    const nRocks = theme === 'highway' ? 30 : theme === 'industrial' ? 12 : theme === 'forest' ? 24 : theme === 'coast' ? 10 : 6;
    for (let i = 0; i < nRocks; i++) {
      const x = -170 + r() * 340;
      const z = (r() < 0.5 ? -1 : 1) * (70 + r() * 100);
      const h = heightAt(ox + x, oz + z);
      if (h > -0.2) rocks.push([x, z, 0.6 + r() * 1.8, r() * 6, h]);
    }
    if (theme === 'village')
      for (let i = 0; i < 18; i++) {
        const x = -130 + r() * 260;
        const z = r() < 0.5 ? 85 + r() * 25 : -85 - r() * 30;
        hay.push([x, z, r() * 3, heightAt(ox + x, oz + z)]);
      }
    if (theme === 'industrial') for (let i = 0; i < 6; i++) patches.push([-150 + r() * 300, 70 + r() * 90, 10 + r() * 14, r()]);
    return { rocks, hay, patches };
  }, [theme, seed, ox, oz]);
  const rockMat = useMemo(() => new THREE.MeshStandardMaterial({ color: theme === 'industrial' ? '#8b8577' : '#a8a29e', roughness: 1, flatShading: true }), [theme]);
  const hayMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e3c56b', roughness: 1 }), []);
  return (
    <group>
      {data.rocks.map(([x, z, s, rot, h], i) => (
        <mesh key={`r${i}`} geometry={rockGeo} material={rockMat} position={[x, h + s * 0.3, z]} scale={[s * 1.3, s * 0.8, s]} rotation={[0, rot, 0]} castShadow receiveShadow />
      ))}
      {data.hay.map(([x, z, rot, h], i) => (
        <mesh key={`y${i}`} geometry={hayGeo} material={hayMat} position={[x, h + 0.75, z]} scale={[1.4, 0.75, 0.75]} rotation={[0, rot, 0]} castShadow />
      ))}
      {data.patches.map(([x, z, s, k], i) => (
        <DrapedRect key={`p${i}`} ox={ox} oz={oz} x={x} z={z} w={s * (k < 0.3 ? 0.7 : 2)} d={s * (k < 0.3 ? 0.5 : 1.4)} material={k < 0.3 ? puddleMat : dirtMat} lift={0.05} />
      ))}
    </group>
  );
});

/** Scenery of the forest / fishing town / lake regions (the station plot stays free). */
function themeExtras(theme: CellTheme, r: () => number, out: PropSpec[]) {
  if (theme === 'forest') {
    trees(r, 90, -175, 175, -175, -62, out);
    trees(r, 14, -185, -150, -60, 40, out);
    trees(r, 14, 170, 185, -60, 40, out);
    trees(r, 50, -175, 175, 62, 175, out);
    return out;
  }
  if (theme === 'coast') {
    // fishing town: colourful houses climbing the slope behind the road, harbour sheds by the water
    const houses = letters('abcdefghijklmnop').map((c) => `building-type-${c}`);
    for (let x = -150; x <= 150; x += 15) out.push({ kit: 'city-suburban', name: pick(r, houses), p: [x + r() * 4, 0, 70 + r() * 6], r: FACE_ROAD_FAR, s: 10, paint: pick(r, HOUSE_PAINTS) });
    for (let x = -145; x <= 145; x += 19) out.push({ kit: 'city-suburban', name: pick(r, houses), p: [x + r() * 6, 0, 98 + r() * 10], r: FACE_ROAD_FAR, s: 10, paint: pick(r, HOUSE_PAINTS) });
    for (let x = -150; x <= 150; x += 24) out.push({ kit: 'city-suburban', name: pick(r, houses), p: [x + r() * 6, 0, 128 + r() * 14], r: FACE_ROAD_FAR + (r() - 0.5) * 0.4, s: 10, paint: pick(r, HOUSE_PAINTS) });
    trees(r, 30, -170, 170, 150, 180, out);
    for (let i = 0; i < 10; i++) out.push({ kit: 'city-commercial', name: 'detail-parasol-a', p: [-150 + r() * 300, 0, -62 - r() * 18], r: r() * 6.28, s: 7 });
    return out;
  }
  if (theme === 'lake') {
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2;
      const d = 68 + r() * 26;
      const z = 140 + Math.sin(a) * d;
      if (z > 64) out.push({ kit: 'city-suburban', name: r() < 0.6 ? 'tree-large' : 'tree-small', p: [Math.cos(a) * d * 1.1, 0, z], r: r() * 6, s: 10 + r() * 5 });
    }
    for (let i = 0; i < 6; i++) out.push({ kit: 'city-commercial', name: 'detail-parasol-a', p: [-55 + r() * 110, 0, 70 + r() * 6], r: r() * 6, s: 7 });
    trees(r, 16, -170, 170, -175, -62, out);
    return out;
  }
  return out;
}

/** Empty grid cell: fishing town, forest, vineyards, lake. */
const FillerCell = memo(function FillerCell({ x, z, theme, name }: { x: number; z: number; theme: CellTheme; name: string }) {
  const near = useNearCamera(x, z, 480);
  const props = useMemo(() => grounded(sceneryFor(theme, x * 7 + z * 3 + 9000), x, z), [theme, x, z]);
  if (!near) return null;
  return (
    <group position={[x, 0, z]}>
      <ThemeGround theme={theme} ox={x} oz={z} vineyard={name === 'Bağlar'} />
      <Landscape theme={theme} seed={x * 3 + z * 11 + 4242} ox={x} oz={z} />
      {theme === 'lake' && <LakeBoats />}
      {theme === 'coast' && <FishingHarbor ox={x} oz={z} />}
      {props.map((p, i) => (
        <Prop key={i} {...p} />
      ))}
    </group>
  );
});

export function Regions() {
  useEffect(() => {
    // warm the cache for the start region first, the rest load lazily
    preloadProps(sceneryFor('city', 1000));
  }, []);
  return (
    <group>
      {REGIONS.map((r) => (
        <RegionView key={r.id} region={r} />
      ))}
      {FILLER_CELLS.map((c) => (
        <FillerCell key={`${c.x},${c.z}`} {...c} />
      ))}
    </group>
  );
}
