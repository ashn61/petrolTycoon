// Shared materials, geometries and procedural textures (created once, reused everywhere).

import * as THREE from 'three';

function noiseCanvas(size: number, base: string, spread: number, specks = 0.0) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * spread;
    const s = Math.random() < specks ? 40 : 0;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n + s));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n + s));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n + s));
  }
  g.putImageData(img, 0, 0);
  return c;
}

function tex(canvas: HTMLCanvasElement, repeat: number) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function tilesCanvas() {
  const c = noiseCanvas(256, '#c9c5bc', 14);
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(80,75,70,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  return c;
}

function grassCanvas() {
  const c = noiseCanvas(256, '#5b8a3c', 30);
  const g = c.getContext('2d')!;
  for (let i = 0; i < 900; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(40,80,25,0.35)' : 'rgba(130,170,80,0.25)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
  }
  return c;
}

let cache: ReturnType<typeof build> | null = null;
function build() {
  const asphalt = tex(noiseCanvas(256, '#3b3f45', 22, 0.01), 18);
  const road = tex(noiseCanvas(256, '#2c2f34', 18, 0.01), 24);
  const concrete = tex(tilesCanvas(), 30);
  const grass = tex(grassCanvas(), 40);
  return {
    asphalt: new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92, metalness: 0 }),
    road: new THREE.MeshStandardMaterial({ map: road, roughness: 0.95 }),
    concrete: new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.85 }),
    grass: new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }),
    lotGrass: new THREE.MeshStandardMaterial({ color: '#6d8f4a', roughness: 1 }),
    curb: new THREE.MeshStandardMaterial({ color: '#d4d4d4', roughness: 0.8 }),
    white: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }),
    paint: new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.7 }),
    yellowPaint: new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.7 }),
    brand: new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.35, metalness: 0.3 }),
    brandAccent: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4, metalness: 0.2 }),
    steel: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.8 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.55 }),
    shopGlass: new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.05, metalness: 0.4, emissive: '#fde68a', emissiveIntensity: 0.25 }),
    wall: new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.75 }),
    wallOld: new THREE.MeshStandardMaterial({ color: '#d6cfc2', roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6, metalness: 0.3 }),
    brick: new THREE.MeshStandardMaterial({ color: '#9a5b3f', roughness: 0.9 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5b3a24', roughness: 1 }),
    leaves: new THREE.MeshStandardMaterial({ color: '#2f6b2f', roughness: 0.9 }),
    leaves2: new THREE.MeshStandardMaterial({ color: '#3f7f34', roughness: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.9 }),
    rim: new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.3, metalness: 0.9 }),
    carGlass: new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.1, metalness: 0.9 }),
    headlight: new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#fff7cc', emissiveIntensity: 0.6 }),
    taillight: new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.6 }),
    lampLight: new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.2 }),
    canopyLight: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.3 }),
    flower: new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.8 }),
    soil: new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 1 }),
    fence: new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.6, metalness: 0.4 }),
    water: new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.5, roughness: 0.1 }),
    solar: new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.15, metalness: 0.7 }),
  };
}

export function mats() {
  if (!cache) cache = build();
  return cache;
}

/** Canvas texture with centered text (signs). */
export function signTexture(lines: { text: string; color?: string; size?: number; weight?: string }[], bg: string, w = 512, h = 128) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const total = lines.reduce((a, l) => a + (l.size ?? 64) * 1.15, 0);
  let y = (h - total) / 2;
  for (const l of lines) {
    const size = l.size ?? 64;
    g.font = `${l.weight ?? '800'} ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    g.fillStyle = l.color ?? '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(l.text, w / 2, y + size * 0.05);
    y += size * 1.15;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Highway texture tile (12 m long, 10 m wide): asphalt, edge lines, dashed centre line. */
export function roadTexture() {
  const c = noiseCanvas(256, '#2c2f34', 18, 0.01);
  const g = c.getContext('2d')!;
  g.fillStyle = '#f5f5f4';
  g.fillRect(0, 256 * 0.04, 256, 5); // edge lines
  g.fillRect(0, 256 * 0.94, 256, 5);
  g.fillRect(0, 126, 128, 5); // dash (6 m of 12 m)
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
