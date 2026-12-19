// A competitor's station on a rival-owned plot: branded canopy, shop and price sign,
// with a few customers at the pumps. Tapping it opens the map (buy-out offer).

import * as THREE from 'three';
import { useMemo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useGame } from '../game/store';
import { STRATEGY } from '../game/config/rivals';
import type { RegionConfig } from '../game/config/regions';
import type { RivalState } from '../game/types';
import { LAND } from '../game/world/layout';
import { mats, signTexture } from './materials';
import { Prop } from './Props';

const box = new THREE.BoxGeometry(1, 1, 1);
const PAINTS = ['#f8fafc', '#1f2937', '#9ca3af', '#b91c1c', '#1d4ed8', '#065f46', '#f59e0b', '#7c3aed'];

function B({ p, s, m }: { p: [number, number, number]; s: [number, number, number]; m: THREE.Material }) {
  return <mesh geometry={box} material={m} position={p} scale={s} castShadow receiveShadow />;
}

export function RivalSite({ region, rival }: { region: RegionConfig; rival: RivalState }) {
  const m = mats();
  const open = useGame((s) => s.openPanel);
  const brand = useMemo(() => new THREE.MeshStandardMaterial({ color: rival.color, roughness: 0.5 }), [rival.color]);
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }), []);
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.4 }), []);
  const nameTex = useMemo(() => signTexture([{ text: rival.name.toUpperCase(), size: 56, color: '#ffffff' }], rival.color, 1024, 128), [rival.name, rival.color]);
  const pylonTex = useMemo(
    () =>
      signTexture(
        [
          { text: rival.short.toUpperCase(), size: 60, color: '#ffffff' },
          { text: STRATEGY[rival.strategy].label.toUpperCase(), size: 36, color: '#fde68a' },
          { text: 'RAKİP İSTASYON', size: 30, color: '#e2e8f0' },
        ],
        rival.color,
        512,
        360,
      ),
    [rival.short, rival.strategy, rival.color],
  );
  const cars = useMemo(() => {
    let k = Math.abs(region.originX * 3 + region.originZ * 7) + 7;
    const rnd = () => ((k = (k * 16807 + 11) % 2147483647) / 2147483647);
    const names = ['sedan', 'suv', 'hatchback-sports', 'sedan-sports', 'van', 'suv-luxury'];
    return [
      [-1, 10],
      [1, -4],
      [30, 3.5],
      [38, 3.5],
    ]
      .filter(() => rnd() < 0.8)
      .map(([x, z], i) => ({ name: names[Math.floor(rnd() * names.length)], x: x < 10 ? x * 4 : x, z, r: x < 10 ? Math.PI / 2 : 0, paint: PAINTS[(i * 3 + Math.floor(rnd() * 8)) % PAINTS.length] }));
  }, [region.originX, region.originZ]);
  const r = LAND.core;
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    open('harita');
  };
  return (
    <group onClick={onClick}>
      {/* forecourt */}
      <mesh position={[(r.minX + r.maxX) / 2, 0.025, (r.minZ + r.maxZ) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.asphalt} receiveShadow>
        <planeGeometry args={[r.maxX - r.minX, r.maxZ - r.minZ]} />
      </mesh>
      {/* pump islands */}
      {[7, -7].map((z) => (
        <group key={z}>
          <B p={[0, 0.15, z]} s={[10, 0.3, 1.6]} m={m.concrete} />
          {[-2.5, 2.5].map((x) => (
            <group key={x}>
              <B p={[x, 1.1, z]} s={[0.9, 1.9, 0.7]} m={white} />
              <B p={[x, 1.75, z]} s={[0.95, 0.35, 0.75]} m={brand} />
            </group>
          ))}
        </group>
      ))}
      {/* canopy */}
      {[[-6, 9], [6, 9], [-6, -9], [6, -9]].map(([x, z], i) => (
        <B key={i} p={[x, 2.6, z]} s={[0.5, 5.2, 0.5]} m={white} />
      ))}
      <B p={[0, 5.5, 0]} s={[16, 0.5, 22]} m={white} />
      <B p={[0, 5.15, 0]} s={[16.2, 0.4, 22.2]} m={brand} />
      <mesh position={[0, 5.4, 11.25]}>
        <planeGeometry args={[15, 1.1]} />
        <meshStandardMaterial map={nameTex} emissiveMap={nameTex} emissive="#ffffff" emissiveIntensity={0.35} />
      </mesh>
      {/* shop */}
      <B p={[36, 2, -7.5]} s={[20, 4, 11]} m={white} />
      <B p={[36, 4.3, -7.5]} s={[20.4, 0.6, 11.4]} m={brand} />
      <B p={[36, 1.5, -1.95]} s={[14, 2.4, 0.1]} m={glass} />
      <mesh position={[36, 3.35, -1.9]}>
        <planeGeometry args={[12, 1]} />
        <meshStandardMaterial map={nameTex} emissiveMap={nameTex} emissive="#ffffff" emissiveIntensity={0.35} />
      </mesh>
      {/* price pylon by the road */}
      <B p={[-34, 3.5, 37]} s={[0.5, 7, 0.5]} m={m.darkSteel} />
      <mesh position={[-34, 7.5, 37.3]}>
        <planeGeometry args={[7, 5]} />
        <meshStandardMaterial map={pylonTex} emissiveMap={pylonTex} emissive="#ffffff" emissiveIntensity={0.45} />
      </mesh>
      {cars.map((c, i) => (
        <Prop key={i} kit="car-kit" name={c.name} p={[c.x, 0, c.z]} r={c.r} s={1.9} paint={c.paint} />
      ))}
    </group>
  );
}
