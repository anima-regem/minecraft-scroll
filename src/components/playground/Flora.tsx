import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EcoAPI } from '../../wasm/useEcosystem';

interface FloraProps {
  eco: EcoAPI;
}

const TREE_MIN = 0.08; // canopy values below this are not drawn
const CANOPY_YOUNG = new THREE.Color(0x6fae3e);
const CANOPY_OLD = new THREE.Color(0x1f5d27);
const TRUNK = new THREE.Color(0x5a3d27);

// Instanced forest: one matrix per occupied tree cell, rebuilt each frame from
// the WASM canopy buffer so trees visibly sprout, grow and spread. Two meshes
// (trunks + canopies) share a single scan loop for one draw call apiece.
export function Flora({ eco }: FloraProps) {
  const G = eco.grid;
  const half = G / 2;
  const max = eco.cells;

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);

  const trunkGeo = useMemo(() => new THREE.CylinderGeometry(0.09, 0.14, 1, 5), []);
  const canopyGeo = useMemo(() => new THREE.ConeGeometry(1, 1, 7), []);
  const trunkMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: TRUNK, roughness: 1 }),
    []
  );
  const canopyMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, flatShading: true }),
    []
  );

  useFrame(() => {
    const trunks = trunkRef.current;
    const canopies = canopyRef.current;
    if (!trunks || !canopies) return;

    const { tree, height, heightScale, cells } = eco;
    let n = 0;
    for (let i = 0; i < cells; i++) {
      const t = tree[i];
      if (t < TREE_MIN) continue;

      const gx = i % G;
      const gz = (i / G) | 0;
      const surfaceY = heightScale * height[i];
      const treeH = 1.4 + t * 4.5;
      const trunkH = treeH * 0.42;
      const canopyH = treeH * 0.72;
      const canopyR = 0.5 + t * 1.4;
      const wx = gx - half;
      const wz = gz - half;

      // Trunk
      dummy.position.set(wx, surfaceY + trunkH * 0.5, wz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, trunkH, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(n, dummy.matrix);

      // Canopy
      dummy.position.set(wx, surfaceY + trunkH + canopyH * 0.4, wz);
      dummy.scale.set(canopyR, canopyH, canopyR);
      dummy.updateMatrix();
      canopies.setMatrixAt(n, dummy.matrix);
      col.copy(CANOPY_YOUNG).lerp(CANOPY_OLD, Math.min(1, t));
      canopies.setColorAt(n, col);

      n++;
    }

    trunks.count = n;
    canopies.count = n;
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[trunkGeo, trunkMat, max]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={canopyRef}
        args={[canopyGeo, canopyMat, max]}
        frustumCulled={false}
        castShadow
      />
    </group>
  );
}

export default Flora;
