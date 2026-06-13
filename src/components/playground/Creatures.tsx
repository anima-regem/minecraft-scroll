import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EcoAPI } from '../../wasm/useEcosystem';

interface CreaturesProps {
  eco: EcoAPI;
}

const GRAZER = new THREE.Color(0xe9dcb5);
const PREDATOR = new THREE.Color(0xb1422f);
const SNAP_DIST2 = 25; // squared world distance above which we teleport, not lerp

// Instanced fauna. Two single-draw-call meshes (grazers + predators) whose
// per-instance transforms are rebuilt every frame from the WASM agent buffers.
// Displayed positions are eased toward their simulated targets so the herd
// glides smoothly between the fixed simulation ticks.
export function Creatures({ eco }: CreaturesProps) {
  const G = eco.grid;
  const half = G / 2;
  const max = eco.maxAgents;

  const grazerRef = useRef<THREE.InstancedMesh>(null);
  const predRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Persistent display state for smooth interpolation.
  const disp = useMemo(
    () => ({
      x: new Float32Array(max),
      y: new Float32Array(max),
      z: new Float32Array(max),
      seen: new Uint8Array(max),
    }),
    [max]
  );

  // Grazer: a rounded, faceted body, elongated along its heading (+Z).
  const grazerGeo = useMemo(() => new THREE.IcosahedronGeometry(0.42, 0), []);
  // Predator: a sleek dart that points along its heading.
  const predGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.42, 1.5, 6);
    g.rotateX(Math.PI / 2); // apex now points +Z
    return g;
  }, []);
  const grazerMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: GRAZER, roughness: 0.7, flatShading: true }),
    []
  );
  const predMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PREDATOR,
        roughness: 0.5,
        metalness: 0.1,
        flatShading: true,
      }),
    []
  );

  useFrame((_, dt) => {
    const grazers = grazerRef.current;
    const preds = predRef.current;
    if (!grazers || !preds) return;

    const { ax, az, ay, ah, ak, maxAgents } = eco;
    const ease = Math.min(1, dt * 10);
    let gN = 0;
    let pN = 0;

    for (let i = 0; i < maxAgents; i++) {
      const kind = ak[i];
      if (kind === 0) {
        disp.seen[i] = 0;
        continue;
      }

      const tx = ax[i] - half;
      const tz = az[i] - half;
      const ty = ay[i];

      if (!disp.seen[i]) {
        disp.x[i] = tx;
        disp.y[i] = ty;
        disp.z[i] = tz;
        disp.seen[i] = 1;
      } else {
        const dx = tx - disp.x[i];
        const dz = tz - disp.z[i];
        if (dx * dx + dz * dz > SNAP_DIST2) {
          // Wrapped / respawned far away — jump instead of smearing across map.
          disp.x[i] = tx;
          disp.z[i] = tz;
          disp.y[i] = ty;
        } else {
          disp.x[i] += dx * ease;
          disp.z[i] += dz * ease;
          disp.y[i] += (ty - disp.y[i]) * ease;
        }
      }

      const head = ah[i];
      const rotY = Math.atan2(Math.cos(head), Math.sin(head));

      if (kind === 1) {
        dummy.position.set(disp.x[i], disp.y[i] + 0.4, disp.z[i]);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(0.85, 0.7, 1.15);
        dummy.updateMatrix();
        grazers.setMatrixAt(gN++, dummy.matrix);
      } else {
        dummy.position.set(disp.x[i], disp.y[i] + 0.5, disp.z[i]);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        preds.setMatrixAt(pN++, dummy.matrix);
      }
    }

    grazers.count = gN;
    preds.count = pN;
    grazers.instanceMatrix.needsUpdate = true;
    preds.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={grazerRef}
        args={[grazerGeo, grazerMat, max]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={predRef}
        args={[predGeo, predMat, max]}
        frustumCulled={false}
        castShadow
      />
    </group>
  );
}

export default Creatures;
