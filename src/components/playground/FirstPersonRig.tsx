import { useMemo, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import type { KeyState } from '../../hooks/useKeyboard';

interface FirstPersonRigProps {
  keys: MutableRefObject<KeyState>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  plcRef: MutableRefObject<any>;
  onLock: () => void;
  onUnlock: () => void;
}

const BOUND = 110;

// Free-fly first-person controller: mouse-look via pointer lock, WASD to move
// relative to the view, Space/C for up/down, Shift to sprint.
export function FirstPersonRig({ keys, plcRef, onLock, onUnlock }: FirstPersonRigProps) {
  const { camera } = useThree();
  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const move = useMemo(() => new THREE.Vector3(), []);
  const UP = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_, dt) => {
    const k = keys.current;
    camera.getWorldDirection(fwd);
    right.crossVectors(fwd, UP).normalize();

    move.set(0, 0, 0);
    if (k.forward) move.add(fwd);
    if (k.back) move.sub(fwd);
    if (k.right) move.add(right);
    if (k.left) move.sub(right);
    if (k.up) move.y += 1;
    if (k.down) move.y -= 1;

    if (move.lengthSq() > 0) {
      move.normalize();
      const speed = (k.boost ? 36 : 15) * Math.min(dt, 0.05);
      camera.position.addScaledVector(move, speed);
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -BOUND, BOUND);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, -BOUND, BOUND);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -BOUND, BOUND);
    }
  });

  return <PointerLockControls ref={plcRef} onLock={onLock} onUnlock={onUnlock} />;
}

export default FirstPersonRig;
