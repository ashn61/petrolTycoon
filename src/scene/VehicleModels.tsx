// Procedural vehicle models built from shared, cached geometries/materials.
// All models face +z, origin at ground center.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { memo } from 'react';
import { mats } from './materials';
import type { VehicleKind } from '../game/types';

const geoCache = new Map<string, THREE.BufferGeometry>();
function rbox(w: number, h: number, d: number, r: number) {
  const key = `rb${w}|${h}|${d}|${r}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 3, r);
    geoCache.set(key, g);
  }
  return g;
}
const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const tankGeo = new THREE.CapsuleGeometry(1, 1, 6, 18).rotateX(Math.PI / 2);

const paintCache = new Map<string, THREE.MeshStandardMaterial>();
function paint(color: string) {
  let m = paintCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.55, envMapIntensity: 1 });
    paintCache.set(color, m);
  }
  return m;
}

function Wheel({ x, z, r, w }: { x: number; z: number; r: number; w: number }) {
  const m = mats();
  return (
    <group position={[x, r, z]}>
      <mesh geometry={wheelGeo} material={m.rubber} scale={[w, r, r]} castShadow />
      <mesh geometry={rimGeo} material={m.rim} scale={[w + 0.02, r * 0.58, r * 0.58]} />
    </group>
  );
}

function Wheels({ track, axles, r, w = 0.28 }: { track: number; axles: number[]; r: number; w?: number }) {
  return (
    <>
      {axles.map((z) => (
        <group key={z}>
          <Wheel x={track / 2} z={z} r={r} w={w} />
          <Wheel x={-track / 2} z={z} r={r} w={w} />
        </group>
      ))}
    </>
  );
}

function Lights({ width, frontZ, backZ, y }: { width: number; frontZ: number; backZ: number; y: number }) {
  const m = mats();
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={boxGeo} material={m.headlight} position={[s * width * 0.36, y, frontZ]} scale={[width * 0.2, 0.14, 0.06]} />
          <mesh geometry={boxGeo} material={m.taillight} position={[s * width * 0.38, y, backZ]} scale={[width * 0.18, 0.14, 0.06]} />
        </group>
      ))}
    </>
  );
}

function Car({ color, suv }: { color: string; suv?: boolean }) {
  const m = mats();
  const L = suv ? 4.8 : 4.4;
  const W = suv ? 2.0 : 1.85;
  const bodyH = suv ? 0.95 : 0.7;
  const lift = suv ? 0.42 : 0.3;
  const cabinH = suv ? 0.75 : 0.62;
  const cabinL = suv ? 2.9 : 2.3;
  return (
    <group>
      <mesh geometry={rbox(W, bodyH, L, 0.22)} material={paint(color)} position={[0, lift + bodyH / 2, 0]} castShadow receiveShadow />
      <mesh geometry={rbox(W * 0.86, cabinH, cabinL, 0.2)} material={paint(color)} position={[0, lift + bodyH + cabinH / 2 - 0.05, suv ? -0.25 : -0.2]} castShadow />
      {/* glasses */}
      <mesh geometry={rbox(W * 0.88, cabinH * 0.7, cabinL * 0.94, 0.12)} material={m.carGlass} position={[0, lift + bodyH + cabinH * 0.45, suv ? -0.25 : -0.2]} />
      <Lights width={W} frontZ={L / 2 + 0.01} backZ={-L / 2 - 0.01} y={lift + bodyH * 0.6} />
      <Wheels track={W - 0.1} axles={[L * 0.32, -L * 0.32]} r={suv ? 0.42 : 0.34} />
    </group>
  );
}

function Van({ color }: { color: string }) {
  const m = mats();
  return (
    <group>
      <mesh geometry={rbox(2.0, 1.9, 5.2, 0.2)} material={paint(color)} position={[0, 0.35 + 0.95, -0.2]} castShadow receiveShadow />
      <mesh geometry={rbox(1.95, 0.9, 1.2, 0.25)} material={paint(color)} position={[0, 0.35 + 0.45, 2.3]} castShadow />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 1.75, 2.36]} scale={[1.8, 0.65, 0.05]} rotation={[-0.35, 0, 0]} />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 1.8, 0.8]} scale={[2.02, 0.55, 1.0]} />
      <Lights width={2} frontZ={2.91} backZ={-2.81} y={0.8} />
      <Wheels track={1.9} axles={[1.75, -1.75]} r={0.38} />
    </group>
  );
}

function Truck({ color }: { color: string }) {
  const m = mats();
  return (
    <group>
      {/* cab */}
      <mesh geometry={rbox(2.4, 2.6, 2.2, 0.25)} material={paint(color)} position={[0, 0.6 + 1.3, 3.1]} castShadow />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 2.5, 4.2]} scale={[2.2, 1.0, 0.05]} />
      {/* chassis */}
      <mesh geometry={boxGeo} material={m.darkSteel} position={[0, 0.75, 0]} scale={[2.2, 0.35, 8.4]} castShadow />
      {/* cargo */}
      <mesh geometry={rbox(2.5, 2.9, 5.8, 0.08)} material={m.white} position={[0, 0.95 + 1.45, -1.25]} castShadow receiveShadow />
      <mesh geometry={boxGeo} material={paint(color)} position={[0, 2.4, -1.25]} scale={[2.52, 0.35, 5.6]} />
      <Lights width={2.4} frontZ={4.22} backZ={-4.16} y={1.0} />
      <Wheels track={2.1} axles={[3.0, -2.2, -3.4]} r={0.52} w={0.4} />
    </group>
  );
}

function Bus({ color }: { color: string }) {
  const m = mats();
  return (
    <group>
      <mesh geometry={rbox(2.55, 2.9, 11, 0.3)} material={m.white} position={[0, 0.45 + 1.45, 0]} castShadow receiveShadow />
      <mesh geometry={boxGeo} material={paint(color)} position={[0, 0.95, 0]} scale={[2.57, 0.5, 10.8]} />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 2.25, -0.2]} scale={[2.58, 0.95, 9.6]} />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 2.0, 5.48]} scale={[2.3, 1.5, 0.05]} />
      <Lights width={2.55} frontZ={5.51} backZ={-5.51} y={0.9} />
      <Wheels track={2.3} axles={[3.6, -3.4]} r={0.5} w={0.38} />
    </group>
  );
}

function Tanker() {
  const m = mats();
  return (
    <group>
      <mesh geometry={rbox(2.4, 2.5, 2.2, 0.25)} material={paint('#f59e0b')} position={[0, 0.6 + 1.25, 3.7]} castShadow />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 2.4, 4.81]} scale={[2.2, 0.9, 0.05]} />
      <mesh geometry={boxGeo} material={m.darkSteel} position={[0, 0.75, 0]} scale={[2.0, 0.35, 9.6]} castShadow />
      <mesh geometry={tankGeo} material={m.steel} position={[0, 2.25, -1.0]} scale={[1.2, 1.15, 2.3]} castShadow />
      <mesh geometry={boxGeo} material={paint('#0f766e')} position={[0, 2.25, -1.0]} scale={[2.44, 0.4, 5.4]} />
      <Lights width={2.4} frontZ={4.82} backZ={-4.82} y={1.0} />
      <Wheels track={2.1} axles={[3.6, -2.6, -3.8]} r={0.52} w={0.4} />
    </group>
  );
}

function Pickup({ color }: { color: string }) {
  const m = mats();
  const L = 5.3;
  const W = 1.95;
  return (
    <group>
      <mesh geometry={rbox(W, 0.75, L, 0.18)} material={paint(color)} position={[0, 0.4 + 0.37, 0]} castShadow receiveShadow />
      {/* cab */}
      <mesh geometry={rbox(W * 0.94, 0.85, 2.1, 0.18)} material={paint(color)} position={[0, 1.55, 0.75]} castShadow />
      <mesh geometry={rbox(W * 0.96, 0.55, 1.95, 0.1)} material={m.carGlass} position={[0, 1.62, 0.75]} />
      {/* open bed */}
      <mesh geometry={boxGeo} material={m.darkSteel} position={[0, 1.16, -1.35]} scale={[W * 0.86, 0.06, 2.3]} />
      <mesh geometry={boxGeo} material={paint(color)} position={[0, 1.4, -2.58]} scale={[W, 0.5, 0.1]} castShadow />
      <Lights width={W} frontZ={L / 2 + 0.01} backZ={-L / 2 - 0.01} y={0.95} />
      <Wheels track={W - 0.05} axles={[1.75, -1.6]} r={0.44} w={0.32} />
    </group>
  );
}

/** Farm tractor: big rear wheels, small front wheels, cab with roll frame, front weights. */
function Tractor({ color }: { color: string }) {
  const m = mats();
  return (
    <group>
      {/* hood / engine */}
      <mesh geometry={rbox(1.1, 1.0, 2.2, 0.15)} material={paint(color)} position={[0, 1.15, 0.9]} castShadow receiveShadow />
      <mesh geometry={boxGeo} material={m.darkSteel} position={[0, 0.9, 2.15]} scale={[1.0, 0.5, 0.35]} castShadow />
      {/* exhaust */}
      <mesh geometry={wheelGeo} material={m.darkSteel} position={[0.35, 2.2, 1.3]} rotation={[0, 0, Math.PI / 2]} scale={[1.0, 0.07, 0.07]} />
      {/* cab */}
      <mesh geometry={boxGeo} material={paint(color)} position={[0, 1.15, -0.75]} scale={[1.4, 0.7, 1.4]} castShadow />
      <mesh geometry={boxGeo} material={m.carGlass} position={[0, 2.1, -0.75]} scale={[1.36, 1.2, 1.36]} />
      <mesh geometry={boxGeo} material={paint(color)} position={[0, 2.78, -0.75]} scale={[1.6, 0.12, 1.6]} castShadow />
      {/* big rear wheels, small front wheels */}
      <Wheel x={0.95} z={-0.75} r={0.85} w={0.45} />
      <Wheel x={-0.95} z={-0.75} r={0.85} w={0.45} />
      <Wheel x={0.75} z={1.5} r={0.48} w={0.3} />
      <Wheel x={-0.75} z={1.5} r={0.48} w={0.3} />
      <mesh geometry={boxGeo} material={m.headlight} position={[0, 1.3, 2.02]} scale={[0.8, 0.14, 0.05]} />
    </group>
  );
}

/** Motorcycle with rider. */
function Moto({ color }: { color: string }) {
  const m = mats();
  const jacket = paint(color === '#f1f5f9' ? '#1f2937' : '#111827');
  return (
    <group>
      <Wheel x={0} z={0.75} r={0.33} w={0.12} />
      <Wheel x={0} z={-0.75} r={0.33} w={0.14} />
      <mesh geometry={rbox(0.35, 0.35, 1.3, 0.12)} material={paint(color)} position={[0, 0.65, 0.05]} castShadow />
      <mesh geometry={rbox(0.3, 0.2, 0.6, 0.08)} material={m.darkSteel} position={[0, 0.88, -0.3]} />
      <mesh geometry={boxGeo} material={m.darkSteel} position={[0, 1.05, 0.62]} scale={[0.6, 0.05, 0.05]} />
      {/* rider */}
      <mesh geometry={rbox(0.42, 0.6, 0.35, 0.12)} material={jacket} position={[0, 1.25, -0.15]} rotation={[0.25, 0, 0]} castShadow />
      <mesh geometry={rbox(0.3, 0.3, 0.32, 0.14)} material={paint(color)} position={[0, 1.72, -0.05]} castShadow />
      <mesh geometry={boxGeo} material={m.headlight} position={[0, 0.85, 0.72]} scale={[0.15, 0.1, 0.04]} />
    </group>
  );
}

export const VehicleModel = memo(function VehicleModel({ kind, color }: { kind: VehicleKind | 'tanker'; color: string }) {
  switch (kind) {
    case 'car':
      return <Car color={color} />;
    case 'suv':
      return <Car color={color} suv />;
    case 'van':
      return <Van color={color} />;
    case 'truck':
      return <Truck color={color} />;
    case 'bus':
      return <Bus color={color} />;
    case 'tanker':
      return <Tanker />;
    case 'pickup':
      return <Pickup color={color} />;
    case 'tractor':
      return <Tractor color={color} />;
    case 'moto':
      return <Moto color={color} />;
  }
});
