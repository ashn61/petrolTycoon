// Sea and lake craft: sailboats, speedboats, jet skis, a yacht and a ferry cruising on loops,
// plus a wooden pier with moored fishing boats. Purely decorative, procedural models.

import * as THREE from 'three';
import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { engine } from '../game/engine';
import { regionOf } from '../game/config/regions';
import { SEA_LEVEL, localCoast } from '../game/world/geo';

type V3 = [number, number, number];
const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const buoyGeo = new THREE.SphereGeometry(0.35, 8, 6);

const matCache = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string, rough = 0.5, metal = 0, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  const k = `${c}|${rough}|${metal}|${JSON.stringify(opts)}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...opts });
    matCache.set(k, m);
  }
  return m;
};

/** Pointed boat hull: a box with a tapered bow (custom geometry, length along +z). */
const hullCache = new Map<string, THREE.BufferGeometry>();
function hullGeo(w: number, h: number, l: number) {
  const key = `${w}|${h}|${l}`;
  let g = hullCache.get(key);
  if (g) return g;
  const shape = new THREE.Shape();
  const hw = w / 2;
  shape.moveTo(-hw, -l / 2);
  shape.lineTo(hw, -l / 2);
  shape.lineTo(hw, l * 0.18);
  shape.quadraticCurveTo(hw * 0.9, l * 0.42, 0, l / 2);
  shape.quadraticCurveTo(-hw * 0.9, l * 0.42, -hw, l * 0.18);
  shape.closePath();
  g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  // outline lies in XY (bow at +y), extruded along +z: rotate so bow -> +z and the extrusion
  // (height) points down, then lift so ~35% of the hull sits below the waterline
  g.rotateX(Math.PI / 2);
  g.translate(0, h * 0.65, 0);
  g.computeVertexNormals();
  hullCache.set(key, g);
  return g;
}

function B({ p, s, c, r }: { p: V3; s: V3; c: THREE.Material; r?: V3 }) {
  return <mesh geometry={box} material={c} position={p} scale={s} rotation={r} castShadow />;
}

// ---------------------------------------------------------------- models (bow points to +z)
function Sailboat({ hull, sail }: { hull: string; sail: string }) {
  const sailGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.2, 0.4, 0, 9, 0.4, 0, 1.2, -3.2], 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const jibGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.2, 0.6, 0, 8, 0.5, 0, 1.2, 3.6], 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const sm = mat(sail, 0.8, 0, { side: THREE.DoubleSide });
  return (
    <group>
      <mesh geometry={hullGeo(2.4, 1.1, 8)} material={mat(hull, 0.35)} castShadow />
      <B p={[0, 0.85, -1]} s={[1.5, 0.5, 2.4]} c={mat('#f8fafc', 0.4)} />
      <mesh geometry={cyl} material={mat('#e5e7eb', 0.3, 0.6)} position={[0, 5, 0.4]} scale={[0.08, 9, 0.08]} castShadow />
      <mesh geometry={sailGeo} material={sm} castShadow />
      <mesh geometry={jibGeo} material={mat('#f8fafc', 0.8, 0, { side: THREE.DoubleSide })} castShadow />
    </group>
  );
}
function Speedboat({ hull }: { hull: string }) {
  return (
    <group>
      <mesh geometry={hullGeo(2.3, 0.9, 6.5)} material={mat(hull, 0.3)} castShadow />
      <B p={[0, 0.75, -1.2]} s={[1.9, 0.35, 2.8]} c={mat('#f1f5f9', 0.5)} />
      <B p={[0, 1.15, 0.4]} s={[1.9, 0.6, 0.08]} c={mat('#7dd3fc', 0.05, 0.2, { transparent: true, opacity: 0.6 })} r={[-0.5, 0, 0]} />
      <B p={[0, 0.6, -3.3]} s={[0.5, 0.8, 0.5]} c={mat('#111827', 0.4)} />
    </group>
  );
}
function JetSki({ color }: { color: string }) {
  return (
    <group>
      <mesh geometry={hullGeo(1.1, 0.6, 3)} material={mat(color, 0.3)} castShadow />
      <B p={[0, 0.6, -0.3]} s={[0.5, 0.3, 1.2]} c={mat('#111827', 0.6)} />
      {/* rider */}
      <B p={[0, 1.15, -0.2]} s={[0.45, 0.8, 0.35]} c={mat('#f97316', 0.6)} />
      <B p={[0, 1.7, -0.15]} s={[0.3, 0.3, 0.3]} c={mat('#fde68a', 0.6)} />
    </group>
  );
}
function Yacht() {
  return (
    <group>
      <mesh geometry={hullGeo(5, 1.8, 18)} material={mat('#f8fafc', 0.3)} castShadow />
      <B p={[0, 1.2, 0.3]} s={[5.02, 0.25, 15]} c={mat('#1e3a8a', 0.4)} />
      <B p={[0, 2.1, -1.5]} s={[4, 1.6, 9]} c={mat('#f8fafc', 0.3)} />
      <B p={[0, 2.2, -1.5]} s={[4.05, 0.6, 8.6]} c={mat('#0f172a', 0.1, 0.3)} />
      <B p={[0, 3.4, -2.5]} s={[3.2, 1.1, 5.5]} c={mat('#f8fafc', 0.3)} />
      <B p={[0, 3.5, -2.5]} s={[3.25, 0.45, 5.2]} c={mat('#0f172a', 0.1, 0.3)} />
      <mesh geometry={cyl} material={mat('#e5e7eb', 0.3, 0.6)} position={[0, 4.8, -3]} scale={[0.07, 2, 0.07]} />
    </group>
  );
}
function Ferry() {
  return (
    <group>
      <mesh geometry={hullGeo(8, 2.2, 30)} material={mat('#1f2937', 0.5)} castShadow />
      <B p={[0, 1.5, -1]} s={[8.05, 0.4, 25]} c={mat('#dc2626', 0.5)} />
      <B p={[0, 3.2, -2]} s={[7, 3, 18]} c={mat('#f8fafc', 0.4)} />
      <B p={[0, 3.4, -2]} s={[7.05, 0.9, 17.6]} c={mat('#334155', 0.1, 0.3)} />
      <B p={[0, 5.5, 2]} s={[5, 1.6, 5]} c={mat('#f8fafc', 0.4)} />
      <mesh geometry={cyl} material={mat('#facc15', 0.5)} position={[0, 7, -6]} scale={[0.9, 2.6, 0.9]} castShadow />
    </group>
  );
}
function FishingBoat({ color }: { color: string }) {
  return (
    <group>
      <mesh geometry={hullGeo(2.6, 1.2, 7)} material={mat(color, 0.6)} castShadow />
      <B p={[0, 1.4, -1.6]} s={[1.6, 1.4, 1.8]} c={mat('#f8fafc', 0.6)} />
      <B p={[0, 2.2, -1.6]} s={[1.8, 0.15, 2]} c={mat('#0f766e', 0.6)} />
      <mesh geometry={cyl} material={mat('#78350f', 0.8)} position={[0, 3, 1.5]} scale={[0.07, 4, 0.07]} />
    </group>
  );
}
function PedalBoat({ color }: { color: string }) {
  return (
    <group>
      <B p={[-0.6, 0.25, 0]} s={[0.6, 0.5, 2.6]} c={mat('#f8fafc', 0.4)} />
      <B p={[0.6, 0.25, 0]} s={[0.6, 0.5, 2.6]} c={mat('#f8fafc', 0.4)} />
      <B p={[0, 0.65, 0]} s={[1.8, 0.3, 2]} c={mat(color, 0.4)} />
      <B p={[0, 1.1, -0.4]} s={[1.6, 0.6, 0.2]} c={mat(color, 0.4)} />
    </group>
  );
}
/** White foam trail behind moving boats. */
function Wake({ length, width }: { length: number; width: number }) {
  return (
    <mesh position={[0, 0.12, -length / 2 - 1]} rotation={[-Math.PI / 2, 0, 0]} material={mat('#ffffff', 1, 0, { transparent: true, opacity: 0.55 })}>
      <planeGeometry args={[width, length]} />
    </mesh>
  );
}

// ---------------------------------------------------------------- movement
interface Route {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  /** radians per game minute */
  speed: number;
  phase: number;
  bob: number;
}

/** Moves its children along an ellipse (driven by game time so it pauses with the game). */
function Cruise({ route, children, y = SEA_LEVEL + 0.05 }: { route: Route; children: React.ReactNode; y?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = engine.preciseTime();
    const a = route.phase + t * route.speed;
    const x = route.cx + Math.cos(a) * route.rx;
    const z = route.cz + Math.sin(a) * route.rz;
    // tangent direction of travel
    const dx = -Math.sin(a) * route.rx * Math.sign(route.speed);
    const dz = Math.cos(a) * route.rz * Math.sign(route.speed);
    g.position.set(x, y + Math.sin(t * 0.9 + route.phase * 3) * route.bob, z);
    g.rotation.y = Math.atan2(dx, dz);
    g.rotation.z = Math.sin(t * 0.7 + route.phase) * route.bob * 0.12;
  });
  return <group ref={ref}>{children}</group>;
}

/** Gently bobbing moored boat. */
function Moored({ p, r = 0, children }: { p: V3; r?: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = engine.preciseTime();
    g.position.y = p[1] + Math.sin(t * 0.8 + p[0]) * 0.08;
    g.rotation.z = Math.sin(t * 0.6 + p[2]) * 0.03;
  });
  return (
    <group ref={ref} position={p} rotation={[0, r, 0]}>
      {children}
    </group>
  );
}

// ---------------------------------------------------------------- piers
export function Pier({ x, z0, length, width = 3.2 }: { x: number; z0: number; length: number; width?: number }) {
  const wood = mat('#8b5a2b', 0.9);
  const posts: number[] = [];
  for (let d = 0; d <= length; d += 4) posts.push(d);
  return (
    <group position={[x, 0, z0]}>
      <B p={[0, 0.9, -length / 2]} s={[width, 0.25, length]} c={wood} />
      {posts.map((d) => (
        <group key={d}>
          <mesh geometry={cyl} material={mat('#5b3a1a', 0.9)} position={[width / 2, 0.4, -d]} scale={[0.18, 1.6, 0.18]} castShadow />
          <mesh geometry={cyl} material={mat('#5b3a1a', 0.9)} position={[-width / 2, 0.4, -d]} scale={[0.18, 1.6, 0.18]} castShadow />
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- scenes
const HULLS = ['#f8fafc', '#1e3a8a', '#b91c1c', '#0f766e', '#f8fafc', '#facc15'];
const SAILS = ['#f8fafc', '#f8fafc', '#fca5a5', '#93c5fd', '#fde68a'];
const WY = SEA_LEVEL + 0.05; // waterline for floating things

const route = (cx: number, cz: number, rx: number, rz: number, speed: number, phase: number, bob = 0.15): Route => ({ cx, cz, rx, rz, speed, phase, bob });

/** A pier from the beach out to sea; returns its parts and the z where the water begins. */
function BeachPier({ ox, oz, x, length, width }: { ox: number; oz: number; x: number; length: number; width?: number }) {
  const z0 = localCoast(ox, oz, x) + 8; // starts on the sand
  return <Pier x={x} z0={z0} length={length} width={width} />;
}

/** Boats on the sea off the Sahil region (local coords; the sea lies north, -z). */
export const SeaTraffic = memo(function SeaTraffic({ ox, oz }: { ox: number; oz: number }) {
  const c = (x: number) => localCoast(ox, oz, x); // local waterline z at x
  const base = Math.min(c(-150), c(0), c(150)) - 10;
  const routes = useMemo(
    () => ({
      sail: [route(-70, base - 50, 60, 25, 0.012, 0), route(60, base - 70, 70, 22, -0.01, 2), route(0, base - 95, 120, 12, 0.006, 4)],
      speed: [route(20, base - 40, 90, 20, 0.04, 1, 0.08), route(-40, base - 70, 70, 25, -0.05, 3, 0.08)],
      jet: [route(-100, base - 22, 25, 10, 0.11, 0, 0.05), route(110, base - 25, 22, 10, -0.12, 1.5, 0.05)],
      yacht: route(30, base - 120, 110, 8, 0.004, 5, 0.1),
      ferry: route(0, base - 160, 160, 6, -0.0035, 1, 0.06),
    }),
    [base],
  );
  const pierX = 95;
  const pz = c(pierX);
  return (
    <group>
      {routes.sail.map((ro, i) => (
        <Cruise key={`s${i}`} route={ro}>
          <Sailboat hull={HULLS[i % HULLS.length]} sail={SAILS[i % SAILS.length]} />
        </Cruise>
      ))}
      {routes.speed.map((ro, i) => (
        <Cruise key={`p${i}`} route={ro}>
          <Speedboat hull={['#dc2626', '#f8fafc'][i % 2]} />
          <Wake length={9} width={1.6} />
        </Cruise>
      ))}
      {routes.jet.map((ro, i) => (
        <Cruise key={`j${i}`} route={ro}>
          <JetSki color={['#facc15', '#22c55e'][i % 2]} />
          <Wake length={5} width={0.9} />
        </Cruise>
      ))}
      <Cruise route={routes.yacht}>
        <Yacht />
        <Wake length={14} width={3.5} />
      </Cruise>
      <Cruise route={routes.ferry} y={WY + 0.15}>
        <Ferry />
        <Wake length={20} width={6} />
      </Cruise>
      {/* public pier with moored boats */}
      <BeachPier ox={ox} oz={oz} x={pierX} length={40} />
      <Moored p={[pierX + 4.5, WY, pz - 14]} r={Math.PI}>
        <FishingBoat color="#0369a1" />
      </Moored>
      <Moored p={[pierX - 4.5, WY, pz - 20]} r={Math.PI}>
        <FishingBoat color="#b45309" />
      </Moored>
      <Moored p={[pierX + 4.5, WY, pz - 27]} r={Math.PI}>
        <Speedboat hull="#f8fafc" />
      </Moored>
      {/* swimmers' buoy line, following the shore */}
      {Array.from({ length: 16 }, (_, i) => {
        const x = -130 + i * 8;
        return <mesh key={i} geometry={buoyGeo} material={mat(i % 2 ? '#f97316' : '#f8fafc', 0.5)} position={[x, WY + 0.1, c(x) - 18]} />;
      })}
    </group>
  );
});

/** Fishing town harbour: breakwater with a lighthouse, piers, moored and working fishing boats. */
export const FishingHarbor = memo(function FishingHarbor({ ox, oz }: { ox: number; oz: number }) {
  const c = (x: number) => localCoast(ox, oz, x);
  const base = Math.min(c(-150), c(0), c(150));
  const piers = [-60, -20, 20];
  const colors = ['#0369a1', '#b45309', '#15803d', '#b91c1c', '#1e3a8a', '#f8fafc', '#0f766e'];
  const routes = useMemo(() => [route(0, base - 90, 130, 25, 0.008, 0, 0.12), route(-40, base - 130, 90, 18, -0.007, 2, 0.12), route(80, base - 70, 50, 20, 0.012, 4, 0.1)], [base]);
  const bwX = 90; // breakwater
  const bwZ = c(bwX);
  return (
    <group>
      {piers.map((x, i) => (
        <group key={x}>
          <BeachPier ox={ox} oz={oz} x={x} length={34} width={3} />
          {[0, 1, 2].map((k) => (
            <Moored key={k} p={[x + (k % 2 ? -4.4 : 4.4), WY, c(x) - 10 - k * 7.5]} r={Math.PI + (k % 2 ? 0.05 : -0.05)}>
              <FishingBoat color={colors[(i * 3 + k) % colors.length]} />
            </Moored>
          ))}
        </group>
      ))}
      {/* rubble breakwater curving out to sea, lighthouse at its tip */}
      {Array.from({ length: 14 }, (_, i) => {
        const t = i / 13;
        const x = bwX + Math.sin(t * 1.3) * 30;
        const z = bwZ + 6 - t * 60;
        return <mesh key={i} geometry={box} material={mat('#9ca3af', 1, 0, { flatShading: true })} position={[x, 0.2, z]} rotation={[0.1 * i, i, 0.2]} scale={[7, 2.6, 6]} castShadow receiveShadow />;
      })}
      <group position={[bwX + Math.sin(1.3) * 30, 1.2, bwZ - 54]}>
        <mesh geometry={cyl} material={mat('#f8fafc', 0.5)} position={[0, 5, 0]} scale={[1.6, 10, 1.6]} castShadow />
        {[2, 6].map((y) => (
          <mesh key={y} geometry={cyl} material={mat('#dc2626', 0.5)} position={[0, y, 0]} scale={[1.65, 1.6, 1.65]} />
        ))}
        <mesh geometry={cyl} material={mat('#fde68a', 0.3, 0, { emissive: '#fde047', emissiveIntensity: 0.9 })} position={[0, 10.8, 0]} scale={[1.1, 1.6, 1.1]} />
        <mesh geometry={cyl} material={mat('#1f2937', 0.5)} position={[0, 12, 0]} scale={[1.4, 0.6, 1.4]} />
      </group>
      {routes.map((ro, i) => (
        <Cruise key={i} route={ro}>
          <FishingBoat color={colors[(i + 4) % colors.length]} />
          <Wake length={8} width={1.8} />
        </Cruise>
      ))}
    </group>
  );
});

/** Container port in front of the industrial zone: quay, cranes, container stacks, a docked ship. */
export const Port = memo(function Port({ ox, oz }: { ox: number; oz: number }) {
  const c = (x: number) => localCoast(ox, oz, x);
  const edge = Math.min(c(-150), c(0), c(150)) - 24; // quay edge, out in deep enough water
  const quayN = -52;
  const stacks = useMemo(() => {
    const out: { p: V3; col: string }[] = [];
    const cols = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#ea580c', '#64748b'];
    let k = 7;
    for (let row = 0; row < 3; row++)
      for (let x = -125; x <= 125; x += 13.5) {
        if (Math.abs(x) < 8) continue;
        k = (k * 31 + 11) % 97;
        const n = 1 + (k % 4);
        for (let y = 0; y < n; y++) out.push({ p: [x, 1.3 + y * 2.6, edge + 30 + row * 3.2], col: cols[(k + y * 3) % cols.length] });
      }
    return out;
  }, [edge]);
  const shipStack = useMemo(() => {
    const out: { p: V3; col: string }[] = [];
    const cols = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#0891b2', '#64748b'];
    let k = 3;
    for (let x = -50; x <= 34; x += 6.4)
      for (let lane = -2; lane <= 2; lane++) {
        k = (k * 17 + 5) % 89;
        const n = 1 + (k % 3);
        for (let y = 0; y < n; y++) out.push({ p: [x, 5.2 + y * 2.6, lane * 2.6], col: cols[(k + y) % cols.length] });
      }
    return out;
  }, []);
  const tug = useMemo(() => route(-40, edge - 60, 70, 18, 0.02, 1, 0.1), [edge]);
  const quayD = quayN - edge;
  return (
    <group>
      {/* quay slab */}
      <B p={[0, -2, (quayN + edge) / 2]} s={[320, 4.06, quayD]} c={mat('#9ca3af', 0.95)} />
      <B p={[0, 0.06, edge + 1]} s={[320, 0.2, 2]} c={mat('#facc15', 0.6)} />
      {Array.from({ length: 16 }, (_, i) => (
        <mesh key={i} geometry={cyl} material={mat('#111827', 0.5)} position={[-150 + i * 20, 0.4, edge + 1.2]} scale={[0.35, 0.8, 0.35]} />
      ))}
      {stacks.map((s, i) => (
        <B key={i} p={s.p} s={[12, 2.5, 2.9]} c={mat(s.col, 0.6)} />
      ))}
      {/* ship-to-shore cranes */}
      {[-80, -20, 40].map((x, i) => (
        <group key={x} position={[x, 0, edge + 6]}>
          {[-5, 5].map((dx) =>
            [-4, 6].map((dz) => <B key={`${dx}${dz}`} p={[dx, 14, dz]} s={[1, 28, 1]} c={mat(i % 2 ? '#2563eb' : '#f97316', 0.5)} />),
          )}
          <B p={[0, 28, -12]} s={[2.2, 2, 46]} c={mat(i % 2 ? '#2563eb' : '#f97316', 0.5)} />
          <B p={[0, 30, 5]} s={[6, 3, 5]} c={mat('#e5e7eb', 0.5)} />
          <B p={[0, 22, -22 + i * 3]} s={[3, 0.6, 2.6]} c={mat('#111827', 0.6)} />
        </group>
      ))}
      {/* docked container ship */}
      <group position={[-10, WY, edge - 15]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={hullGeo(16, 6, 130)} material={mat('#1e293b', 0.6)} scale={[1, 1, 1]} castShadow />
        <B p={[0, 1.2, 0]} s={[16.1, 1.4, 112]} c={mat('#b91c1c', 0.6)} />
        <group rotation={[0, -Math.PI / 2, 0]}>
          {shipStack.map((s, i) => (
            <B key={i} p={s.p} s={[6, 2.5, 2.5]} c={mat(s.col, 0.6)} />
          ))}
        </group>
        <B p={[0, 9, -54]} s={[14, 12, 9]} c={mat('#f8fafc', 0.5)} />
        <B p={[0, 13, -50.8]} s={[14.1, 1.4, 2.6]} c={mat('#0f172a', 0.1, 0.3)} />
        <mesh geometry={cyl} material={mat('#111827', 0.6)} position={[0, 18, -57]} scale={[1.6, 6, 1.6]} />
      </group>
      <Cruise route={tug}>
        <FishingBoat color="#ea580c" />
        <Wake length={8} width={2} />
      </Cruise>
    </group>
  );
});

/** Pedal boats and a rowing boat on the lake (lake centred at local (0,140), radius 58, south of the road). */
export const LakeBoats = memo(function LakeBoats() {
  const routes = useMemo(() => [route(-10, 140, 26, 20, 0.02, 0, 0.06), route(12, 145, 20, 26, -0.025, 2, 0.06), route(0, 132, 34, 15, 0.012, 4, 0.05)], []);
  return (
    <group>
      <Cruise route={routes[0]} y={-0.15}>
        <PedalBoat color="#f472b6" />
      </Cruise>
      <Cruise route={routes[1]} y={-0.15}>
        <PedalBoat color="#38bdf8" />
      </Cruise>
      <Cruise route={routes[2]} y={-0.15}>
        <FishingBoat color="#65a30d" />
      </Cruise>
      {/* jetty from the north shore out into the lake */}
      <group position={[20, 0, 76]} rotation={[0, Math.PI, 0]}>
        <Pier x={0} z0={0} length={18} width={2.6} />
      </group>
    </group>
  );
});

/** Marine fuel dock (upgrade, seaside stations only): pier with a fuel pump and boats refuelling. */
export function MarineDock({ regionId }: { regionId: string }) {
  const { originX: ox, originZ: oz } = regionOf(regionId);
  const x = -60;
  const z = localCoast(ox, oz, x);
  return (
    <group>
      <BeachPier ox={ox} oz={oz} x={x} length={36} width={4} />
      <group position={[x, 1, z - 22]}>
        <B p={[0, 0.9, 0]} s={[1, 1.8, 0.8]} c={mat('#f59e0b', 0.4)} />
        <B p={[0, 1.3, 0.41]} s={[0.6, 0.5, 0.02]} c={mat('#0f172a', 0.2, 0, { emissive: '#22d3ee', emissiveIntensity: 0.6 })} />
        <B p={[0, 2.6, 0]} s={[2.4, 0.7, 0.15]} c={mat('#0f766e', 0.5)} />
      </group>
      <Moored p={[x + 5, WY, z - 18]} r={Math.PI}>
        <Speedboat hull="#1e3a8a" />
      </Moored>
      <Moored p={[x - 5.5, WY, z - 14]} r={Math.PI}>
        <Sailboat hull="#f8fafc" sail="#f8fafc" />
      </Moored>
    </group>
  );
}
