import * as THREE from 'three';
import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { getBlockMaterial, getGrassBlockMaterials } from '../utils/textures';

interface BlockProps {
  position: [number, number, number];
  type: 'grass' | 'dirt' | 'stone' | 'wood' | 'leaves' | 'diamond' | 'bedrock' | 'sand';
  scale?: number;
  animated?: boolean;
  highlight?: boolean;
}

export function Block({ position, type, scale = 1, animated = false, highlight = false }: BlockProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  
  const material = useMemo(() => {
    if (type === 'grass') {
      return getGrassBlockMaterials();
    }
    return getBlockMaterial(type);
  }, [type]);

  useFrame((state) => {
    if (animated && meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 2 + position[0]) * 0.1;
    }
    if (highlight && meshRef.current) {
      const intensity = 0.5 + Math.sin(state.clock.elapsedTime * 3) * 0.3;
      if (Array.isArray(material)) {
        material.forEach(m => {
          m.emissiveIntensity = intensity;
        });
      } else {
        material.emissiveIntensity = intensity;
      }
    }
  });

  return (
    <mesh ref={meshRef} position={position} scale={scale}>
      <boxGeometry args={[1, 1, 1]} />
      {Array.isArray(material) ? (
        material.map((mat, index) => <meshStandardMaterial key={index} attach={`material-${index}`} {...mat} />)
      ) : (
        <primitive object={material} attach="material" />
      )}
    </mesh>
  );
}
