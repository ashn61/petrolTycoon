// Repaints the dominant colour of a Kenney model (they all share a colour-atlas texture)
// so one model can appear in many colours. Results are cached per model + colour.

import * as THREE from 'three';

type RGB = [number, number, number];
interface BodyInfo {
  /** the dominant body colour on the shared colour atlas */
  body: RGB;
  image: CanvasImageSource & { width: number; height: number };
  source: THREE.Texture;
}
const bodyInfo = new Map<string, BodyInfo | null>();
const paintCache = new Map<string, Map<THREE.Material, THREE.Material>>();

function imageData(img: CanvasImageSource & { width: number; height: number }) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  return { c, g, data: g.getImageData(0, 0, c.width, c.height) };
}

const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const dist2 = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/**
 * Finds the body colour of a model: the atlas colour covering the largest surface
 * area (ignoring near-black tyres/trim and glass-like dark tones).
 */
function analyse(name: string, scene: THREE.Object3D): BodyInfo | null {
  if (bodyInfo.has(name)) return bodyInfo.get(name)!;
  let result: BodyInfo | null = null;
  try {
    let tex: THREE.Texture | null = null;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      const mat = m.isMesh ? (m.material as THREE.MeshStandardMaterial) : null;
      if (!tex && mat?.map?.image) tex = mat.map;
    });
    const source = tex as THREE.Texture | null;
    const img = source?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (source && img?.width) {
      const { data } = imageData(img);
      const W = img.width;
      const H = img.height;
      const area = new Map<number, number>();
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      const c = new THREE.Vector3();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const geo = m.geometry;
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        if (!pos || !uv) return;
        const idx = geo.index;
        const n = idx ? idx.count : pos.count;
        for (let i = 0; i < n; i += 3) {
          const i0 = idx ? idx.getX(i) : i;
          const i1 = idx ? idx.getX(i + 1) : i + 1;
          const i2 = idx ? idx.getX(i + 2) : i + 2;
          a.fromBufferAttribute(pos, i0);
          b.fromBufferAttribute(pos, i1);
          c.fromBufferAttribute(pos, i2);
          const ar = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
          const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3;
          const v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
          const x = Math.min(W - 1, Math.max(0, Math.floor((u - Math.floor(u)) * W)));
          const y = Math.min(H - 1, Math.max(0, Math.floor((v - Math.floor(v)) * H))); // glTF: flipY = false
          const k = (y * W + x) * 4;
          const r = data.data[k];
          const g = data.data[k + 1];
          const bl = data.data[k + 2];
          if (lum(r, g, bl) < 70) continue; // tyres, trim, dark glass
          const key = (r << 16) | (g << 8) | bl;
          area.set(key, (area.get(key) ?? 0) + ar);
        }
      });
      let best = -1;
      let bestArea = 0;
      for (const [k, v] of area) if (v > bestArea) [best, bestArea] = [k, v];
      if (best >= 0) result = { body: [(best >> 16) & 255, (best >> 8) & 255, best & 255], image: img, source };
    }
  } catch (err) {
    console.warn('[models] Gövde rengi çözümlenemedi:', name, err);
  }
  bodyInfo.set(name, result);
  return result;
}

/** Material replacements that repaint the body colour of `name` with `paint`. */
function paintedMaterials(name: string, info: BodyInfo, scene: THREE.Object3D, paint: string, clearcoat: boolean) {
  const key = `${name}|${paint}|${clearcoat}`;
  let map = paintCache.get(key);
  if (map) return map;
  const { c, g, data } = imageData(info.image);
  const d = data.data;
  const target = new THREE.Color(paint);
  const tr = target.r * 255;
  const tg = target.g * 255;
  const tb = target.b * 255;
  const bodyLum = Math.max(1, lum(...info.body));
  const tLum = lum(tr, tg, tb);
  for (let k = 0; k < d.length; k += 4) {
    const px: RGB = [d[k], d[k + 1], d[k + 2]];
    // exact body tone plus its shaded/highlight siblings of the same hue
    if (dist2(px, info.body) > 900) continue;
    let f = lum(...px) / bodyLum;
    // very dark paints keep a visible sheen, very light ones do not blow out
    if (tLum < 40) f = 0.6 + f * 0.4;
    d[k] = Math.min(255, tr * f);
    d[k + 1] = Math.min(255, tg * f);
    d[k + 2] = Math.min(255, tb * f);
  }
  g.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = info.source.flipY;
  tex.colorSpace = info.source.colorSpace;
  tex.magFilter = info.source.magFilter;
  tex.minFilter = info.source.minFilter;
  tex.generateMipmaps = info.source.generateMipmaps;
  tex.wrapS = info.source.wrapS;
  tex.wrapT = info.source.wrapT;
  map = new Map();
  const m2 = map;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (m2.has(mat) || !std.map) continue;
      const copy = std.clone();
      copy.map = tex;
      if (clearcoat) {
        // a touch of car-paint shine
        copy.roughness = Math.min(copy.roughness, 0.45);
        copy.metalness = Math.max(copy.metalness, 0.15);
      }
      m2.set(mat, copy);
    }
  });
  paintCache.set(key, map);
  return map;
}

/** Swap the materials of `clone` (a clone of `source`) for repainted copies. */
export function repaint(clone: THREE.Object3D, name: string, source: THREE.Object3D, paint: string, opts: { clearcoat?: boolean } = {}) {
  const info = analyse(name, source);
  if (!info) return;
  const mats = paintedMaterials(name, info, source, paint, !!opts.clearcoat);
  clone.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.material = Array.isArray(m.material) ? m.material.map((x) => mats.get(x) ?? x) : (mats.get(m.material) ?? m.material);
  });
}
