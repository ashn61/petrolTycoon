// Generic Kenney GLB prop (CC0, www.kenney.nl). Shares geometry/material via clone.

import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { repaint } from './paint';
import { Component, Suspense, memo, useMemo, useRef, useState, type ReactNode } from 'react';

export type Kit = 'city-commercial' | 'city-suburban' | 'city-industrial' | 'city-roads' | 'car-kit';
const url = (kit: Kit, name: string) => `${import.meta.env.BASE_URL}models/${kit}/${name}.glb`;

const shadowSet = new WeakSet<THREE.Object3D>();
function enableShadows(o: THREE.Object3D) {
  if (shadowSet.has(o)) return;
  shadowSet.add(o);
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
}

function PropInner({ kit, name, p, r, s, paint }: { kit: Kit; name: string; p: [number, number, number]; r: number; s: number; paint?: string }) {
  const gltf = useGLTF(url(kit, name));
  enableShadows(gltf.scene);
  const obj = useMemo(() => {
    const c = gltf.scene.clone(true);
    if (paint) repaint(c, `${kit}/${name}`, gltf.scene, paint);
    return c;
  }, [gltf.scene, kit, name, paint]);
  return <primitive object={obj} position={p} rotation={[0, r, 0]} scale={s} />;
}

class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('[props] Model yüklenemedi:', err);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export interface PropSpec {
  kit: Kit;
  name: string;
  p: [number, number, number];
  r?: number;
  s?: number;
  /** repaint the model's main colour (walls) */
  paint?: string;
}

/** Kenney city kits use ~1 unit = 12 m. */
export const CITY_SCALE = 12;

export const Prop = memo(function Prop({ kit, name, p, r = 0, s = CITY_SCALE, paint }: PropSpec) {
  return (
    <Safe>
      <Suspense fallback={null}>
        <PropInner kit={kit} name={name} p={p} r={r} s={s} paint={paint} />
      </Suspense>
    </Safe>
  );
});

export function preloadProps(list: PropSpec[]) {
  const seen = new Set<string>();
  for (const x of list) {
    const u = url(x.kit, x.name);
    if (!seen.has(u)) {
      seen.add(u);
      useGLTF.preload(u);
    }
  }
}

/**
 * True while the camera looks at a point within `range` meters (x axis) of `x`.
 * Checked a few times per second; used to skip drawing far-away regions.
 */
export function useNearCamera(x: number, z: number, range = 420): boolean {
  const { controls, camera } = useThree();
  const [near, setNear] = useState(true);
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.3) return;
    acc.current = 0;
    const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const cx = target ? target.x : camera.position.x;
    const cz = target ? target.z : camera.position.z;
    const n = Math.max(Math.abs(cx - x), Math.abs(cz - z)) < range;
    if (n !== near) setNear(n);
  });
  return near;
}
