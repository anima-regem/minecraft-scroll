import { useEffect, useRef } from 'react';

interface ScrollControllerProps {
  onScrollProgress: (progress: number) => void;
}

// Tracks overall document scroll progress (0..1) using a rAF-throttled,
// smoothed listener. The page height comes naturally from the 4 sections.
export function ScrollController({ onScrollProgress }: ScrollControllerProps) {
  const rafRef = useRef<number | null>(null);
  const targetRef = useRef(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const tick = () => {
      // Ease current toward target for buttery-smooth camera moves.
      currentRef.current += (targetRef.current - currentRef.current) * 0.12;
      const diff = Math.abs(targetRef.current - currentRef.current);
      if (diff < 0.0005) {
        currentRef.current = targetRef.current;
        onScrollProgress(currentRef.current);
        rafRef.current = null; // settled: stop the loop until next scroll
        return;
      }
      onScrollProgress(currentRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafRef.current == null) rafRef.current = requestAnimationFrame(tick);
    };

    const computeTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      targetRef.current = max > 0 ? window.scrollY / max : 0;
      start();
    };

    computeTarget();
    window.addEventListener('scroll', computeTarget, { passive: true });
    window.addEventListener('resize', computeTarget);

    return () => {
      window.removeEventListener('scroll', computeTarget);
      window.removeEventListener('resize', computeTarget);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [onScrollProgress]);

  return null;
}

export default ScrollController;
