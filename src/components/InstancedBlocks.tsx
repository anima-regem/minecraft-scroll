import { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { getBlockMaterial, getGrassBlockMaterials } from '../utils/textures';

export interface BlockData {
  position: [number, number, number];
  type: string;
}

interface InstancedBlocksProps {
  blocks: BlockData[];
}

const tempObject = new THREE.Object3D();
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

// Renders one InstancedMesh per block type for high performance.
export function InstancedBlocks({ blocks }: InstancedBlocksProps) {
  const grouped = useMemo(() => {
    const map = new Map<string, BlockData[]>();
    for (const b of blocks) {
      if (!map.has(b.type)) map.set(b.type, []);
      map.get(b.type)!.push(b);
    }
    return map;
  }, [blocks]);

  return (
    <group>
      {Array.from(grouped.entries()).map(([type, list]) => (
        <BlockInstances key={type} type={type} list={list} />
      ))}
    </group>
  );
}

function BlockInstances({ type, list }: { type: string; list: BlockData[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const material = useMemo(() => {
    if (type === 'grass') return getGrassBlockMaterials();
    return getBlockMaterial(type);
  }, [type]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    list.forEach((b, i) => {
      tempObject.position.set(b.position[0], b.position[1], b.position[2]);
      tempObject.updateMatrix();
      mesh.setMatrixAt(i, tempObject.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [list]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[boxGeometry, undefined, list.length]}
      castShadow
      receiveShadow
      material={material as THREE.Material | THREE.Material[]}
    />
  );
}

export default InstancedBlocks;
