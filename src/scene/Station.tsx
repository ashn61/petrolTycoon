// Static station world: ground, road, lot, canopy & pumps, buildings, decor.

import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { memo, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { mats, signTexture } from './materials';
import { useGame, type PanelId } from '../game/store';
import { has, marketLevel, pumpIslands } from '../game/derived';
import { FUELS } from '../game/config/balance';
import { UPGRADE_MAP } from '../game/config/content';
import { Amenities } from './Amenities';
import { StationCtx, useStationCtx, useSt } from './stationContext';
import type { World } from '../game/world/world';
import { Roads } from './Roads';
import { Terrain } from './Terrain';
import type { GameState } from '../game/types';
import { ISLAND_Z, LAND, MARKET, PARKING_X, PARKING_Z, SERVICE, TANKS, WASH, parkingSpots } from '../game/world/layout';
import type { Material } from 'three';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 20);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const coneGeo = new THREE.ConeGeometry(1, 1, 10);
const planeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

type V3 = [number, number, number];
function Box({ p, s, m, shadow = true, rot }: { p: V3; s: V3; m: Material; shadow?: boolean; rot?: V3 }) {
  return <mesh geometry={boxGeo} material={m} position={p} scale={s} rotation={rot} castShadow={shadow} receiveShadow />;
}
function Cyl({ p, r, h, m, shadow = true }: { p: V3; r: number; h: number; m: Material; shadow?: boolean }) {
  return <mesh geometry={cylGeo} material={m} position={p} scale={[r, h, r]} castShadow={shadow} receiveShadow />;
}
function Flat({ x0, x1, z0, z1, y, m }: { x0: number; x1: number; z0: number; z1: number; y: number; m: Material }) {
  return <mesh geometry={planeGeo} material={m} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} scale={[x1 - x0, 1, z1 - z0]} receiveShadow />;
}

function useOpen(panel: PanelId) {
  const open = useGame((s) => s.openPanel);
  const select = useGame((s) => s.switchStation);
  const { stationId } = useStationCtx();
  return (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // was a drag
    e.stopPropagation();
    if (useGame.getState().company.activeStation !== stationId) select(stationId, false);
    open(panel);
  };
}

function Sign({ p, w, h, lines, bg, rot }: { p: V3; w: number; h: number; lines: Parameters<typeof signTexture>[0]; bg: string; rot?: V3 }) {
  const tex = useMemo(() => signTexture(lines, bg, 512, Math.round((512 * h) / w)), [JSON.stringify(lines), bg, w, h]);
  return (
    <mesh position={p} rotation={rot}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.5} />
    </mesh>
  );
}

// ---------------------------------------------------------------- ground & road
export const Ground = memo(function Ground() {
  return (
    <group>
      <Terrain />
      <Roads />
    </group>
  );
});

function LotSurface() {
  const m = mats();
  const owned = useSt(useShallow((s: GameState) => [has(s, 'land_north'), has(s, 'land_west'), has(s, 'land_east')]));
  const islands = useSt((s) => pumpIslands(s));
  const parcels = [
    { key: 'core', r: LAND.core, own: true },
    { key: 'north', r: LAND.north, own: owned[0] },
    { key: 'west', r: LAND.west, own: owned[1] },
    { key: 'east', r: LAND.east, own: owned[2] },
  ];
  return (
    <group>
      {parcels.map(({ key, r, own }) =>
        own ? (
          <group key={key}>
            <Flat x0={r.minX} x1={r.maxX} z0={r.minZ} z1={r.maxZ} y={0.03} m={m.asphalt} />
            {/* curb towards road */}
            {r.maxZ >= 42 && <Box p={[(r.minX + r.maxX) / 2, 0.12, 42.6]} s={[r.maxX - r.minX, 0.25, 0.5]} m={m.curb} shadow={false} />}
          </group>
        ) : null,
      )}
      {/* driveways cut through the curb */}
      <Flat x0={-36} x1={-24} z0={41} z1={43.2} y={0.05} m={m.asphalt} />
      <Flat x0={-20} x1={-8} z0={41} z1={43.2} y={0.05} m={m.asphalt} />
      <Flat x0={50} x1={62} z0={41} z1={43.2} y={0.05} m={m.asphalt} />
      {owned[1] && <Flat x0={-70} x1={-46} z0={41} z1={43.2} y={0.05} m={m.asphalt} />}
      {/* concrete apron under pumps */}
      <Flat x0={-12} x1={12} z0={ISLAND_Z[islands - 1] - 7} z1={14} y={0.04} m={m.concrete} />
    </group>
  );
}

// ---------------------------------------------------------------- land for sale
function ForSale() {
  const m = mats();
  const owned = useSt(useShallow((s: GameState) => ({ north: has(s, 'land_north'), west: has(s, 'land_west'), east: has(s, 'land_east') })));
  const onClick = useOpen('gelistirme');
  const items = (['north', 'west', 'east'] as const).filter((k) => !owned[k]);
  return (
    <group>
      {items.map((k) => {
        const r = LAND[k];
        const cx = (r.minX + r.maxX) / 2;
        const cz = (r.minZ + r.maxZ) / 2;
        const id = k === 'north' ? 'land_north' : k === 'west' ? 'land_west' : 'land_east';
        const posts: V3[] = [];
        for (let x = r.minX; x <= r.maxX; x += 6) posts.push([x, 0.6, r.minZ], [x, 0.6, r.maxZ]);
        for (let z = r.minZ; z <= r.maxZ; z += 6) posts.push([r.minX, 0.6, z], [r.maxX, 0.6, z]);
        return (
          <group key={k} onClick={onClick}>
            {posts.map((p, i) => (
              <Box key={i} p={p} s={[0.15, 1.2, 0.15]} m={m.fence} shadow={false} />
            ))}
            <Box p={[cx, 1.4, cz]} s={[0.2, 2.8, 0.2]} m={m.darkSteel} />
            <Sign p={[cx, 3.2, cz + 0.12]} w={6} h={2.2} bg="#b91c1c" lines={[{ text: 'SATILIK ARSA', size: 70 }, { text: `${UPGRADE_MAP[id].cost.toLocaleString('tr-TR')} ₺`, size: 54, color: '#fde68a' }]} />
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------- pumps & canopy
function PumpDispenser({ index, z }: { index: number; z: number }) {
  const m = mats();
  const { world: w } = useStationCtx();
  const lampA = useRef<THREE.MeshStandardMaterial>(null);
  const lampB = useRef<THREE.MeshStandardMaterial>(null);
  const barA = useRef<THREE.Mesh>(null);
  const barB = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    const pairs: [number, React.RefObject<THREE.MeshStandardMaterial | null>, React.RefObject<THREE.Mesh | null>][] = [
      [index * 2, lampA, barA],
      [index * 2 + 1, lampB, barB],
    ];
    for (const [pi, lamp, bar] of pairs) {
      const p = w.pumps[pi];
      if (lamp.current) {
        const color = p.busy && p.fuel ? FUELS[p.fuel].color : p.vehicle !== null ? '#fbbf24' : '#22c55e';
        lamp.current.emissive.copy(tmp.set(color));
        lamp.current.color.copy(tmp);
      }
      if (bar.current) {
        bar.current.visible = p.busy;
        bar.current.scale.x = Math.max(0.01, p.progress) * 0.9;
        bar.current.position.x = -0.45 + (Math.max(0.01, p.progress) * 0.9) / 2;
      }
    }
  });
  return (
    <group position={[0, 0, z]}>
      {/* island curb */}
      <Box p={[0, 0.15, 0]} s={[9, 0.3, 1.6]} m={m.concrete} />
      <Box p={[0, 0.16, 0]} s={[9.1, 0.28, 0.08]} m={m.yellowPaint} shadow={false} />
      {[-4.2, 4.2].map((x) => (
        <group key={x}>
          <Cyl p={[x, 0.85, 0]} r={0.16} h={1.1} m={m.yellowPaint} />
        </group>
      ))}
      {/* dispenser body */}
      <Box p={[0, 1.35, 0]} s={[1.3, 2.1, 0.75]} m={m.white} />
      <Box p={[0, 2.55, 0]} s={[1.4, 0.35, 0.85]} m={m.brand} />
      <Box p={[0, 0.45, 0]} s={[1.35, 0.3, 0.8]} m={m.darkSteel} />
      {/* screens + progress (both sides) */}
      {[1, -1].map((side, i) => (
        <group key={side} position={[0, 1.85, side * 0.39]} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
          <mesh geometry={boxGeo} scale={[0.95, 0.5, 0.02]}>
            <meshStandardMaterial color="#0b1220" emissive="#0ea5e9" emissiveIntensity={0.25} />
          </mesh>
          <mesh ref={i === 0 ? barA : barB} geometry={boxGeo} position={[0, -0.1, 0.02]} scale={[0.9, 0.08, 0.02]} visible={false}>
            <meshBasicMaterial color="#22c55e" />
          </mesh>
          <mesh geometry={sphereGeo} position={[0.38, 0.42, 0.02]} scale={0.07}>
            <meshStandardMaterial ref={i === 0 ? lampA : lampB} color="#22c55e" emissive="#22c55e" emissiveIntensity={1.4} />
          </mesh>
          {/* nozzles */}
          {[-0.35, 0, 0.35].map((x) => (
            <Box key={x} p={[x, -0.55, 0.06]} s={[0.12, 0.3, 0.1]} m={m.rubber} shadow={false} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Canopy() {
  const m = mats();
  const islands = useSt((s) => pumpIslands(s));
  const led = useSt((s) => has(s, 'canopy_led'));
  const solar = useSt((s) => has(s, 'solar'));
  const onClick = useOpen('istasyon');
  const zs = ISLAND_Z.slice(0, islands);
  const zMax = zs[0] + 6.5;
  const zMin = zs[zs.length - 1] - 6.5;
  const lights = useRef<THREE.PointLight[]>([]);
  const logo = useMemo(() => signTexture([{ text: '⛽ PETROL', size: 80 }], '#0f766e', 512, 96), []);
  useFrame(() => {
    const night = m.canopyLight.emissiveIntensity > 1;
    lights.current.forEach((l) => l && (l.intensity = night ? (led ? 140 : 90) : 0));
  });
  return (
    <group onClick={onClick}>
      {zs.map((z, i) => (
        <PumpDispenser key={z} index={i} z={z} />
      ))}
      {/* columns */}
      {zs.map((z) => [-5.5, 5.5].map((x) => <Box key={`${z}${x}`} p={[x, 3.3, z]} s={[0.55, 6.6, 0.55]} m={m.steel} />))}
      {/* roof */}
      <Box p={[0, 7.0, (zMax + zMin) / 2]} s={[20, 0.9, zMax - zMin]} m={m.white} />
      <Box p={[0, 7.0, (zMax + zMin) / 2]} s={[20.2, 0.5, zMax - zMin + 0.2]} m={m.brand} />
      <Box p={[0, 6.62, (zMax + zMin) / 2]} s={[20.25, 0.12, zMax - zMin + 0.25]} m={m.brandAccent} shadow={false} />
      {/* fascia logo facing road */}
      <mesh position={[0, 7.0, zMax + 0.13]}>
        <planeGeometry args={[9, 0.55]} />
        <meshStandardMaterial map={logo} emissiveMap={logo} emissive="#fff" emissiveIntensity={0.4} />
      </mesh>
      {/* light panels */}
      {zs.map((z) =>
        [-6, 0, 6].map((x) =>
          [-3, 3].map((dz) => <Box key={`${z}${x}${dz}`} p={[x, 6.5, z + dz]} s={[2.2, 0.06, 1.2]} m={m.canopyLight} shadow={false} />),
        ),
      )}
      {zs.map((z, i) => (
        <pointLight key={z} ref={(el) => { if (el) lights.current[i] = el; }} position={[0, 5.5, z]} distance={22} decay={1.6} intensity={0} color="#fff4e0" />
      ))}
      {solar &&
        zs.map((z) => [-6, 0, 6].map((x) => <Box key={`s${z}${x}`} p={[x, 7.55, z]} s={[5.5, 0.12, 11]} m={m.solar} rot={[0.12, 0, 0]} />))}
    </group>
  );
}

// ---------------------------------------------------------------- market
function Market() {
  const m = mats();
  const level = useSt((s) => marketLevel(s));
  const solar = useSt((s) => has(s, 'solar'));
  const onClick = useOpen('market');
  const spots = parkingSpots(level);
  const w = level === 1 ? 13 : MARKET.maxX - MARKET.minX;
  const x0 = MARKET.minX;
  const h = level >= 3 ? 5.2 : level === 2 ? 4.4 : 3.6;
  const d = MARKET.maxZ - MARKET.minZ;
  const cx = x0 + w / 2;
  const cz = (MARKET.minZ + MARKET.maxZ) / 2;
  const names = ['MARKET', 'MARKET', 'SÜPERMARKET', 'KAFE & MARKET'];
  return (
    <group onClick={onClick}>
      <Box p={[cx, h / 2, cz]} s={[w, h, d]} m={level === 1 ? m.wallOld : m.wall} />
      <Box p={[cx, h + 0.2, cz]} s={[w + 0.6, 0.4, d + 0.6]} m={level === 1 ? m.roof : m.brand} />
      {/* glass front */}
      <Box p={[cx, h * 0.42, MARKET.maxZ + 0.02]} s={[w * (level === 1 ? 0.5 : 0.8), h * 0.62, 0.1]} m={m.shopGlass} shadow={false} />
      {/* door */}
      <Box p={[cx, 1.15, MARKET.maxZ + 0.06]} s={[1.8, 2.3, 0.08]} m={m.glass} shadow={false} />
      {/* awning */}
      {level >= 2 && <Box p={[cx, h * 0.82, MARKET.maxZ + 1.3]} s={[w * 0.9, 0.18, 2.6]} m={m.brandAccent} />}
      <Sign p={[cx, h - 0.55, MARKET.maxZ + 0.08]} w={Math.min(w * 0.6, 12)} h={0.9} bg="#0f766e" lines={[{ text: names[level - 1], size: 64 }]} />
      {level === 1 && (
        <>
          {/* weathered details of the old building */}
          <Box p={[x0 + 2, h + 0.8, cz - 2]} s={[1.2, 1.2, 1.2]} m={m.darkSteel} />
          <Box p={[cx + 3, 1.1, MARKET.maxZ + 0.08]} s={[2.4, 1.2, 0.05]} m={m.brick} shadow={false} />
        </>
      )}
      {level >= 4 && (
        // cafe terrace with tables & umbrellas
        [0, 1, 2].map((i) => (
          <group key={i} position={[x0 + 4 + i * 6, 0, MARKET.minZ - 3]}>
            <Cyl p={[0, 0.4, 0]} r={0.6} h={0.06} m={m.white} />
            <Cyl p={[0, 0.2, 0]} r={0.05} h={0.4} m={m.darkSteel} />
            <Cyl p={[0, 1.3, 0]} r={0.04} h={2.6} m={m.darkSteel} />
            <mesh geometry={coneGeo} material={m.brandAccent} position={[0, 2.6, 0]} scale={[1.8, 0.6, 1.8]} castShadow />
          </group>
        ))
      )}
      {solar && <Box p={[cx, h + 0.65, cz]} s={[w * 0.85, 0.12, d * 0.8]} m={m.solar} rot={[0.1, 0, 0]} />}
      {/* parking stripes */}
      {PARKING_X.slice(0, spots + 1).map((x) => (
        <Box key={x} p={[x - 2.5, 0.05, PARKING_Z]} s={[0.12, 0.01, 5]} m={m.paint} shadow={false} />
      ))}
    </group>
  );
}

function StaffBuilding() {
  const m = mats();
  const onClick = useOpen('personel');
  return (
    <group onClick={onClick}>
      <Box p={[55, 1.6, -7.5]} s={[9, 3.2, 8]} m={m.wall} />
      <Box p={[55, 3.35, -7.5]} s={[9.4, 0.3, 8.4]} m={m.roof} />
      <Box p={[55, 1.1, -3.45]} s={[1.2, 2.2, 0.1]} m={m.darkSteel} shadow={false} />
      <Box p={[52.5, 1.9, -3.45]} s={[2, 1, 0.1]} m={m.shopGlass} shadow={false} />
      <Sign p={[55, 2.75, -3.42]} w={4.5} h={0.6} bg="#334155" lines={[{ text: 'PERSONEL', size: 60 }]} />
    </group>
  );
}

// ---------------------------------------------------------------- tanks
function Tanks() {
  const m = mats();
  const big = useSt((s) => has(s, 'tanks_2'));
  const mega = useSt((s) => has(s, 'tanks_3'));
  const lpg = useSt((s) => has(s, 'lpg_unit'));
  const onClick = useOpen('tedarik');
  const lids: { x: number; color: string }[] = [
    { x: -19, color: FUELS.benzin.color },
    { x: -15, color: FUELS.motorin.color },
    ...(lpg ? [{ x: -11, color: FUELS.lpg.color }] : []),
  ];
  return (
    <group onClick={onClick}>
      <Flat x0={TANKS.minX} x1={TANKS.maxX} z0={TANKS.minZ + 8} z1={TANKS.maxZ} y={0.045} m={m.concrete} />
      {lids.map((l) => (
        <group key={l.x}>
          <Cyl p={[l.x, 0.08, 32]} r={big ? 1.2 : 0.9} h={0.12} m={m.darkSteel} />
          <mesh geometry={cylGeo} position={[l.x, 0.16, 32]} scale={[big ? 0.8 : 0.6, 0.04, big ? 0.8 : 0.6]}>
            <meshStandardMaterial color={l.color} />
          </mesh>
          <Cyl p={[l.x + 1.2, 2.2, 33.6]} r={0.08} h={4.4} m={m.steel} />
        </group>
      ))}
      {lpg && (
        <group position={[-8, 0, 32]}>
          <mesh geometry={new THREE.CapsuleGeometry(0.9, 3.2, 6, 16)} material={m.white} rotation={[0, 0, Math.PI / 2]} position={[0, 1.4, 0]} castShadow />
          <Box p={[-1.2, 0.4, 0]} s={[0.3, 0.8, 1.2]} m={m.darkSteel} />
          <Box p={[1.2, 0.4, 0]} s={[0.3, 0.8, 1.2]} m={m.darkSteel} />
        </group>
      )}
      {mega && (
        <group onClick={onClick}>
          {[-30, -22, -14].map((x) => (
            <group key={x} position={[x, 0, -32]}>
              <Cyl p={[0, 4, 0]} r={3.2} h={8} m={m.white} />
              <Cyl p={[0, 8.1, 0]} r={3.3} h={0.25} m={m.brand} />
              <Cyl p={[0, 2.5, 0]} r={3.25} h={0.6} m={m.brandAccent} />
            </group>
          ))}
          <Flat x0={-36} x1={-8} z0={-38} z1={-26} y={0.05} m={m.concrete} />
        </group>
      )}
    </group>
  );
}

// ---------------------------------------------------------------- car wash
function CarWash() {
  const m = mats();
  const { world: w } = useStationCtx();
  const open = useSt((s) => has(s, 'car_wash'));
  const auto = useSt((s) => has(s, 'car_wash_auto'));
  const onClick = useOpen('gelistirme');
  const brushes = useRef<THREE.Group>(null);
  const water = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const active = w.washBay !== null && w.byId(w.washBay)?.phase === 'washing';
    if (brushes.current && active) brushes.current.children.forEach((c, i) => (c.rotation.y += dt * (i % 2 ? 8 : -8)));
    if (water.current) water.current.visible = active;
  });
  if (!open) return null;
  const cx = (WASH.minX + WASH.maxX) / 2;
  return (
    <group onClick={onClick}>
      <Flat x0={WASH.minX - 8} x1={WASH.maxX + 10} z0={WASH.minZ - 1} z1={WASH.maxZ + 1} y={0.045} m={m.concrete} />
      <Box p={[cx, 2.4, WASH.minZ]} s={[WASH.maxX - WASH.minX, 4.8, 0.4]} m={m.wall} />
      <Box p={[cx, 2.4, WASH.maxZ]} s={[WASH.maxX - WASH.minX, 4.8, 0.4]} m={m.wall} />
      <Box p={[cx, 5.0, WASH.laneZ]} s={[WASH.maxX - WASH.minX + 0.6, 0.5, WASH.maxZ - WASH.minZ + 0.8]} m={m.brand} />
      <Box p={[cx, 3.2, WASH.maxZ + 0.22]} s={[WASH.maxX - WASH.minX, 1.4, 0.05]} m={m.glass} shadow={false} />
      <Sign p={[cx, 4.3, WASH.maxZ + 0.25]} w={8} h={0.9} bg="#0369a1" lines={[{ text: auto ? 'OTOMATİK YIKAMA' : 'OTO YIKAMA', size: 60 }]} />
      <group ref={brushes}>
        {(auto ? [-1.6, 1.6] : [-2.2]).map((dz, i) => (
          <mesh key={i} geometry={cylGeo} position={[WASH.bayX + (i ? 1.5 : -1.5), 2, WASH.laneZ + dz]} scale={[0.55, 3.2, 0.55]}>
            <meshStandardMaterial color={auto ? '#2563eb' : '#64748b'} roughness={1} />
          </mesh>
        ))}
      </group>
      <mesh ref={water} geometry={boxGeo} material={m.water} position={[WASH.bayX, 2.2, WASH.laneZ]} scale={[4, 4, 5.5]} visible={false} />
    </group>
  );
}

// ---------------------------------------------------------------- service
function ServiceGarage() {
  const m = mats();
  const open = useSt((s) => has(s, 'service'));
  const onClick = useOpen('gelistirme');
  if (!open) return null;
  const cx = (SERVICE.minX + SERVICE.maxX) / 2;
  return (
    <group onClick={onClick}>
      <Box p={[cx, 3, SERVICE.minZ + 3.5]} s={[SERVICE.maxX - SERVICE.minX, 6, 7]} m={m.wall} />
      <Box p={[cx, 6.2, SERVICE.minZ + 3.5]} s={[SERVICE.maxX - SERVICE.minX + 0.6, 0.4, 7.6]} m={m.roof} />
      {SERVICE.bays.map((b) => (
        <group key={b.x}>
          <Box p={[b.x, 2.2, SERVICE.minZ + 7.05]} s={[5.2, 4.4, 0.1]} m={m.darkSteel} shadow={false} />
          <Box p={[b.x, 0.02, b.z]} s={[3.2, 0.04, 6]} m={m.yellowPaint} shadow={false} />
        </group>
      ))}
      <Sign p={[cx, 5.2, SERVICE.minZ + 7.12]} w={10} h={1} bg="#c2410c" lines={[{ text: 'LASTİK & BAKIM', size: 64 }]} />
      {/* tyre stacks */}
      {[0, 1, 2].map((i) => (
        <group key={i} position={[SERVICE.maxX - 1.5, 0, SERVICE.maxZ + 2 + i * 1.6]}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[0, 0.2 + k * 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={m.rubber}>
              <torusGeometry args={[0.45, 0.17, 8, 16]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- truck park
function TruckPark() {
  const m = mats();
  const open = useSt((s) => has(s, 'truck_park'));
  if (!open) return null;
  return (
    <group>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Box key={i} p={[68 + i * 6, 0.05, 0]} s={[0.15, 0.01, 22]} m={m.paint} shadow={false} />
      ))}
      {[0, 2, 3].map((i) => (
        <group key={i} position={[71 + i * 6, 0, 0]}>
          <Box p={[0, 2.2, -2]} s={[2.5, 3, 12]} m={m.white} />
          <Box p={[0, 1.8, 5.5]} s={[2.4, 2.8, 2.4]} m={i === 2 ? m.brandAccent : m.brand} />
          <Box p={[0, 0.5, 0]} s={[2.2, 0.6, 15]} m={m.rubber} />
        </group>
      ))}
      <Sign p={[83, 3, 13]} w={8} h={1.1} bg="#1e3a8a" lines={[{ text: 'TIR PARKI', size: 70 }]} />
      <Box p={[83, 1.2, 12.9]} s={[0.2, 2.4, 0.2]} m={m.darkSteel} />
    </group>
  );
}

// ---------------------------------------------------------------- price pylon
function PricePylon() {
  const m = mats();
  const led = useSt((s) => has(s, 'sign_pylon'));
  const prices = useSt(useShallow((s: GameState) => [s.fuels.benzin.sellPrice, s.fuels.motorin.sellPrice, s.fuels.lpg.sellPrice, has(s, 'lpg_unit') ? 1 : 0, s.stationName]));
  const onClick = useOpen('istasyon');
  const tex = useMemo(() => {
    const [b, d, l, hasLpg, name] = prices as [number, number, number, number, string];
    const fmt = (n: number) => n.toFixed(2).replace('.', ',');
    const lines = [
      { text: String(name).toUpperCase(), size: 46, color: '#fbbf24' },
      { text: `BENZİN  ${fmt(b)}`, size: 54, color: '#4ade80' },
      { text: `MOTORİN ${fmt(d)}`, size: 54, color: '#60a5fa' },
    ];
    if (hasLpg) lines.push({ text: `LPG     ${fmt(l)}`, size: 54, color: '#fbbf24' });
    return signTexture(lines, '#050a14', 512, 320);
  }, [prices]);
  const h = led ? 8 : 4.5;
  return (
    <group position={[-38, 0, 38.5]} onClick={onClick}>
      <Box p={[0, h / 2, 0]} s={[led ? 3.6 : 2.2, h, 0.6]} m={led ? m.brand : m.darkSteel} />
      <mesh position={[0, h - (led ? 2.4 : 1.4), 0.32]}>
        <planeGeometry args={led ? [3.3, 2.1] : [2, 1.3]} />
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#fff" emissiveIntensity={led ? 1.1 : 0.4} />
      </mesh>
      {led && <Box p={[0, h + 0.2, 0]} s={[3.8, 0.4, 0.8]} m={m.brandAccent} />}
    </group>
  );
}

// ---------------------------------------------------------------- vegetation & props
function Tree({ p, s = 1 }: { p: V3; s?: number }) {
  const m = mats();
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 1.2, 0]} r={0.22} h={2.4} m={m.trunk} />
      <mesh geometry={sphereGeo} material={m.leaves} position={[0, 3.2, 0]} scale={[1.7, 1.6, 1.7]} castShadow />
      <mesh geometry={sphereGeo} material={m.leaves2} position={[0.6, 3.9, 0.3]} scale={[1.1, 1.1, 1.1]} castShadow />
      <mesh geometry={sphereGeo} material={m.leaves2} position={[-0.6, 3.7, -0.4]} scale={[1.2, 1.0, 1.2]} castShadow />
    </group>
  );
}
function Lamp({ p, rot = 0 }: { p: V3; rot?: number }) {
  const m = mats();
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <Cyl p={[0, 3.5, 0]} r={0.09} h={7} m={m.darkSteel} />
      <Box p={[0, 7, 0.7]} s={[0.25, 0.12, 1.6]} m={m.darkSteel} />
      <Box p={[0, 6.92, 1.3]} s={[0.4, 0.06, 0.6]} m={m.lampLight} shadow={false} />
    </group>
  );
}

function LotProps() {
  const m = mats();
  const decor = useSt((s) => has(s, 'decor'));
  const lamps: { p: V3; rot: number }[] = [
    { p: [-42, 0, 40], rot: 0 },
    { p: [-10, 0, 41], rot: Math.PI },
    { p: [22, 0, 41], rot: Math.PI },
    { p: [48, 0, 41], rot: Math.PI },
    { p: [-38, 0, 0], rot: Math.PI / 2 },
    { p: [60, 0, 10], rot: -Math.PI / 2 },
  ];
  return (
    <group>
      {lamps.map((l, i) => (
        <Lamp key={i} p={l.p} rot={l.rot} />
      ))}
      {/* basic hedges */}
      <Box p={[10, 0.5, 41]} s={[22, 1, 1.2]} m={m.leaves2} />
      <Tree p={[-40, 0, 24]} s={0.9} />
      <Tree p={[60, 0, -12]} s={1} />
      {decor && (
        <group>
          {[
            [-40, 0, 12], [-40, 0, -8], [20, 0, 38], [33, 0, 38], [46, 0, 38], [60, 0, 30], [60, 0, 2], [-2, 0, 38],
          ].map((p, i) => (
            <Tree key={i} p={p as V3} s={0.85} />
          ))}
          {[
            [16, 0.25, 30], [-22, 0.25, 16], [44, 0.25, 15],
          ].map((p, i) => (
            <group key={i} position={p as V3}>
              <Box p={[0, 0, 0]} s={[6, 0.5, 2.2]} m={m.curb} />
              <Box p={[0, 0.3, 0]} s={[5.6, 0.2, 1.8]} m={m.soil} shadow={false} />
              {[-2.2, -1.1, 0, 1.1, 2.2].map((x) => (
                <mesh key={x} geometry={sphereGeo} material={x % 2 ? m.flower : m.leaves2} position={[x, 0.6, 0]} scale={0.45} />
              ))}
            </group>
          ))}
          {/* benches in front of market */}
          {[30, 40].map((x) => (
            <group key={x} position={[x, 0, -0.6]}>
              <Box p={[0, 0.45, 0]} s={[2.4, 0.12, 0.6]} m={m.trunk} />
              <Box p={[0, 0.8, -0.28]} s={[2.4, 0.5, 0.08]} m={m.trunk} />
              <Box p={[-1, 0.22, 0]} s={[0.1, 0.44, 0.5]} m={m.darkSteel} />
              <Box p={[1, 0.22, 0]} s={[0.1, 0.44, 0.5]} m={m.darkSteel} />
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

// ---------------------------------------------------------------- road markings in lot
const LotMarkings = memo(function LotMarkings() {
  const m = mats();
  return (
    <group>
      {/* entry / exit arrows */}
      {[30, 22, 14].map((z) => (
        <mesh key={z} geometry={coneGeo} material={m.paint} position={[-30, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 2, 0.01]} />
      ))}
      {[18, 28, 36].map((z) => (
        <mesh key={z} geometry={coneGeo} material={m.paint} position={[56, 0.06, z]} rotation={[Math.PI / 2, 0, 0]} scale={[0.8, 2, 0.01]} />
      ))}
      <Box p={[-26.5, 0.05, 28]} s={[0.15, 0.01, 22]} m={m.yellowPaint} shadow={false} />
    </group>
  );
});

/** One owned station, rendered at its region's position. */
export function StationSite({ stationId, world, originX, originZ }: { stationId: string; world: World; originX: number; originZ: number }) {
  const ctx = useMemo(() => ({ stationId, world }), [stationId, world]);
  return (
    <StationCtx.Provider value={ctx}>
      <group position={[originX, 0, originZ]}>
        <LotSurface />
        <LotMarkings />
        <ForSale />
        <Canopy />
        <Market />
        <StaffBuilding />
        <Tanks />
        <CarWash />
        <ServiceGarage />
        <TruckPark />
        <PricePylon />
        <LotProps />
        <Amenities />
      </group>
    </StationCtx.Provider>
  );
}
