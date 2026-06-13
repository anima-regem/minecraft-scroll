import { useEffect, useState } from 'react';

// Typed, ergonomic facade over the AssemblyScript CA module.
export interface SimAPI {
  dim: number;
  n: number;
  /** Live cell buffer (0/1), a view straight into WASM linear memory. */
  cells: Uint8Array;
  /** Per-cell age (ticks alive, 0..255), a view into WASM memory. */
  age: Uint8Array;
  step(): void;
  reseed(density?: number): void;
  mutate(): void;
  population(): number;
  generation(): number;
  birthMask(): number;
  surviveMask(): number;
  mutationCount(): number;
}

type RawExports = {
  memory: WebAssembly.Memory;
  init(seed: number): void;
  reseed(seed: number, density: number): void;
  step(): void;
  mutateRules(seed: number): void;
  dim(): number;
  cellsPtr(): number;
  agePtr(): number;
  population(): number;
  generation(): number;
  birthMask(): number;
  surviveMask(): number;
  mutationCount(): number;
};

const rngSeed = () => (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;

async function loadSim(): Promise<SimAPI> {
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

  // Allocate + seed the world. All WASM allocation happens here, so the
  // memory buffer never grows afterwards and the views below stay valid.
  ex.init(rngSeed());

  const dim = ex.dim();
  const n = dim * dim * dim;
  const cells = new Uint8Array(ex.memory.buffer, ex.cellsPtr(), n);
  const age = new Uint8Array(ex.memory.buffer, ex.agePtr(), n);

  return {
    dim,
    n,
    cells,
    age,
    step: () => ex.step(),
    reseed: (density = 18) => ex.reseed(rngSeed(), density),
    mutate: () => ex.mutateRules(rngSeed()),
    population: () => ex.population(),
    generation: () => ex.generation() >>> 0,
    birthMask: () => ex.birthMask() >>> 0,
    surviveMask: () => ex.surviveMask() >>> 0,
    mutationCount: () => ex.mutationCount() >>> 0,
  };
}

// Loads the WASM simulation once and returns its API (null until ready).
export function useWasmSim(): SimAPI | null {
  const [api, setApi] = useState<SimAPI | null>(null);

  useEffect(() => {
    let alive = true;
    loadSim()
      .then((a) => {
        if (alive) setApi(a);
      })
      .catch((err) => console.error('Failed to load sim.wasm', err));
    return () => {
      alive = false;
    };
  }, []);

  return api;
}

export default useWasmSim;
