import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const FEATURES = [
  { icon: '🌱', label: 'Living grass', desc: 'Grass grows, diffuses and is grazed back in a logistic tug-of-war across every cell.' },
  { icon: '🌲', label: 'Spreading forests', desc: 'Trees sprout on rich ground, cast shade and seed their neighbours into slow-marching woods.' },
  { icon: '🐑', label: 'Roaming herds', desc: 'Grazers drift toward green pasture, breed when well fed and scatter when the hunt begins.' },
  { icon: '�', label: 'Restless hunters', desc: 'Predators stalk the herds, keeping the whole island in a self-correcting balance.' },
];

const STATS = [
  { value: '~10 KB', label: 'WASM core' },
  { value: '9,216', label: 'Sim cells' },
  { value: '1.2k', label: 'Live agents' },
  { value: '60 fps', label: 'Instanced' },
];

const CYCLE = [
  { tag: 'Grass', body: 'Sun and soil push grass back across the island — the renewable floor of the whole food web.' },
  { tag: 'Herds', body: 'Grazers turn pasture into population, swelling wherever the meadows grow thick.' },
  { tag: 'Hunters', body: 'Predators thin the herds, easing the grazing pressure so the grass — and the cycle — returns.' },
];

export function LandingSections() {
  const root = useRef<HTMLDivElement>(null);

  // Smoothly scroll to a fraction of the page (used by the hero buttons).
  const scrollToFrac = (frac: number) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: max * frac, behavior: 'smooth' });
  };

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
          <span className="eyebrow">WebAssembly ecosystem</span>
          <h1 className="display hero-title">LIVING ISLAND</h1>
          <p className="lead">
            A procedurally grown island where grass, forests, herds and hunters play out a
            self-balancing food web — every blade and beast simulated in WebAssembly, sixty
            times a second.
          </p>
          <div className="btn-row">
            <button className="mc-button" onClick={() => (window.location.hash = '#/playground')}>
              Step onto the island
            </button>
            <button className="mc-button mc-button--ghost" onClick={() => scrollToFrac(0.5)}>
              How it works
            </button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section section--left">
        <div className="panel" data-reveal>
          <span className="eyebrow">01 — The Island</span>
          <h2 className="display panel-title">AN ISLAND THAT LIVES</h2>
          <p className="muted">
            From a single seed, a ridged landmass rises out of the sea. Grass films the soil,
            forests take root on the high ground, and the first herds find their footing — no
            scripted set-pieces, just simple rules compounding into a world.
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
          <span className="eyebrow">02 — The Engine</span>
          <h2 className="display panel-title">RULES, NOT SCRIPTS</h2>
          <p className="muted">
            The entire world — terrain, grass, forests and every animal — runs inside a tiny
            WebAssembly module compiled from AssemblyScript. State lives in linear memory and is
            handed to the renderer as zero-copy typed arrays.
          </p>
          <p className="muted">
            Thousands of plants and creatures draw through instanced meshes — a handful of draw
            calls a frame — so the simulation stays buttery while it quietly rebalances itself.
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
          <span className="eyebrow">03 — The Food Web</span>
          <h2 className="display panel-title">A WORLD IN BALANCE</h2>
          <p className="muted">
            Grass feeds the grazers, grazers feed the predators, and each population reins in the
            next. Push any one too far and the island answers — booming, crashing and settling
            back toward equilibrium, all on its own.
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
          <div className="finale-gem diamond-bounce">🌿</div>
          <span className="eyebrow">04 — Step Inside</span>
          <h2 className="display hero-title finale-title">EXPLORE THE ISLAND</h2>
          <p className="lead">
            Drop into the living world and fly through it in first person. Pause time, step a
            single tick, reseed the life, or grow an entirely new island from scratch.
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
          <span>© LIVING ISLAND</span>
          <span>Simulated in WebAssembly · Rendered with React Three Fiber</span>
          <span>Scroll up to rewind the day</span>
        </footer>
      </section>
    </main>
  );
}

export default LandingSections;
