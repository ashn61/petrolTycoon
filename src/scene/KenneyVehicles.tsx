// Kenney "Car Kit" (CC0, www.kenney.nl) vehicle models, loaded as GLB from /public/models/car-kit.
// Falls back to the procedural models when a model is missing or fails to load.

import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { VehicleModel } from './VehicleModels';
import { repaint } from './paint';
import { VEHICLE_KINDS } from '../game/config/balance';
import type { VehicleKind } from '../game/types';

const BASE = `${import.meta.env.BASE_URL}models/car-kit/`;

/** Model variants per vehicle kind (weighted by repetition). Bus & tanker stay procedural. */
const VARIANTS: Partial<Record<VehicleKind, string[]>> = {
  car: ['sedan', 'sedan', 'sedan', 'sedan', 'hatchback-sports', 'hatchback-sports', 'hatchback-sports', 'sedan-sports', 'sedan-sports', 'taxi', 'sedan', 'hatchback-sports', 'police'],
  suv: ['suv', 'suv', 'suv-luxury', 'suv-luxury'],
  van: ['van', 'van', 'van', 'delivery', 'delivery', 'delivery-flat', 'ambulance'],
  truck: ['truck', 'truck', 'truck-flat', 'garbage-truck', 'firetruck'],
};

export const KENNEY_MODELS = [...new Set(Object.values(VARIANTS).flat())] as string[];
export const modelFor = (kind: VehicleKind | 'tanker', variant: number): string | null => {
  const list = kind === 'tanker' ? undefined : VARIANTS[kind];
  if (!list) return null;
  return list[Math.min(list.length - 1, Math.floor(variant * list.length))];
};

/** Max footprint width (m) so scaled-up trucks do not get absurdly wide. */
const MAX_WIDTH: Record<VehicleKind, number> = { car: 2.0, suv: 2.15, van: 2.2, truck: 2.6, bus: 2.6, pickup: 2.1, tractor: 2.3, moto: 0.9 };

interface Prepared {
  scene: THREE.Object3D;
  scale: number;
  offsetY: number;
  offsetZ: number;
}
const prepared = new Map<string, Prepared>();

/** Measure once per model: scale to the simulated vehicle length, sit on the ground, center. */
function prepare(name: string, kind: VehicleKind, scene: THREE.Object3D): Prepared {
  const key = `${name}|${kind}`;
  let p = prepared.get(key);
  if (p) return p;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const targetLen = VEHICLE_KINDS[kind].length;
  const scale = Math.min(targetLen / size.z, MAX_WIDTH[kind] / size.x);
  p = { scene, scale, offsetY: -box.min.y * scale, offsetZ: -((box.min.z + box.max.z) / 2) * scale };
  prepared.set(key, p);
  return p;
}

// ---------------------------------------------------------------- paint variants
/** Liveried vehicles keep their factory colours. */
const FIXED_LIVERY = new Set(['taxi', 'police', 'ambulance', 'firetruck', 'garbage-truck']);

function KenneyModel({ name, kind, paint }: { name: string; kind: VehicleKind; paint: string }) {
  const gltf = useGLTF(`${BASE}${name}.glb`);
  const p = prepare(name, kind, gltf.scene);
  // clone shares geometries & materials: cheap per vehicle; repainted materials are cached per colour
  const obj = useMemo(() => {
    const clone = p.scene.clone(true);
    if (FIXED_LIVERY.has(name)) return clone;
    repaint(clone, name, p.scene, paint, { clearcoat: true });
    return clone;
  }, [p, name, paint]);
  return (
    <group position={[0, p.offsetY, p.offsetZ]} scale={p.scale}>
      <primitive object={obj} />
    </group>
  );
}

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('[models] Araç modeli yüklenemedi, yedek model kullanılıyor:', err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Vehicle visual: Kenney model when available, procedural model otherwise / while loading. */
export function VehicleVisual({ kind, variant, color }: { kind: VehicleKind | 'tanker'; variant: number; color: string }) {
  const name = modelFor(kind, variant);
  const procedural = <VehicleModel kind={kind} color={color} />;
  if (!name || kind === 'tanker') return procedural;
  return (
    <Fallback fallback={procedural}>
      <Suspense fallback={procedural}>
        <KenneyModel name={name} kind={kind} paint={color} />
      </Suspense>
    </Fallback>
  );
}

/** Start downloading all vehicle models right away (they're small, ~170 KB each). */
export function preloadVehicleModels() {
  for (const n of KENNEY_MODELS) useGLTF.preload(`${BASE}${n}.glb`);
}
