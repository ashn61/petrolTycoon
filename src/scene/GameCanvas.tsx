import { Canvas } from '@react-three/fiber';
import { AdaptiveDpr, Environment, Lightformer } from '@react-three/drei';
import { Suspense, useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import { Ground } from './Station';
import { Regions } from './Regions';
import { CameraRig, DayNight, Rain } from './Dynamic';
import { useGame } from '../game/store';
import { districtLayout, districtOfSlot } from '../game/world/turkey';
import { setWorldLayout } from '../game/world/geo';

/** The 3D world of one district; rebuilt from scratch when the active station is elsewhere. */
function DistrictWorld({ id, children }: { id: number; children: ReactNode }) {
  // switch the geography before any child builds terrain, roads or scenery
  useMemo(() => setWorldLayout(districtLayout(id)), [id]);
  return <group>{children}</group>;
}

function World() {
  const district = useGame((s) => districtOfSlot(s.game.regionId));
  return (
    <DistrictWorld key={district} id={district}>
      <Ground />
      <Regions district={district} />
    </DistrictWorld>
  );
}

const isMobile = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export default function GameCanvas() {
  return (
    <Canvas
      shadows={isMobile ? false : 'soft'}
      dpr={[1, isMobile ? 1.5 : 2]}
      camera={{ position: [48, 52, 78], fov: 38, near: 1, far: 4000 }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.05;
      }}
    >
      <Suspense fallback={null}>
        {/* local procedural environment map for reflections (no network fetch) */}
        <Environment resolution={64} frames={1}>
          <Lightformer intensity={2} position={[0, 10, 0]} scale={[30, 30, 1]} rotation-x={Math.PI / 2} />
          <Lightformer intensity={0.8} color="#bfdbfe" position={[-20, 5, -10]} scale={[20, 10, 1]} />
          <Lightformer intensity={0.6} color="#fde68a" position={[20, 5, 10]} scale={[20, 10, 1]} />
        </Environment>
      </Suspense>
      <DayNight />
      <World />
      <Rain />
      <CameraRig />
      <AdaptiveDpr pixelated />
    </Canvas>
  );
}
