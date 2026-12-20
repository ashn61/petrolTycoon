// Moving parts of the scene: vehicles, floating money texts, day/night, weather, camera.

import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, MapControls } from '@react-three/drei';
import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { VehicleVisual, preloadVehicleModels } from './KenneyVehicles';
import { mats } from './materials';
import type { Vehicle, World } from '../game/world/world';
import { regionOf } from '../game/config/regions';
import { districtOfSlot } from '../game/world/turkey';
import { MAP_MAX_X, MAP_MAX_Z, MAP_MIN_X, MAP_MIN_Z } from '../game/world/geo';

const focusOf = (regionId: string) => {
  const r = regionOf(regionId);
  return new THREE.Vector3(r.originX + 8, 0, r.originZ + 6);
};
import { engine } from '../game/engine';
import { useGame } from '../game/store';
import { minuteOfDay } from '../game/derived';
import type { MapControls as MapControlsImpl } from 'three-stdlib';

// ---------------------------------------------------------------- vehicles
const VehicleView = memo(function VehicleView({ v }: { v: Vehicle }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    g.position.set(v.x, 0, v.z);
    g.rotation.y = v.heading;
  });
  return (
    <group ref={ref} position={[v.x, 0, v.z]} rotation={[0, v.heading, 0]}>
      <VehicleVisual kind={v.kind} variant={v.variant} color={v.color} />
    </group>
  );
});

preloadVehicleModels();

export function StationVehicles({ world }: { world: World }) {
  useSyncExternalStore(world.subscribe, world.getVersion);
  return (
    <group>
      {world.vehicles.map((v) => (
        <VehicleView key={v.id} v={v} />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- floating texts
export function StationTexts({ world }: { world: World }) {
  const [, force] = useState(0);
  const lastLen = useRef('');
  const refs = useRef(new Map<number, HTMLDivElement>());
  useFrame(() => {
    const key = world.texts.map((t) => t.id).join(',');
    if (key !== lastLen.current) {
      lastLen.current = key;
      force((n) => n + 1);
    }
    for (const t of world.texts) {
      const el = refs.current.get(t.id);
      if (!el) continue;
      const age = (world.clock - t.born) / 3;
      el.style.opacity = String(Math.max(0, 1 - age * age));
      el.style.transform = `translate(-50%, ${-age * 40}px)`;
    }
  });
  return (
    <group>
      {world.texts.map((t) => (
        <Html key={t.id} position={[t.x, 4, t.z]} zIndexRange={[10, 0]} pointerEvents="none">
          <div
            ref={(el) => {
              if (el) refs.current.set(t.id, el);
              else refs.current.delete(t.id);
            }}
            className="whitespace-nowrap rounded-full bg-slate-900/80 px-2 py-0.5 text-xs font-bold shadow"
            style={{ color: t.color }}
          >
            {t.text}
          </div>
        </Html>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- day / night
const SKY_DAY = new THREE.Color('#9fcbea');
const SKY_DUSK = new THREE.Color('#f2a66b');
const SKY_NIGHT = new THREE.Color('#0b1226');
const SKY_RAIN = new THREE.Color('#7b8794');

export function DayNight() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const { scene } = useThree();
  const weather = useGame((s) => s.game.weather);
  const bg = useMemo(() => new THREE.Color(), []);
  const target = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    scene.fog = new THREE.Fog('#9fcbea', 400, 1100);
    scene.background = bg;
    if (sun.current) {
      scene.add(target);
      sun.current.target = target;
    }
    return () => {
      scene.remove(target);
    };
  }, [scene, bg, target]);

  const { controls, camera } = useThree();
  useFrame(() => {
    // keep the shadow frustum centred on what the camera is looking at
    const ct = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    if (ct) target.position.set(Math.round(ct.x / 10) * 10, 0, Math.round(ct.z / 10) * 10);
    const t = minuteOfDay(engine.preciseTime()) / 60; // hours
    // sun elevation: sunrise 6, noon 13, sunset 20
    const dayPhase = (t - 6) / 14; // 0..1 during day
    const elev = Math.sin(Math.PI * Math.min(Math.max(dayPhase, 0), 1));
    const daylight = Math.max(0, Math.min(1, (elev + 0.05) * 2.2));
    const overcast = weather === 'yagmurlu' ? 0.45 : weather === 'bulutlu' ? 0.75 : weather === 'sisli' ? 0.6 : 1;
    const az = Math.PI * dayPhase;
    if (sun.current) {
      sun.current.position.set(target.position.x + Math.cos(az) * 90, 25 + elev * 90, target.position.z - 40 + Math.sin(az) * 20);
      sun.current.intensity = daylight * 2.6 * overcast;
      sun.current.color.setHSL(0.1, 0.6, 0.6 + elev * 0.35);
    }
    if (hemi.current) hemi.current.intensity = 0.25 + daylight * 0.9 * (0.6 + overcast * 0.4);
    // sky
    const dusk = Math.max(0, 1 - Math.abs(elev - 0.12) * 6) * (dayPhase > -0.1 && dayPhase < 1.1 ? 1 : 0);
    bg.copy(SKY_NIGHT).lerp(SKY_DAY, daylight);
    if (dusk > 0) bg.lerp(SKY_DUSK, dusk * 0.6);
    if (overcast < 1) bg.lerp(SKY_RAIN, (1 - overcast) * 0.8 * daylight);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(bg);
      // fog starts beyond what the camera is looking at, so zooming out never washes the scene out;
      // it only hides the far horizon / map edge
      const d = ct ? camera.position.distanceTo(ct) : 100;
      fog.near = d + (weather === 'sisli' ? 30 : weather === 'yagmurlu' ? 140 : 320);
      fog.far = d + (weather === 'sisli' ? 380 : weather === 'yagmurlu' ? 650 : 1000);
    }
    // artificial lights
    const night = 1 - daylight;
    const m = mats();
    m.lampLight.emissiveIntensity = 0.2 + night * 3;
    m.canopyLight.emissiveIntensity = 0.3 + night * 3;
    m.headlight.emissiveIntensity = 0.6 + night * 2.5;
    m.shopGlass.emissiveIntensity = 0.25 + night * 1.2;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={['#dbeafe', '#3f4a2a', 0.9]} />
      <directionalLight
        ref={sun}
        castShadow
        intensity={2.4}
        position={[60, 90, -20]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-near={1}
        shadow-camera-far={320}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
    </>
  );
}

// ---------------------------------------------------------------- weather (rain)
const RAIN_COUNT = 2500;
export function Rain() {
  const weather = useGame((s) => s.game.weather);
  const ref = useRef<THREE.LineSegments>(null);
  const { camera } = useThree();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const x = (Math.random() - 0.5) * 200;
      const y = Math.random() * 60;
      const z = (Math.random() - 0.5) * 200;
      pos.set([x, y, z, x + 0.1, y - 1.2, z + 0.05], i * 6);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    if (!ref.current || weather !== 'yagmurlu') return;
    const speed = useGame.getState().company.speed || 0.3;
    const arr = geo.attributes.position.array as Float32Array;
    const fall = dt * 45 * Math.min(2, Math.max(0.6, speed / 2));
    for (let i = 0; i < arr.length; i += 6) {
      arr[i + 1] -= fall;
      arr[i + 4] -= fall;
      if (arr[i + 4] < 0) {
        arr[i + 1] += 60;
        arr[i + 4] += 60;
      }
    }
    geo.attributes.position.needsUpdate = true;
    ref.current.position.set(Math.round(camera.position.x * 0.3), 0, Math.round(camera.position.z * 0.3) - 20);
  });
  if (weather !== 'yagmurlu') return null;
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#cbd5e1" transparent opacity={0.45} />
    </lineSegments>
  );
}

// ---------------------------------------------------------------- camera controls (mouse/touch + keyboard)
export function CameraRig() {
  const controls = useRef<MapControlsImpl>(null);
  const keys = useRef(new Set<string>());
  const { camera, size } = useThree();
  // initial target only: passing a fresh array each render would snap the camera back
  const [initialTarget] = useState(() => focusOf(useGame.getState().game.regionId).toArray());

  // portrait screens: wider field of view and a more top-down, farther camera so the
  // whole station fits the narrow width
  const portrait = size.width / size.height < 0.85;
  useEffect(() => {
    const c = controls.current;
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = portrait ? 52 : 38;
    cam.updateProjectionMatrix();
    const target = c ? c.target.clone() : focusOf(useGame.getState().game.regionId);
    const off = portrait ? new THREE.Vector3(26, 82, 74) : new THREE.Vector3(40, 52, 72);
    cam.position.copy(target).add(off);
    c?.update();
  }, [portrait, camera]);

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __cam: unknown }).__cam = { camera, controls };
  }, [camera]);

  // fly to the active station when asked (station switch / purchase / new game)
  const focusTick = useGame((st) => st.ui.focusTick);
  const fly = useRef<{ from: THREE.Vector3; to: THREE.Vector3; t: number } | null>(null);
  const lastDistrict = useRef(districtOfSlot(useGame.getState().game.regionId));
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const g = useGame.getState().game;
    const to = focusOf(g.regionId);
    const district = districtOfSlot(g.regionId);
    if (district !== lastDistrict.current) {
      // another district: a different world, jump there instead of flying over it
      lastDistrict.current = district;
      const off = camera.position.clone().sub(c.target);
      c.target.copy(to);
      camera.position.copy(to).add(off);
      c.update();
      fly.current = null;
      return;
    }
    fly.current = { from: c.target.clone(), to, t: 0 };
  }, [focusTick, camera]);
  useFrame((_, dt) => {
    const f = fly.current;
    const c = controls.current;
    if (!f || !c) return;
    f.t = Math.min(1, f.t + dt * 0.9);
    const e = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
    const next = f.from.clone().lerp(f.to, e);
    camera.position.add(next.clone().sub(c.target));
    c.target.copy(next);
    c.update();
    if (f.t >= 1) fly.current = null;
  });

  // phones: while a bottom sheet covers the lower ~60% of the screen, shift the rendered
  // view so the station stays visible in the free area above it
  const sheetOpen = useGame((st) => st.ui.panel !== null);
  const narrow = size.width < 640;
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (narrow && sheetOpen) cam.setViewOffset(size.width, size.height, 0, size.height * 0.27, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, [narrow, sheetOpen, size.width, size.height, camera]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      keys.current.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const move = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const k = keys.current;
    if (!k.size) return;
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();
    move.set(0, 0, 0);
    const dist = camera.position.distanceTo(c.target);
    const sp = dist * 0.9 * dt;
    if (k.has('w') || k.has('arrowup')) move.addScaledVector(fwd, sp);
    if (k.has('s') || k.has('arrowdown')) move.addScaledVector(fwd, -sp);
    if (k.has('d') || k.has('arrowright')) move.addScaledVector(right, sp);
    if (k.has('a') || k.has('arrowleft')) move.addScaledVector(right, -sp);
    if (move.lengthSq() > 0) {
      c.target.add(move);
      camera.position.add(move);
    }
    // rotate around target
    const rot = (k.has('q') ? 1 : 0) - (k.has('e') ? 1 : 0);
    if (rot) {
      const off = camera.position.clone().sub(c.target);
      off.applyAxisAngle(camera.up, rot * dt * 1.2);
      camera.position.copy(c.target).add(off);
    }
    // zoom
    const zoom = (k.has('+') || k.has('=') || k.has('z') ? -1 : 0) + (k.has('-') || k.has('x') ? 1 : 0);
    if (zoom) {
      const off = camera.position.clone().sub(c.target);
      const len = THREE.MathUtils.clamp(off.length() * (1 + zoom * dt * 1.2), 20, 260);
      off.setLength(len);
      camera.position.copy(c.target).add(off);
    }
    // keep target within the map
    c.target.x = THREE.MathUtils.clamp(c.target.x, MAP_MIN_X, MAP_MAX_X);
    c.target.z = THREE.MathUtils.clamp(c.target.z, MAP_MIN_Z, MAP_MAX_Z);
    c.update();
  });

  return (
    <MapControls
      ref={controls}
      makeDefault
      target={initialTarget}
      enableDamping
      dampingFactor={0.12}
      minDistance={20}
      maxDistance={420}
      maxPolarAngle={Math.PI * 0.42}
      minPolarAngle={Math.PI * 0.12}
      screenSpacePanning={false}
      zoomToCursor
      touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }}
    />
  );
}
