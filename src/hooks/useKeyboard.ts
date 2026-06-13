import { useEffect, useRef, type MutableRefObject } from 'react';

export interface KeyState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
}

const FRESH = (): KeyState => ({
  forward: false,
  back: false,
  left: false,
  right: false,
  up: false,
  down: false,
  boost: false,
});

// Tracks movement keys in a ref (no re-renders). WASD = move, Space = up,
// C/Ctrl = down, Shift = boost.
export function useKeyboard(): MutableRefObject<KeyState> {
  const keys = useRef<KeyState>(FRESH());

  useEffect(() => {
    const set = (code: string, down: boolean) => {
      const k = keys.current;
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          k.forward = down;
          break;
        case 'KeyS':
        case 'ArrowDown':
          k.back = down;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          k.left = down;
          break;
        case 'KeyD':
        case 'ArrowRight':
          k.right = down;
          break;
        case 'Space':
          k.up = down;
          break;
        case 'KeyC':
        case 'ControlLeft':
          k.down = down;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          k.boost = down;
          break;
      }
    };

    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') e.preventDefault();
      set(e.code, true);
    };
    const onUp = (e: KeyboardEvent) => set(e.code, false);
    const onBlur = () => (keys.current = FRESH());

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return keys;
}

export default useKeyboard;
