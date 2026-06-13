import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useEcosystem, type EcoAPI } from '../wasm/useEcosystem';
import { useKeyboard } from '../hooks/useKeyboard';
import { EcoTerrain } from './playground/EcoTerrain';
import { Flora } from './playground/Flora';
import { Creatures } from './playground/Creatures';
import { FirstPersonRig } from './playground/FirstPersonRig';
import { HUD, type HUDStats } from './playground/HUD';
import type { SimControl } from './playground/types';

const EMPTY_STATS: HUDStats = { gen: 0, grazers: 0, predators: 0, trees: 0, grass: 0 };

// Advances the simulation on a fixed cadence, decoupled from the render loop.
function SimDriver({
  eco,
  control,
}: {
  eco: EcoAPI;
  control: MutableRefObject<SimControl>;
}) {
  const acc = useRef(0);
  useFrame((_, dt) => {
    const c = control.current;
    if (c.stepOnce) {
      eco.step();
      c.stepOnce = false;
    }
    if (!c.paused) {
      const interval = 1 / Math.max(1, c.tps);
      acc.current += dt;
      let budget = 4; // cap steps/frame to avoid a spiral of death
      while (acc.current >= interval && budget-- > 0) {
        eco.step();
        acc.current -= interval;
      }
      if (acc.current > interval) acc.current = 0;
    }
  });
  return null;
}

export function Playground() {
  const eco = useEcosystem();
  const keys = useKeyboard();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const plcRef = useRef<any>(null);

  const control = useRef<SimControl>({
    paused: false,
    tps: 12,
    stepOnce: false,
    dirty: false,
    terrainDirty: false,
  });

  const [paused, setPaused] = useState(false);
  const [tps, setTps] = useState(12);
  const [locked, setLocked] = useState(false);
  const [stats, setStats] = useState<HUDStats>(EMPTY_STATS);

  // Poll the WASM world a few times a second to update the HUD (cheap).
  useEffect(() => {
    if (!eco) return;
    const id = window.setInterval(() => {
      setStats({
        gen: eco.generation(),
        grazers: eco.grazers(),
        predators: eco.predators(),
        trees: eco.trees(),
        grass: eco.grassCover(),
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [eco]);

  // Keyboard shortcuts that also work while pointer-locked.
  useEffect(() => {
    if (!eco) return;
    const onKey = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyP':
          control.current.paused = !control.current.paused;
          setPaused(control.current.paused);
          break;
        case 'KeyR':
          eco.reseed();
          control.current.dirty = true;
          break;
        case 'KeyG':
          eco.regenerate();
          control.current.terrainDirty = true;
          control.current.dirty = true;
          break;
        case 'KeyN':
          control.current.stepOnce = true;
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [eco]);

  const handlers = useMemo(
    () => ({
      onTogglePause: () => {
        control.current.paused = !control.current.paused;
        setPaused(control.current.paused);
      },
      onStep: () => {
        control.current.stepOnce = true;
      },
      onReseed: () => {
        eco?.reseed();
        control.current.dirty = true;
      },
      onRegenerate: () => {
        eco?.regenerate();
        control.current.terrainDirty = true;
        control.current.dirty = true;
      },
      onTps: (v: number) => {
        control.current.tps = v;
        setTps(v);
      },
      onLock: () => plcRef.current?.lock?.(),
      onBack: () => {
        window.location.hash = '';
      },
    }),
    [eco]
  );

  return (
    <div className="pg-root">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 36, 70], fov: 60, near: 0.1, far: 600 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ camera, scene }) => {
          camera.lookAt(0, 2, 0);
          scene.background = new THREE.Color(0x9ec9f2);
        }}
      >
        <fog attach="fog" args={[0x9ec9f2, 90, 280]} />
        <ambientLight intensity={0.55} />
        <hemisphereLight args={[0xbfe0ff, 0x4a6a3a, 0.7]} />
        <directionalLight
          position={[70, 90, 40]}
          intensity={1.5}
          color={0xfff2d8}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={260}
          shadow-camera-left={-90}
          shadow-camera-right={90}
          shadow-camera-top={90}
          shadow-camera-bottom={-90}
        />

        {eco && (
          <>
            <SimDriver eco={eco} control={control} />
            <EcoTerrain eco={eco} control={control} />
            <Flora eco={eco} />
            <Creatures eco={eco} />
            <FirstPersonRig
              keys={keys}
              plcRef={plcRef}
              onLock={() => setLocked(true)}
              onUnlock={() => setLocked(false)}
            />
          </>
        )}
      </Canvas>

      {!eco && <div className="pg-loading">Growing the island…</div>}

      {eco && (
        <HUD
          stats={stats}
          tps={tps}
          paused={paused}
          locked={locked}
          onTogglePause={handlers.onTogglePause}
          onStep={handlers.onStep}
          onReseed={handlers.onReseed}
          onRegenerate={handlers.onRegenerate}
          onTps={handlers.onTps}
          onLock={handlers.onLock}
          onBack={handlers.onBack}
        />
      )}
    </div>
  );
}

export default Playground;
