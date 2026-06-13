import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Env } from '../world';

interface ParticlesProps {
  count?: number;
  envRef: MutableRefObject<Env>;
}

// Ambient floating particles: pollen by day, glowing fireflies at night.
export function Particles({ count = 120, envRef }: ParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);

  const { positions, speeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 25;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      spd[i] = 0.2 + Math.random() * 0.6;
    }
    return { positions: pos, speeds: spd };
  }, [count]);

  const dayColor = useMemo(() => new THREE.Color(0xfff4c2), []);
  const nightColor = useMemo(() => new THREE.Color(0x9bff5b), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const nightFactor = envRef.current.night;
    const arr = (pts.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < count; i++) {
      // gentle upward drift + sine sway
      arr[i * 3 + 1] += delta * speeds[i] * (0.5 + nightFactor);
      arr[i * 3] += Math.sin(state.clock.elapsedTime * speeds[i] + i) * delta * 0.5;
      if (arr[i * 3 + 1] > 26) arr[i * 3 + 1] = 0;
    }
    pts.geometry.attributes.position.needsUpdate = true;

    if (matRef.current) {
      // Fireflies glow green at night, pale pollen by day.
      tmpColor.copy(dayColor).lerp(nightColor, nightFactor);
      matRef.current.color = tmpColor;
      matRef.current.opacity = 0.25 + nightFactor * 0.65;
      matRef.current.size =
        0.14 + nightFactor * 0.28 + Math.sin(state.clock.elapsedTime * 3) * 0.05 * nightFactor;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        ref={matRef}
        size={0.2}
        transparent
        opacity={0.5}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export default Particles;
