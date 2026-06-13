import { useEffect, useState } from 'react';

// Typed, zero-copy facade over the AssemblyScript ecosystem module. Every array
// below is a live view straight into WASM linear memory — reading it costs
// nothing and always reflects the latest simulated tick.
export interface EcoAPI {
  /** Terrain resolution (cells per side). */
  grid: number;
  /** grid * grid. */
  cells: number;
  /** Maximum number of agent slots. */
  maxAgents: number;
  /** Sea level as a normalized height in [0,1]. */
  sea: number;
  /** World units per unit of normalized height. */
  heightScale: number;

  /** Static island heightmap, normalized 0..1 (length = cells). */
  height: Float32Array;
  /** Grass biomass 0..1 (length = cells). */
  grass: Float32Array;
  /** Tree canopy height 0..1, 0 = none (length = cells). */
  tree: Float32Array;

  /** Agent grid-space X [0,grid) (length = maxAgents). */
  ax: Float32Array;
  /** Agent grid-space Z [0,grid). */
  az: Float32Array;
  /** Agent world-space surface height. */
  ay: Float32Array;
  /** Agent heading in radians. */
  ah: Float32Array;
  /** Agent energy. */
  ae: Float32Array;
  /** Agent kind: 0 dead, 1 grazer, 2 predator. */
  ak: Uint8Array;

  step(): void;
  /** Restart the living layers on the current island. */
  reseed(): void;
  /** Generate a fresh island and repopulate it. */
  regenerate(): void;

  generation(): number;
  grazers(): number;
  predators(): number;
  trees(): number;
  grassCover(): number;
}

type RawExports = {
  memory: WebAssembly.Memory;
  init(seed: number): void;
  reseed(seed: number): void;
  regenerate(seed: number): void;
  step(): void;
  gridDim(): number;
  cellCount(): number;
  maxAgents(): number;
  seaLevel(): number;
  heightScale(): number;
  heightPtr(): number;
  grassPtr(): number;
  treePtr(): number;
  agentXPtr(): number;
  agentZPtr(): number;
  agentYPtr(): number;
  agentHeadingPtr(): number;
  agentEnergyPtr(): number;
  agentKindPtr(): number;
  generation(): number;
  grazers(): number;
  predators(): number;
  trees(): number;
  grassCover(): number;
};

const rngSeed = () => (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;

async function loadEco(): Promise<EcoAPI> {
  const url = `${import.meta.env.BASE_URL}sim.wasm`;
  const bytes = await fetch(url).then((r) => r.arrayBuffer());
  const { instance } = await WebAssembly.instantiate(bytes, {
    env: {
      abort() {
        throw new Error('WASM abort');
      },
    },
  });
  const ex = instance.exports as unknown as RawExports;

  // All allocation happens inside init(), so the memory buffer never grows
  // afterwards and the views created below remain valid for the app's lifetime.
  ex.init(rngSeed());

  const grid = ex.gridDim();
  const cells = ex.cellCount();
  const maxAgents = ex.maxAgents();
  const buf = ex.memory.buffer;

  return {
    grid,
    cells,
    maxAgents,
    sea: ex.seaLevel(),
    heightScale: ex.heightScale(),

    height: new Float32Array(buf, ex.heightPtr(), cells),
    grass: new Float32Array(buf, ex.grassPtr(), cells),
    tree: new Float32Array(buf, ex.treePtr(), cells),

    ax: new Float32Array(buf, ex.agentXPtr(), maxAgents),
    az: new Float32Array(buf, ex.agentZPtr(), maxAgents),
    ay: new Float32Array(buf, ex.agentYPtr(), maxAgents),
    ah: new Float32Array(buf, ex.agentHeadingPtr(), maxAgents),
    ae: new Float32Array(buf, ex.agentEnergyPtr(), maxAgents),
    ak: new Uint8Array(buf, ex.agentKindPtr(), maxAgents),

    step: () => ex.step(),
    reseed: () => ex.reseed(rngSeed()),
    regenerate: () => ex.regenerate(rngSeed()),

    generation: () => ex.generation() >>> 0,
    grazers: () => ex.grazers(),
    predators: () => ex.predators(),
    trees: () => ex.trees(),
    grassCover: () => ex.grassCover(),
  };
}

// Loads the WASM ecosystem once and returns its API (null until ready).
export function useEcosystem(): EcoAPI | null {
  const [api, setApi] = useState<EcoAPI | null>(null);

  useEffect(() => {
    let alive = true;
    loadEco()
      .then((a) => {
        if (alive) setApi(a);
      })
      .catch((err) => console.error('Failed to load ecosystem sim.wasm', err));
    return () => {
      alive = false;
    };
  }, []);

  return api;
}

export default useEcosystem;
