export interface HUDStats {
  gen: number;
  grazers: number;
  predators: number;
  trees: number;
  grass: number; // average cover 0..1
}

interface HUDProps {
  stats: HUDStats;
  tps: number;
  paused: boolean;
  locked: boolean;
  onTogglePause: () => void;
  onStep: () => void;
  onReseed: () => void;
  onRegenerate: () => void;
  onTps: (v: number) => void;
  onLock: () => void;
  onBack: () => void;
}

export function HUD({
  stats,
  tps,
  paused,
  locked,
  onTogglePause,
  onStep,
  onReseed,
  onRegenerate,
  onTps,
  onLock,
  onBack,
}: HUDProps) {
  return (
    <>
      {/* Stats panel */}
      <div className="pg-panel pg-stats">
        <div className="pg-title">LIVING ISLAND</div>
        <div className="pg-row">
          <span>Day (tick)</span>
          <b>{stats.gen.toLocaleString()}</b>
        </div>
        <div className="pg-row">
          <span><i className="pg-dot pg-dot-grazer" /> Grazers</span>
          <b>{stats.grazers.toLocaleString()}</b>
        </div>
        <div className="pg-row">
          <span><i className="pg-dot pg-dot-pred" /> Predators</span>
          <b>{stats.predators.toLocaleString()}</b>
        </div>
        <div className="pg-row">
          <span><i className="pg-dot pg-dot-tree" /> Trees</span>
          <b>{stats.trees.toLocaleString()}</b>
        </div>
        <div className="pg-row">
          <span>Grass cover</span>
          <b>{(stats.grass * 100).toFixed(1)}%</b>
        </div>
        <div className="pg-bar">
          <div className="pg-bar-fill" style={{ width: `${Math.min(100, stats.grass * 100 * 3)}%` }} />
        </div>
      </div>

      {/* Controls panel */}
      <div className="pg-panel pg-controls">
        <div className="pg-btns">
          <button className="pg-btn" onClick={onTogglePause}>
            {paused ? '▶ Play' : '⏸ Pause'}
          </button>
          <button className="pg-btn" onClick={onStep} disabled={!paused}>
            ⏭ Step
          </button>
          <button className="pg-btn" onClick={onReseed}>
            ⟳ Reseed life
          </button>
          <button className="pg-btn" onClick={onRegenerate}>
            ✦ New island
          </button>
        </div>
        <label className="pg-slider">
          <span>Speed {tps} tps</span>
          <input
            type="range"
            min={1}
            max={30}
            value={tps}
            onChange={(e) => onTps(Number(e.target.value))}
          />
        </label>
      </div>

      <button className="pg-back" onClick={onBack}>
        ← Back to site
      </button>

      {/* Crosshair while exploring */}
      {locked && <div className="pg-crosshair" />}

      {/* Controls hint */}
      <div className="pg-hint">
        WASD move · Mouse look · Space/C up·down · Shift sprint · Esc release · P pause · R reseed ·
        N step
      </div>

      {/* Click-to-explore overlay */}
      {!locked && (
        <button className="pg-lock" onClick={onLock}>
          <div className="pg-lock-inner">
            <div className="pg-lock-icon">⛶</div>
            <div className="pg-lock-title">EXPLORE THE ISLAND</div>
            <div className="pg-lock-sub">Click to fly · mouse-look engages · press Esc to release</div>
          </div>
        </button>
      )}
    </>
  );
}

export default HUD;
