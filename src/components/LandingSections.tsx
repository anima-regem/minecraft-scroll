import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const FEATURES = [
  { icon: '⛏️', label: 'Deep Mining', desc: 'Carve tunnels through procedurally layered stone, ore and ancient caverns.' },
  { icon: '🌲', label: 'Free Building', desc: 'Stack a near-infinite palette of blocks into anything you can imagine.' },
  { icon: '⚔️', label: 'Survival', desc: 'Brave shifting weather, roaming mobs and the long, cold night.' },
  { icon: '💎', label: 'Rare Loot', desc: 'Chase glittering diamonds buried deep beneath the floating isles.' },
];

const STATS = [
  { value: '128+', label: 'Biomes' },
  { value: '∞', label: 'Blocks' },
  { value: '60fps', label: 'Voxels' },
  { value: '24h', label: 'Day cycle' },
];

const CYCLE = [
  { tag: 'Dawn', body: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do eiusmod.' },
  { tag: 'Dusk', body: 'Tempor incididunt ut labore et dolore magna aliqua ut enim ad minim.' },
  { tag: 'Midnight', body: 'Quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo.' },
];

export function LandingSections() {
  const root = useRef<HTMLDivElement>(null);

  // Reveal each block as it scrolls into view.
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 50, opacity: 0, filter: 'blur(8px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 82%', toggleActions: 'play none none reverse' },
          }
        );
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <main ref={root} className="content">
      {/* Hero */}
      <section className="section section--center">
        <div className="hero" data-reveal>
          <span className="eyebrow">Procedural voxel engine</span>
          <h1 className="display hero-title">VOXELSCAPE</h1>
          <p className="lead">
            Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor
            incididunt ut labore et dolore magna aliqua ut enim ad minim veniam.
          </p>
          <div className="btn-row">
            <button className="mc-button">Start Building</button>
            <button className="mc-button mc-button--ghost">Watch Trailer</button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section section--left">
        <div className="panel" data-reveal>
          <span className="eyebrow">01 — The World</span>
          <h2 className="display panel-title">A WORLD THAT BREATHES</h2>
          <p className="muted">
            Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu
            fugiat nulla pariatur excepteur sint occaecat cupidatat non proident.
          </p>
          <div className="feature-grid">
            {FEATURES.map((f) => (
              <div key={f.label} className="feature">
                <div className="feature-icon">{f.icon}</div>
                <h3 className="feature-name">{f.label}</h3>
                <p className="feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Craft + stats */}
      <section className="section section--right">
        <div className="panel" data-reveal>
          <span className="eyebrow">02 — The Craft</span>
          <h2 className="display panel-title">FORGE · MINE · SURVIVE</h2>
          <p className="muted">
            Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia
            consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.
          </p>
          <p className="muted">
            Qui dolorem ipsum quia dolor sit amet consectetur adipisci velit sed quia non numquam
            eius modi tempora incidunt.
          </p>
          <div className="stats">
            {STATS.map((s) => (
              <div key={s.label} className="stat">
                <div className="stat-value">{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Day / night cycle */}
      <section className="section section--left">
        <div className="panel" data-reveal>
          <span className="eyebrow">03 — The Cycle</span>
          <h2 className="display panel-title">FROM DUSK TILL DAWN</h2>
          <p className="muted">
            At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium
            voluptatum deleniti atque corrupti quos dolores.
          </p>
          <div className="cycle-grid">
            {CYCLE.map((c) => (
              <div key={c.tag} className="cycle-card">
                <span className="cycle-tag">{c.tag}</span>
                <p className="feature-desc">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Finale */}
      <section className="section section--center">
        <div className="hero" data-reveal>
          <div className="finale-gem diamond-bounce">💎</div>
          <span className="eyebrow">04 — The Prize</span>
          <h2 className="display hero-title finale-title">CLAIM YOUR DIAMOND</h2>
          <p className="lead">
            Excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt
            mollit anim id est laborum.
          </p>
          <div className="btn-row">
            <button
              className="mc-button mc-button--lg"
              onClick={() => (window.location.hash = '#/playground')}
            >
              Enter the Playground
            </button>
          </div>
        </div>

        <footer className="footer">
          <span>© VOXELSCAPE</span>
          <span>Crafted with React Three Fiber</span>
          <span>Scroll up to relive the cycle</span>
        </footer>
      </section>
    </main>
  );
}

export default LandingSections;
