// Visuals for the "small" upgrades (ATM, EV chargers, motel, playground, billboards ...).
// Everything is placed on free spots of the lot or in the rest area east of the station.

import * as THREE from 'three';
import { memo, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { has } from '../game/derived';
import type { GameState, UpgradeId } from '../game/types';
import { mats, signTexture } from './materials';
import { useSt } from './stationContext';
import { Prop } from './Props';
import { MarineDock } from './Boats';

type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 16);
const sph = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const plane = new THREE.PlaneGeometry(1, 1);

const colorMats = new Map<string, THREE.MeshStandardMaterial>();
const col = (c: string, rough = 0.6, metal = 0, emissive?: string) => {
  const k = `${c}|${rough}|${metal}|${emissive}`;
  let m = colorMats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: emissive ?? '#000', emissiveIntensity: emissive ? 0.8 : 0 });
    colorMats.set(k, m);
  }
  return m;
};

function B({ p, s, c, r = 0 }: { p: V3; s: V3; c: THREE.Material; r?: number }) {
  return <mesh geometry={box} material={c} position={p} scale={s} rotation={[0, r, 0]} castShadow receiveShadow />;
}
function C({ p, r, h, c }: { p: V3; r: number; h: number; c: THREE.Material }) {
  return <mesh geometry={cyl} material={c} position={p} scale={[r, h, r]} castShadow receiveShadow />;
}

/** Flat text sign (both sides readable when rotated to face the camera, +z). */
function Label({ p, w, h, lines, bg, r = 0, glow = 0.35 }: { p: V3; w: number; h: number; lines: { text: string; color?: string; size?: number }[]; bg: string; r?: number; glow?: number }) {
  const tex = useMemo(() => signTexture(lines, bg, Math.round(128 * (w / h)) * 2, 256), [JSON.stringify(lines), bg, w, h]);
  return (
    <mesh geometry={plane} position={p} scale={[w, h, 1]} rotation={[0, r, 0]}>
      <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={glow} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ---------------------------------------------------------------- small lot items
function Vending() {
  return (
    <group position={[23, 0, -4]}>
      <B p={[-0.7, 1, 0]} s={[1.1, 2, 0.8]} c={col('#dc2626', 0.4)} />
      <B p={[-0.7, 1.2, 0.41]} s={[0.8, 1.1, 0.02]} c={col('#fde68a', 0.2, 0, '#fbbf24')} />
      <B p={[0.6, 1, 0]} s={[1.1, 2, 0.8]} c={col('#2563eb', 0.4)} />
      <B p={[0.6, 1.2, 0.41]} s={[0.8, 1.1, 0.02]} c={col('#bfdbfe', 0.2, 0, '#60a5fa')} />
    </group>
  );
}
function Atm() {
  return (
    <group position={[48.8, 0, -3.2]}>
      <B p={[0, 1.15, 0]} s={[1.3, 2.3, 1]} c={col('#475569', 0.35, 0.4)} />
      <B p={[0, 1.55, 0.51]} s={[0.8, 0.5, 0.02]} c={col('#38bdf8', 0.2, 0, '#0ea5e9')} />
      <Label p={[0, 2.55, 0.52]} w={1.2} h={0.4} lines={[{ text: 'ATM', size: 150, color: '#fff' }]} bg="#1d4ed8" />
    </group>
  );
}
function AirWater() {
  return (
    <group position={[-37.5, 0, 2]}>
      <B p={[0, 0.9, 0]} s={[0.9, 1.8, 0.6]} c={col('#0ea5e9', 0.4)} />
      <C p={[0.6, 0.9, 0.2]} r={0.05} h={1.4} c={col('#111827')} />
      <Label p={[0, 2.2, 0.31]} w={1.6} h={0.5} lines={[{ text: 'HAVA • SU', size: 110, color: '#fff' }]} bg="#0369a1" />
    </group>
  );
}
function EvChargers() {
  return (
    <group position={[-19, 0, -11.5]}>
      {[-3, 3].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <B p={[0, 0.02, 3]} s={[3, 0.04, 5.5]} c={col('#16a34a', 0.8)} />
          <B p={[0, 1.1, 0]} s={[0.8, 2.2, 0.6]} c={col('#f8fafc', 0.3)} />
          <B p={[0, 1.6, 0.31]} s={[0.5, 0.5, 0.02]} c={col('#22c55e', 0.2, 0, '#22c55e')} />
        </group>
      ))}
      <Label p={[0, 3.2, 0]} w={4.5} h={0.9} lines={[{ text: '⚡ ŞARJ', size: 120, color: '#fff' }]} bg="#15803d" />
      <C p={[0, 1.4, -0.1]} r={0.07} h={2.8} c={col('#334155')} />
    </group>
  );
}
function Wc() {
  return (
    <group position={[-36.5, 0, -9]}>
      <B p={[0, 1.4, 0]} s={[4, 2.8, 3.4]} c={col('#e2e8f0', 0.7)} />
      <B p={[0, 2.9, 0]} s={[4.4, 0.2, 3.8]} c={col('#334155')} />
      <B p={[-0.8, 1, 1.71]} s={[0.8, 1.9, 0.02]} c={col('#64748b')} />
      <B p={[0.8, 1, 1.71]} s={[0.8, 1.9, 0.02]} c={col('#64748b')} />
      <Label p={[0, 2.35, 1.72]} w={2.2} h={0.55} lines={[{ text: 'WC 🚻', size: 120, color: '#0f172a' }]} bg="#f8fafc" glow={0.15} />
    </group>
  );
}
function Bakery() {
  return (
    <group position={[19, 0, -8]}>
      <B p={[0, 1.4, 0]} s={[4.5, 2.8, 3.5]} c={col('#fef3c7', 0.7)} />
      <B p={[0, 2.5, 2.1]} s={[4.7, 0.12, 1.2]} c={col('#b45309', 0.6)} r={0} />
      <B p={[0, 1.1, 1.76]} s={[3, 0.9, 0.02]} c={col('#fde68a', 0.2, 0, '#f59e0b')} />
      <Label p={[0, 3.25, 0]} w={3.6} h={0.8} lines={[{ text: '🥐 FIRIN', size: 120, color: '#fff' }]} bg="#92400e" />
    </group>
  );
}
function ColdStorage() {
  return (
    <group position={[44, 0, -16.5]}>
      <B p={[0, 1.5, 0]} s={[6, 3, 4]} c={col('#e0f2fe', 0.5)} />
      <Label p={[0, 2.2, 2.01]} w={3.2} h={0.7} lines={[{ text: '❄ SOĞUK DEPO', size: 90, color: '#0c4a6e' }]} bg="#f0f9ff" glow={0.1} />
    </group>
  );
}
function HeatPumps() {
  return (
    <group position={[30, 0, -15.2]}>
      {[0, 3].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <B p={[0, 0.7, 0]} s={[2.2, 1.4, 1]} c={col('#cbd5e1', 0.4, 0.3)} />
          <C p={[0, 0.75, 0.51]} r={0.5} h={0.02} c={col('#475569')} />
        </group>
      ))}
    </group>
  );
}
function SecurityCams() {
  return (
    <group>
      {([[25.2, -1.8], [46.8, -1.8], [-38, 40], [60, 40]] as [number, number][]).map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <C p={[0, 2.5, 0]} r={0.06} h={5} c={col('#334155')} />
          <B p={[0, 5, 0.25]} s={[0.3, 0.3, 0.6]} c={col('#f8fafc', 0.3)} />
          <B p={[0, 5, 0.56]} s={[0.15, 0.15, 0.02]} c={col('#ef4444', 0.3, 0, '#ef4444')} />
        </group>
      ))}
    </group>
  );
}
function SmartTanks() {
  return (
    <group position={[-5, 0, 24]}>
      <C p={[0, 2, 0]} r={0.08} h={4} c={col('#94a3b8', 0.3, 0.6)} />
      <B p={[0, 4.1, 0]} s={[0.5, 0.25, 0.5]} c={col('#22d3ee', 0.2, 0, '#06b6d4')} />
    </group>
  );
}
function Rainwater() {
  return (
    <group position={[44, 0, 16.5]}>
      <C p={[0, 1.6, 0]} r={1.4} h={3.2} c={col('#15803d', 0.6)} />
      <Label p={[0, 1.8, 1.42]} w={1.8} h={0.45} lines={[{ text: '💧 GERİ DÖNÜŞÜM', size: 70, color: '#fff' }]} bg="#166534" />
    </group>
  );
}
function Battery() {
  return (
    <group position={[-37.5, 0, 30]}>
      <B p={[0, 1.3, 0]} s={[2.4, 2.6, 6]} c={col('#f8fafc', 0.5)} />
      <Label p={[1.21, 1.6, 0]} w={4} h={0.8} r={Math.PI / 2} lines={[{ text: '🔋 ENERJİ DEPOSU', size: 80, color: '#065f46' }]} bg="#ecfdf5" glow={0.1} />
    </group>
  );
}
function Vacuum() {
  return (
    <group position={[44, 0, 31]}>
      {[0, 3.5].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <B p={[0, 0.8, 0]} s={[0.9, 1.6, 0.7]} c={col('#f97316', 0.4)} />
          <C p={[0, 2.2, 0]} r={0.05} h={1.4} c={col('#111827')} />
        </group>
      ))}
      <Label p={[1.75, 2.9, 0]} w={3.4} h={0.6} lines={[{ text: 'SÜPÜRGE', size: 110, color: '#fff' }]} bg="#c2410c" />
    </group>
  );
}
function TruckLane() {
  return (
    <group position={[60, 0, 14]}>
      <B p={[0, 0.15, 0]} s={[2, 0.3, 6]} c={col('#cbd5e1', 0.8)} />
      <B p={[0, 1.2, 0]} s={[0.9, 1.9, 1.2]} c={col('#0f172a', 0.4)} />
      <Label p={[0, 3, 0]} w={3} h={0.7} r={Math.PI / 2} lines={[{ text: 'TIR MOTORİN', size: 80, color: '#fde68a' }]} bg="#111827" />
    </group>
  );
}
function TireHotel() {
  return (
    <group position={[-75, 0, 18]}>
      <B p={[0, 2, 0]} s={[8, 4, 6]} c={col('#334155', 0.7)} />
      {[-2.4, 0, 2.4].map((x) => (
        <group key={x}>
          {[0.4, 1.0, 1.6].map((y) => (
            <mesh key={y} position={[x, y, 3.6]} rotation={[Math.PI / 2, 0, 0]} material={col('#111827', 0.9)} castShadow>
              <torusGeometry args={[0.45, 0.2, 8, 16]} />
            </mesh>
          ))}
        </group>
      ))}
      <Label p={[0, 3.3, 3.01]} w={5} h={0.9} lines={[{ text: '🛞 LASTİK OTELİ', size: 80, color: '#fff' }]} bg="#0f172a" />
    </group>
  );
}
function OilChange() {
  return (
    <group position={[-58, 0, 12]}>
      <C p={[0, 2, 0]} r={0.08} h={4} c={col('#334155')} />
      <Label p={[0, 4.2, 0]} w={3.6} h={1} lines={[{ text: 'HIZLI YAĞ', size: 80, color: '#fde68a' }, { text: '15 dk', size: 60, color: '#fff' }]} bg="#a16207" />
    </group>
  );
}
function WifiPole() {
  return (
    <group position={[48.8, 0, -10]}>
      <C p={[0, 1.6, 0]} r={0.06} h={3.2} c={col('#334155')} />
      <Label p={[0, 3.4, 0]} w={1.8} h={0.6} lines={[{ text: '📶 Wi-Fi', size: 110, color: '#fff' }]} bg="#7c3aed" />
    </group>
  );
}
function Flags({ colors }: { colors: string[] }) {
  return (
    <group position={[-38, 0, 38]}>
      {colors.map((c, i) => (
        <group key={i} position={[0, 0, -i * 3]}>
          <C p={[0, 2.5, 0]} r={0.05} h={5} c={col('#e2e8f0', 0.3, 0.5)} />
          <B p={[0.55, 3.4, 0]} s={[1, 2.6, 0.04]} c={col(c, 0.6)} />
        </group>
      ))}
    </group>
  );
}
function Billboard({ x, z, lines, bg }: { x: number; z: number; lines: { text: string; color?: string; size?: number }[]; bg: string }) {
  return (
    <group position={[x, 0, z]}>
      <C p={[-3, 3, -0.3]} r={0.25} h={6} c={col('#475569', 0.4, 0.5)} />
      <C p={[3, 3, -0.3]} r={0.25} h={6} c={col('#475569', 0.4, 0.5)} />
      <B p={[0, 7.5, -0.45]} s={[12.4, 5.4, 0.3]} c={col('#1f2937')} />
      <Label p={[0, 7.5, -0.28]} w={12} h={5} lines={lines} bg={bg} glow={0.5} />
    </group>
  );
}

// ---------------------------------------------------------------- rest area (east of the station)
const REST = { x: 106, z0: -38, z1: 42 };

function Motel() {
  return (
    <group position={[128, 0, -22]}>
      <B p={[0, 3.2, 0]} s={[30, 6.4, 11]} c={col('#fde7c7', 0.75)} />
      <B p={[0, 6.6, 0]} s={[31, 0.4, 12]} c={col('#7c2d12', 0.7)} />
      {/* balcony walkway */}
      <B p={[0, 3.2, 6]} s={[30, 0.25, 1.4]} c={col('#a8a29e')} />
      {Array.from({ length: 8 }, (_, i) => -13 + i * 3.7).map((x) => (
        <group key={x}>
          <B p={[x, 1.3, 5.52]} s={[1, 2.1, 0.05]} c={col('#92400e')} />
          <B p={[x + 1.3, 1.6, 5.52]} s={[1.1, 1, 0.05]} c={col('#bae6fd', 0.1, 0, '#7dd3fc')} />
          <B p={[x, 4.5, 5.52]} s={[1, 2.1, 0.05]} c={col('#92400e')} />
          <B p={[x + 1.3, 4.8, 5.52]} s={[1.1, 1, 0.05]} c={col('#bae6fd', 0.1, 0, '#7dd3fc')} />
        </group>
      ))}
      <B p={[0, 0.02, 12]} s={[30, 0.04, 12]} c={col('#3f3f46', 0.95)} />
      <C p={[-17, 4, 7]} r={0.25} h={8} c={col('#334155')} />
      <Label p={[-17, 8.8, 7]} w={6} h={2.4} lines={[{ text: 'MOTEL', size: 110, color: '#f43f5e' }, { text: '24 oda • boş', size: 50, color: '#fde68a' }]} bg="#0f172a" glow={0.8} />
    </group>
  );
}
function Mescit() {
  return (
    <group position={[114, 0, 18]}>
      <B p={[0, 2, 0]} s={[7, 4, 7]} c={col('#f8fafc', 0.6)} />
      <mesh geometry={sph} material={col('#64748b', 0.4, 0.4)} position={[0, 4, 0]} scale={[2.8, 2.6, 2.8]} castShadow />
      <C p={[4.4, 4.5, -2.5]} r={0.45} h={9} c={col('#f8fafc', 0.6)} />
      <mesh position={[4.4, 9.6, -2.5]} material={col('#64748b', 0.4, 0.4)} castShadow>
        <coneGeometry args={[0.55, 1.6, 10]} />
      </mesh>
      <B p={[0, 1.2, 3.51]} s={[1.6, 2.4, 0.04]} c={col('#065f46')} />
    </group>
  );
}
function Playground() {
  return (
    <group position={[132, 0, 18]}>
      <B p={[0, 0.03, 0]} s={[14, 0.06, 10]} c={col('#fcd34d', 1)} />
      {/* slide */}
      <B p={[-3, 1.5, -1]} s={[2, 3, 2]} c={col('#ef4444', 0.5)} />
      <B p={[-3, 1.2, 2]} s={[1.2, 0.2, 4.2]} c={col('#3b82f6', 0.4)} r={0} />
      {/* swings */}
      <B p={[3, 3, 0]} s={[5, 0.2, 0.2]} c={col('#16a34a', 0.5)} />
      <C p={[0.6, 1.5, 0]} r={0.1} h={3} c={col('#16a34a')} />
      <C p={[5.4, 1.5, 0]} r={0.1} h={3} c={col('#16a34a')} />
      <B p={[2, 0.8, 0]} s={[0.8, 0.1, 0.4]} c={col('#f97316')} />
      <B p={[4, 0.8, 0]} s={[0.8, 0.1, 0.4]} c={col('#a855f7')} />
      <Label p={[0, 3.6, 5.1]} w={4} h={0.8} lines={[{ text: '🛝 OYUN ALANI', size: 80, color: '#fff' }]} bg="#db2777" />
    </group>
  );
}
function Picnic() {
  return (
    <group position={[118, 0, 34]}>
      {[0, 10].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {[[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([a, b]) => (
            <C key={`${a}${b}`} p={[a, 1.4, b]} r={0.12} h={2.8} c={col('#78350f')} />
          ))}
          <mesh position={[0, 3.5, 0]} material={col('#b45309', 0.8)} castShadow rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[3.6, 1.6, 4]} />
          </mesh>
          <B p={[0, 0.75, 0]} s={[2.4, 0.12, 1.2]} c={col('#a16207')} />
          <B p={[0, 0.45, 1.1]} s={[2.4, 0.1, 0.4]} c={col('#a16207')} />
          <B p={[0, 0.45, -1.1]} s={[2.4, 0.1, 0.4]} c={col('#a16207')} />
        </group>
      ))}
    </group>
  );
}
function PetArea() {
  const posts = useMemo(() => {
    const out: V3[] = [];
    for (let x = -5; x <= 5; x += 1.25) out.push([x, 0.5, -4], [x, 0.5, 4]);
    for (let z = -4; z <= 4; z += 1.25) out.push([-5, 0.5, z], [5, 0.5, z]);
    return out;
  }, []);
  const m = mats();
  return (
    <group position={[142, 0, 34]}>
      <B p={[0, 0.03, 0]} s={[10, 0.06, 8]} c={col('#4d7c0f', 1)} />
      {posts.map((p, i) => (
        <mesh key={i} position={p} scale={[0.1, 1, 0.1]} geometry={box} material={m.fence} />
      ))}
      <B p={[2, 0.35, 1]} s={[1.4, 0.7, 1]} c={col('#b45309')} />
      <Label p={[0, 1.8, 4.05]} w={3.4} h={0.6} lines={[{ text: '🐕 EVCİL DOSTLAR', size: 70, color: '#fff' }]} bg="#365314" />
    </group>
  );
}
function StaffLounge() {
  return (
    <group position={[114, 0, -2]}>
      <B p={[0, 1.6, 0]} s={[7, 3.2, 5]} c={col('#e7e5e4', 0.7)} />
      <B p={[0, 3.3, 0]} s={[7.4, 0.2, 5.4]} c={col('#0f766e')} />
      <Label p={[0, 2.4, 2.51]} w={4} h={0.6} lines={[{ text: 'PERSONEL ODASI', size: 70, color: '#134e4a' }]} bg="#f0fdfa" glow={0.1} />
    </group>
  );
}

const RestArea = memo(function RestArea({ show }: { show: Record<string, boolean> }) {
  const any = show.motel || show.mescit || show.playground || show.picnic || show.pet_area || show.staff_lounge;
  if (!any) return null;
  return (
    <group>
      {/* pad + footpath */}
      <B p={[REST.x + 22, 0.02, (REST.z0 + REST.z1) / 2]} s={[46, 0.04, REST.z1 - REST.z0]} c={col('#6b8e4e', 1)} />
      <B p={[REST.x + 3, 0.05, (REST.z0 + REST.z1) / 2]} s={[3, 0.04, REST.z1 - REST.z0]} c={col('#d6d3d1', 0.9)} />
      <B p={[REST.x + 22, 0.05, 8]} s={[40, 0.04, 2.5]} c={col('#d6d3d1', 0.9)} />
      <Prop kit="city-suburban" name="tree-large" p={[REST.x + 40, 0, 0]} s={11} />
      <Prop kit="city-suburban" name="tree-small" p={[REST.x + 8, 0, 30]} s={11} />
      {show.motel && <Motel />}
      {show.mescit && <Mescit />}
      {show.playground && <Playground />}
      {show.picnic && <Picnic />}
      {show.pet_area && <PetArea />}
      {show.staff_lounge && <StaffLounge />}
    </group>
  );
});

const IDS: UpgradeId[] = [
  'vending', 'atm', 'air_water', 'ev_charger', 'wc_renovation', 'bakery', 'cold_storage', 'heat_pump', 'security_cam', 'smart_tanks',
  'rainwater', 'battery', 'vacuum', 'truck_lane', 'tire_hotel', 'oil_change', 'wifi', 'loyalty_card', 'mobile_app', 'social_media',
  'billboard', 'brand_campaign', 'marine_dock', 'motel', 'mescit', 'playground', 'picnic', 'pet_area', 'staff_lounge',
];

export function Amenities() {
  const owned = useSt(useShallow((s: GameState) => IDS.map((id) => (has(s, id) ? '1' : '0')).join('')));
  const name = useSt((s) => s.stationName);
  const regionId = useSt((s) => s.regionId);
  const show = useMemo(() => Object.fromEntries(IDS.map((id, i) => [id, owned[i] === '1'])) as Record<string, boolean>, [owned]);
  return (
    <group>
      {show.vending && <Vending />}
      {show.atm && <Atm />}
      {show.air_water && <AirWater />}
      {show.ev_charger && <EvChargers />}
      {show.wc_renovation && <Wc />}
      {show.bakery && <Bakery />}
      {show.cold_storage && <ColdStorage />}
      {show.heat_pump && <HeatPumps />}
      {show.security_cam && <SecurityCams />}
      {show.smart_tanks && <SmartTanks />}
      {show.rainwater && <Rainwater />}
      {show.battery && <Battery />}
      {show.vacuum && <Vacuum />}
      {show.truck_lane && <TruckLane />}
      {show.tire_hotel && <TireHotel />}
      {show.oil_change && <OilChange />}
      {show.wifi && <WifiPole />}
      {(show.loyalty_card || show.mobile_app || show.social_media) && (
        <Flags colors={[show.loyalty_card && '#f59e0b', show.mobile_app && '#7c3aed', show.social_media && '#0ea5e9'].filter(Boolean) as string[]} />
      )}
      {show.billboard && (
        <Billboard x={-96} z={34} bg="#0f766e" lines={[{ text: name.toUpperCase(), size: 34, color: '#fde68a' }, { text: 'YAKIT • MARKET • KAFE', size: 26, color: '#fff' }, { text: '500 m ileride ➜', size: 24, color: '#99f6e4' }]} />
      )}
      {show.brand_campaign && (
        <Billboard x={-122} z={34} bg="#9a3412" lines={[{ text: 'BÖLGENİN 1 NUMARASI', size: 30, color: '#fff' }, { text: name.toUpperCase(), size: 34, color: '#fde68a' }]} />
      )}
      {show.marine_dock && <MarineDock regionId={regionId} />}
      <RestArea show={show} />
    </group>
  );
}
