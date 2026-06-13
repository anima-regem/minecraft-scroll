import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Minecraft-style flat blocky clouds that drift slowly across the sky.
export function Clouds() {
  const groupRef = useRef<THREE.Group>(null);

  const cloudData = useMemo(() => {
    const clouds: { x: number; y: number; z: number; w: number; d: number }[] = [];
    const rand = (() => {
      let a = 98765;
      return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    })();

    for (let i = 0; i < 14; i++) {
      clouds.push({
        x: (rand() - 0.5) * 120,
        y: 22 + rand() * 12,
        z: (rand() - 0.5) * 120,
        w: 3 + Math.floor(rand() * 5),
        d: 2 + Math.floor(rand() * 4),
      });
    }
    return clouds;
  }, []);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        roughness: 1,
      }),
    []
  );

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.x += delta * 0.6;
      if (groupRef.current.position.x > 80) groupRef.current.position.x = -80;
      // gentle bob
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.5;
    }
  });

  return (
    <group ref={groupRef}>
      {cloudData.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} material={material} castShadow>
          <boxGeometry args={[c.w, 1, c.d]} />
        </mesh>
      ))}
    </group>
  );
}

export default Clouds;
