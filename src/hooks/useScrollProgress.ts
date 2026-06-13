import { useEffect, useRef, type MutableRefObject } from 'react';

/**
 * Tracks native document scroll as a 0..1 progress value written to a ref.
 *
 * We deliberately use a ref (not React state) so the 3D scene can read scroll
 * progress every frame in its render loop WITHOUT triggering React re-renders.
 * This keeps the experience buttery smooth even on heavy scenes.
 */
export function useScrollProgress(): MutableRefObject<number> {
  const progress = useRef(0);

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.current = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    // Recompute once fonts/images settle and the page height stabilizes.
    const t = window.setTimeout(update, 300);

    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.clearTimeout(t);
    };
  }, []);

  return progress;
}

export default useScrollProgress;
