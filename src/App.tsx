import { useEffect, useState } from 'react';
import { MinecraftWorld } from './components/MinecraftWorld';
import { LandingSections } from './components/LandingSections';
import { Chrome } from './components/Chrome';
import { Playground } from './components/Playground';
import { useScrollProgress } from './hooks/useScrollProgress';

const getRoute = () => window.location.hash.replace(/^#\/?/, '');

function App() {
  // Single source of truth for scroll progress (0..1), shared via a ref so the
  // 3D scene reads it every frame without triggering React re-renders.
  const progressRef = useScrollProgress();
  const [route, setRoute] = useState(getRoute());

  useEffect(() => {
    const onHash = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Lock body scroll while in the full-screen playground.
  useEffect(() => {
    document.body.style.overflow = route === 'playground' ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [route]);

  if (route === 'playground') {
    return <Playground />;
  }

  return (
    <div className="app">
      {/* Fixed 3D world behind everything */}
      <MinecraftWorld progressRef={progressRef} />

      {/* Cinematic grade overlays */}
      <div className="vignette" />
      <div className="grain" />

      {/* Scrolling content */}
      <LandingSections />

      {/* Fixed UI chrome (nav, progress, phase rail, scroll hint, HUD) */}
      <Chrome progressRef={progressRef} />
    </div>
  );
}

export default App;
