import { useEffect, useRef, useState, type MutableRefObject } from 'react';

const PHASES = ['Day', 'Sunset', 'Night', 'Dawn'];

// Fixed UI chrome: nav, scroll progress, day/night rail, scroll hint, HUD.
// Reads scroll progress from the shared ref via a light rAF loop and only
// updates React state when it changes meaningfully (keeps re-renders cheap).
export function Chrome({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const [progress, setProgress] = useState(0);
  const lastRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const v = progressRef.current;
      if (Math.abs(v - lastRef.current) > 0.002) {
        lastRef.current = v;
        setProgress(v);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progressRef]);

  const phase = Math.min(PHASES.length - 1, Math.floor(progress * 4 + 0.0001));
  const pct = Math.round(progress * 100);

  const go = (target: number) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: max * target, behavior: 'smooth' });
  };

  return (
    <>
      <header className="nav">
        <button className="nav-logo" onClick={() => go(0)}>
          <span className="logo-cube" />
          LIVING ISLAND
        </button>
        <nav className="nav-links">
          <button onClick={() => go(0)}>Home</button>
          <button onClick={() => go(0.25)}>Island</button>
          <button onClick={() => go(0.5)}>Engine</button>
          <button onClick={() => go(0.75)}>Balance</button>
          <button onClick={() => (window.location.hash = '#/playground')}>Playground</button>
        </nav>
        <button
          className="mc-button mc-button--sm"
          onClick={() => (window.location.hash = '#/playground')}
        >
          Enter Playground
        </button>
      </header>

      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
      </div>

      <div className="phase-rail">
        {PHASES.map((label, i) => (
          <button
            key={label}
            className={`phase-dot ${i === phase ? 'active' : ''}`}
            onClick={() => go(i / (PHASES.length - 1))}
            aria-label={label}
          >
            <span className="phase-label">{label}</span>
          </button>
        ))}
      </div>

      <div className="scroll-hint" style={{ opacity: progress > 0.03 ? 0 : 1 }}>
        <span>Scroll to explore</span>
        <div className="scroll-mouse">
          <span />
        </div>
      </div>

      <div className="hud-readout">
        <span className="hud-dot" />
        {String(pct).padStart(3, '0')}%
      </div>
    </>
  );
}

export default Chrome;
