// The continuous landscape: one height-mapped, vertex-coloured terrain mesh, the sea along the
// north edge with a foam line at the beach, and the inland lake.

import * as THREE from 'three';
import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Countryside } from './Countryside';
import { COASTAL, COASTAL_ROAD_Z, HAS_LAKE, LAKE, SEA_LEVEL, WATERLINE_D, coastZ, colorAt, heightAt, treeDensity } from '../game/world/geo';

/** Neutral (grey) speckle texture: adds ground detail without tinting the vertex colours. */
function detailTexture() {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n * n; i++) {
    const v = 200 + rnd() * 55;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // a few soft blotches
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`;
    ctx.beginPath();
    ctx.arc(rnd() * n, rnd() * n, 4 + rnd() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const tmp = new THREE.Color();
function buildTerrain(size: number, step: number, sinkInside: number) {
  const seg = Math.round(size / step);
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let h = heightAt(x, z);
    const c = colorAt(x, z, h);
    // the coarse outer ring hides under the detailed inner mesh
    if (sinkInside > 0 && Math.abs(x) < sinkInside && Math.abs(z) < sinkInside) h -= 6;
    pos.setY(i, h - 0.03);
    // colours are authored in sRGB; vertex colours are linear
    tmp.setRGB(c[0] * 0.66, c[1] * 0.68, c[2] * 0.6, THREE.SRGBColorSpace);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

const INNER = 2240; // detailed area (the whole playable map plus margin)
const OUTER = 5600; // coarse horizon ring

export const Terrain = memo(function Terrain() {
  const { inner, outer, mat } = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: detailTexture() });
    m.map!.repeat.set(INNER / 10, INNER / 10);
    return { inner: buildTerrain(INNER, 7, 0), outer: buildTerrain(OUTER, 40, INNER / 2 - 40), mat: m };
  }, []);
  const outerMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: '#cfcfcf' }), []);
  return (
    <group>
      <mesh geometry={inner} material={mat} receiveShadow />
      <mesh geometry={outer} material={outerMat} />
      {COASTAL && <Sea />}
      {HAS_LAKE && <Lake />}
      <Woods />
      <Countryside />
    </group>
  );
});

function Sea() {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1f78b4', roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.86, depthWrite: false }), []);
  const foam = useMemo(() => {
    // a strip following the waterline, broken up by a little noise
    const pts: number[] = [];
    const idx: number[] = [];
    const half = INNER / 2;
    const n = 400;
    for (let i = 0; i <= n; i++) {
      const x = -half + (i / n) * INNER;
      const z = coastZ(x) + WATERLINE_D;
      pts.push(x, 0, z - 2.2, x, 0, z + 0.4);
      if (i < n) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  const foamMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), []);
  const foamRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (foamRef.current) foamRef.current.position.z = Math.sin(t * 0.8) * 0.9;
    foamMat.opacity = 0.45 + Math.sin(t * 0.8 + 1) * 0.15;
  });
  const seaDepth = 3000;
  const north = COASTAL_ROAD_Z - 28; // well inside the land: the terrain is above sea level there
  return (
    <group>
      <mesh position={[0, SEA_LEVEL, north - seaDepth / 2]} rotation={[-Math.PI / 2, 0, 0]} material={mat} renderOrder={1}>
        <planeGeometry args={[OUTER, seaDepth]} />
      </mesh>
      <mesh ref={foamRef} geometry={foam} material={foamMat} position={[0, SEA_LEVEL + 0.04, 0]} renderOrder={2} />
    </group>
  );
}

function Lake() {
  return (
    <mesh position={[LAKE.x, -0.2, LAKE.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <circleGeometry args={[LAKE.r + 1, 48]} />
      <meshStandardMaterial color="#2a86c2" roughness={0.1} metalness={0.2} transparent opacity={0.8} depthWrite={false} />
    </mesh>
  );
}

/** Wild trees over the whole landscape (two instanced meshes: crowns and trunks). */
function Woods() {
  const crowns = useRef<THREE.InstancedMesh>(null);
  const trunks = useRef<THREE.InstancedMesh>(null);
  const trees = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; k: number; pine: boolean }[] = [];
    let seed = 12345;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const half = INNER / 2 - 20;
    for (let x = -half; x < half; x += 8)
      for (let z = -half; z < half; z += 8) {
        const px = x + (rnd() - 0.5) * 7;
        const pz = z + (rnd() - 0.5) * 7;
        if (rnd() > treeDensity(px, pz)) continue;
        const y = heightAt(px, pz);
        if (y > 70) continue;
        out.push({ x: px, y, z: pz, s: 0.8 + rnd() * 0.7, k: rnd(), pine: rnd() < 0.55 || y > 25 });
      }
    return out;
  }, []);
  const geos = useMemo(() => {
    const crown = new THREE.ConeGeometry(2.6, 7, 7).translate(0, 6.5, 0);
    const trunk = new THREE.CylinderGeometry(0.35, 0.45, 3.2, 5).translate(0, 1.6, 0);
    return { crown, trunk };
  }, []);
  useEffect(() => {
    const c = crowns.current;
    const t = trunks.current;
    if (!c || !t) return;
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    trees.forEach((tr, i) => {
      o.position.set(tr.x, tr.y - 0.2, tr.z);
      o.rotation.set(0, tr.k * 6, 0);
      o.scale.set(tr.pine ? tr.s * 0.8 : tr.s * 1.25, tr.pine ? tr.s * 1.2 : tr.s * 0.8, tr.pine ? tr.s * 0.8 : tr.s * 1.25);
      o.updateMatrix();
      c.setMatrixAt(i, o.matrix);
      t.setMatrixAt(i, o.matrix);
      col.setHSL(tr.pine ? 0.37 + tr.k * 0.04 : 0.22 + tr.k * 0.08, 0.5 + tr.k * 0.15, tr.pine ? 0.11 + tr.k * 0.05 : 0.17 + tr.k * 0.07);
      c.setColorAt(i, col);
    });
    c.instanceMatrix.needsUpdate = true;
    t.instanceMatrix.needsUpdate = true;
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
  }, [trees]);
  return (
    <group>
      <instancedMesh ref={crowns} args={[geos.crown, undefined, trees.length]} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[geos.trunk, undefined, trees.length]} castShadow>
        <meshStandardMaterial color="#6b4423" roughness={1} />
      </instancedMesh>
    </group>
  );
}
