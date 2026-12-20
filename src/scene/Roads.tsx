// Road network rendered as terrain-following ribbons (main roads with markings, narrow country lanes).

import * as THREE from 'three';
import { memo, useMemo } from 'react';
import { MAP_MAX_X, roads, type RoadPoint } from '../game/world/geo';
import { mats, roadTexture } from './materials';

/** A strip along a polyline: `off` shifts it sideways, `w` is its width, u runs along the length in `uScale` m. */
function ribbon(pts: RoadPoint[], w: number, lift: number, off = 0, uScale = 12) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x;
    let dz = b.z - a.z;
    const L = Math.hypot(dx, dz) || 1;
    dx /= L;
    dz /= L;
    const nx = -dz;
    const nz = dx;
    const p = pts[i];
    if (i > 0) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const y = p.h + lift;
    const c = off;
    pos.push(p.x + nx * (c - w / 2), y, p.z + nz * (c - w / 2), p.x + nx * (c + w / 2), y, p.z + nz * (c + w / 2));
    uv.push(s / uScale, 0, s / uScale, 1);
    if (i < pts.length - 1) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export const Roads = memo(function Roads() {
  const data = useMemo(() => {
    const list = roads();
    const asphalt = new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -2 });
    const lane = new THREE.MeshStandardMaterial({ color: '#4a4c50', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 });
    const verge = new THREE.MeshStandardMaterial({ color: '#b9a98a', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
    const meshes: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    for (const r of list) {
      if (r.kind === 'main') {
        meshes.push({ geo: ribbon(r.pts, r.width, r.id.startsWith('ave') ? 0.1 : 0.08), mat: asphalt });
        if (r.sidewalk) {
          // sidewalk through the towns only
          const town = r.pts.filter((p) => Math.abs(p.x) < MAP_MAX_X + 5);
          meshes.push({ geo: ribbon(town, 3, 0.06, 6.5), mat: mats().concrete });
        }
      } else {
        meshes.push({ geo: ribbon(r.pts, r.width + 2.4, 0.05), mat: verge });
        meshes.push({ geo: ribbon(r.pts, r.width, 0.09), mat: lane });
      }
    }
    return meshes;
  }, []);
  return (
    <group>
      {data.map((m, i) => (
        <mesh key={i} geometry={m.geo} material={m.mat} receiveShadow />
      ))}
    </group>
  );
});
