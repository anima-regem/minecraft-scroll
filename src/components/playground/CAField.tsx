import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SimAPI } from '../../wasm/useWasmSim';
import type { SimControl } from './types';

interface CAFieldProps {
  sim: SimAPI;
  control: MutableRefObject<SimControl>;
}

// Age -> colour lookup: new cells glow cyan, cooling to green/amber as they age.
function buildColorLUT(): THREE.Color[] {
  const lut: THREE.Color[] = [];
  for (let a = 0; a < 256; a++) {
    const t = Math.min(a / 36, 1);
    const hue = THREE.MathUtils.lerp(0.52, 0.08, t); // cyan -> amber
    const light = THREE.MathUtils.lerp(0.62, 0.5, t);
    lut.push(new THREE.Color().setHSL(hue, 0.85, light));
  }
  return lut;
}

// Renders the live cells of the WASM cellular automaton as a single
// InstancedMesh (one draw call). The simulation is ticked on a fixed cadence,
// decoupled from the render frame rate.
export function CAField({ sim, control }: CAFieldProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const colorLUT = useMemo(buildColorLUT, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const geometry = useMemo(() => new THREE.BoxGeometry(0.9, 0.9, 0.9), []);
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 }),
    []
  );
  const acc = useRef(0);
  const initialized = useRef(false);

  const max = sim.n;
  const half = sim.dim / 2 - 0.5;

  // Start with nothing drawn until the first rebuild populates instances.
  useEffect(() => {
    if (meshRef.current) meshRef.current.count = 0;
  }, []);

  const rebuild = () => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const { cells, age, dim } = sim;
    let count = 0;
    for (let x = 0; x < dim; x++) {
      for (let y = 0; y < dim; y++) {
        const base = (x * dim + y) * dim;
        for (let z = 0; z < dim; z++) {
          const i = base + z;
          if (cells[i] === 0) continue;
          dummy.position.set(x - half, y - half, z - half);
          dummy.updateMatrix();
          mesh.setMatrixAt(count, dummy.matrix);
          mesh.setColorAt(count, colorLUT[age[i]]);
          count++;
        }
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  useFrame((_, dt) => {
    const ctl = control.current;
    let stepped = false;

    if (!initialized.current) {
      initialized.current = true;
      stepped = true; // draw the initial soup
    }

    if (ctl.stepOnce) {
      sim.step();
      ctl.stepOnce = false;
      stepped = true;
    }

    if (!ctl.paused) {
      const interval = 1 / Math.max(1, ctl.tps);
      acc.current += dt;
      let budget = 4; // cap steps per frame to avoid spiral-of-death
      while (acc.current >= interval && budget-- > 0) {
        sim.step();
        acc.current -= interval;
        stepped = true;
      }
      if (acc.current > interval) acc.current = 0;
    }

    if (stepped || ctl.dirty) {
      ctl.dirty = false;
      rebuild();
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, max]}
      frustumCulled={false}
      castShadow
      receiveShadow
    />
  );
}

export default CAField;
