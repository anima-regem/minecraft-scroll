// VOXELSCAPE Ecosystem — a self-balancing living island, simulated in WASM.
//
// One connected island (radial-masked fBm heightmap) ringed by water. Grass
// grows and spreads across the land via logistic growth + diffusion; trees
// sprout where grass is rich, grow, cast shade, and seed their neighbours;
// grazers wander toward grass to feed and breed; predators hunt the grazers.
// A light governor reintroduces life if a population collapses, so the island
// keeps living indefinitely. All state lives in linear memory and is exposed
// to JS as zero-copy typed-array views for ultra-cheap rendering.

const GRID: i32 = 96; // terrain resolution (cells per side)
const CELLS: i32 = GRID * GRID;
const SEA: f32 = 0.34; // sea level in normalized height [0,1]
const HEIGHT_SCALE: f32 = 18.0; // world units for height 0..1
const MAX_AGENTS: i32 = 5200;
const TWO_PI: f32 = 6.2831855;

// ---- Terrain & ecology layers (f32 per cell, row-major idx = z*GRID + x) ----
let heightBuf: usize = 0; // static island heightmap 0..1
let grassBuf: usize = 0; // grass biomass 0..1
let nextGrass: usize = 0; // scratch for grass update
let treeBuf: usize = 0; // tree canopy height 0..1 (0 = none)
let occGrazer: usize = 0; // i32: agent index of a grazer in the cell, else -1
let occPred: usize = 0; // i32: agent index of a predator in the cell, else -1

// ---- Agents (struct of arrays) ----
let aX: usize = 0; // f32 grid-space x [0,GRID)
let aZ: usize = 0; // f32 grid-space z [0,GRID)
let aY: usize = 0; // f32 world-space surface height (for rendering)
let aHeading: usize = 0; // f32 radians
let aEnergy: usize = 0; // f32
let aAge: usize = 0; // f32 ticks alive
let aKind: usize = 0; // u8: 0 dead, 1 grazer, 2 predator

let tick: u32 = 0;
let grazerCount: i32 = 0;
let predCount: i32 = 0;
let treeCount: i32 = 0;
let grassAvg: f32 = 0;
let spawnCursor: i32 = 0;

let rng: u32 = 0x9e3779b9;

function rand(): u32 {
  let x = rng;
  x ^= x << 13;
  x ^= x >> 17;
  x ^= x << 5;
  rng = x;
  return x;
}

// Random f32 in [0,1).
function rndf(): f32 {
  return <f32>(rand() & 0xffffff) / <f32>0x1000000;
}

// ---- Value noise (hash-based fBm) for terrain generation ----
function hash2(x: i32, z: i32): f32 {
  let h = <u32>(x * 374761393 + z * 668265263);
  h = (h ^ (h >> 13)) * 1274126177;
  h = h ^ (h >> 16);
  return <f32>(h & 0xffffff) / <f32>0xffffff;
}

function vnoise(fx: f32, fz: f32): f32 {
  const x0 = <i32>Mathf.floor(fx);
  const z0 = <i32>Mathf.floor(fz);
  const tx = fx - <f32>x0;
  const tz = fz - <f32>z0;
  const sx = tx * tx * (3.0 - 2.0 * tx);
  const sz = tz * tz * (3.0 - 2.0 * tz);
  const v00 = hash2(x0, z0);
  const v10 = hash2(x0 + 1, z0);
  const v01 = hash2(x0, z0 + 1);
  const v11 = hash2(x0 + 1, z0 + 1);
  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sz;
}

function fbm(fx: f32, fz: f32): f32 {
  let sum: f32 = 0;
  let amp: f32 = 0.5;
  let freq: f32 = 1.0;
  for (let o = 0; o < 4; o++) {
    sum += amp * vnoise(fx * freq, fz * freq);
    freq *= 2.0;
    amp *= 0.5;
  }
  return sum;
}

// ---- Cell / sampling helpers ----
function idxOf(gx: i32, gz: i32): i32 {
  return gz * GRID + gx;
}

function clampi(v: i32, lo: i32, hi: i32): i32 {
  return v < lo ? lo : v > hi ? hi : v;
}

function clampf(v: f32, lo: f32, hi: f32): f32 {
  return v < lo ? lo : v > hi ? hi : v;
}

// Bilinear height lookup in grid space; returns normalized height 0..1.
function heightAt(fx: f32, fz: f32): f32 {
  fx = clampf(fx, 0, <f32>(GRID - 1));
  fz = clampf(fz, 0, <f32>(GRID - 1));
  const x0 = <i32>fx;
  const z0 = <i32>fz;
  const x1 = x0 + 1 < GRID ? x0 + 1 : x0;
  const z1 = z0 + 1 < GRID ? z0 + 1 : z0;
  const tx = fx - <f32>x0;
  const tz = fz - <f32>z0;
  const h00 = load<f32>(heightBuf + (<usize>idxOf(x0, z0) << 2));
  const h10 = load<f32>(heightBuf + (<usize>idxOf(x1, z0) << 2));
  const h01 = load<f32>(heightBuf + (<usize>idxOf(x0, z1) << 2));
  const h11 = load<f32>(heightBuf + (<usize>idxOf(x1, z1) << 2));
  const a = h00 + (h10 - h00) * tx;
  const b = h01 + (h11 - h01) * tx;
  return a + (b - a) * tz;
}

function isWater(fx: f32, fz: f32): bool {
  return heightAt(fx, fz) < SEA;
}

// Grass value at a point, or -1 over water (used to repel grazers from the sea).
function grassAt(fx: f32, fz: f32): f32 {
  if (fx < 0 || fx >= <f32>GRID || fz < 0 || fz >= <f32>GRID) return -1.0;
  if (heightAt(fx, fz) < SEA) return -1.0;
  return load<f32>(grassBuf + (<usize>idxOf(<i32>fx, <i32>fz) << 2));
}

// Pick a random land cell index (above the shoreline). Falls back to centre.
function randLand(): i32 {
  for (let t = 0; t < 96; t++) {
    const gi = <i32>(rand() % <u32>CELLS);
    if (load<f32>(heightBuf + (<usize>gi << 2)) > SEA + 0.05) return gi;
  }
  return idxOf(GRID / 2, GRID / 2);
}

// Insert an agent into the first free slot (rotating cursor). Returns success.
function spawnAgent(kind: u8, x: f32, z: f32, energy: f32): bool {
  for (let n = 0; n < MAX_AGENTS; n++) {
    const i = spawnCursor;
    spawnCursor++;
    if (spawnCursor >= MAX_AGENTS) spawnCursor = 0;
    if (load<u8>(aKind + <usize>i) == 0) {
      store<f32>(aX + (<usize>i << 2), x);
      store<f32>(aZ + (<usize>i << 2), z);
      store<f32>(aHeading + (<usize>i << 2), rndf() * TWO_PI);
      store<f32>(aEnergy + (<usize>i << 2), energy);
      store<f32>(aAge + (<usize>i << 2), 0);
      store<f32>(aY + (<usize>i << 2), HEIGHT_SCALE * heightAt(x, z));
      store<u8>(aKind + <usize>i, kind);
      if (kind == 1) grazerCount++;
      else predCount++;
      return true;
    }
  }
  return false;
}

// ---- World generation ----
function generateTerrain(seed: u32): void {
  rng = seed | 1;
  const ox: f32 = <f32>(seed & 0xff) * <f32>0.13;
  const oz: f32 = <f32>((seed >> 8) & 0xff) * <f32>0.17;
  const cx: f32 = <f32>GRID * <f32>0.5;
  const cz: f32 = <f32>GRID * <f32>0.5;
  const maxR: f32 = <f32>GRID * <f32>0.5;
  for (let gz = 0; gz < GRID; gz++) {
    for (let gx = 0; gx < GRID; gx++) {
      const nx = (<f32>gx / <f32>GRID) * <f32>3.5 + ox;
      const nz = (<f32>gz / <f32>GRID) * <f32>3.5 + oz;
      const n = fbm(nx, nz); // ~0..1

      // Radial island mask → a single connected landmass ringed by sea.
      const dx = (<f32>gx - cx) / maxR;
      const dz = (<f32>gz - cz) / maxR;
      const d = Mathf.sqrt(dx * dx + dz * dz);
      let mask: f32 = clampf(<f32>1 - d, 0, 1);
      mask = mask * mask * (<f32>3 - <f32>2 * mask); // smoothstep falloff

      const h: f32 = clampf((n * <f32>0.7 + <f32>0.45) * mask, 0, 1);
      store<f32>(heightBuf + (<usize>idxOf(gx, gz) << 2), h);
    }
  }
}

function seedLife(seed: u32): void {
  rng = (seed ^ 0x5bd1e995) | 1;
  // Grass: a healthy meadow over the land, ready to feed a founding herd.
  for (let i = 0; i < CELLS; i++) {
    const h = load<f32>(heightBuf + (<usize>i << 2));
    const g: f32 = h > SEA ? 0.25 + rndf() * 0.25 : 0.0;
    store<f32>(grassBuf + (<usize>i << 2), g);
    store<f32>(treeBuf + (<usize>i << 2), 0);
  }
  // A scattering of starter trees on the higher ground.
  for (let k = 0; k < 60; k++) {
    const gi = randLand();
    if (load<f32>(heightBuf + (<usize>gi << 2)) > SEA + 0.10) {
      store<f32>(treeBuf + (<usize>gi << 2), 0.2 + rndf() * 0.3);
    }
  }
  // A founding herd of grazers and a few predators.
  for (let i = 0; i < MAX_AGENTS; i++) store<u8>(aKind + <usize>i, 0);
  spawnCursor = 0;
  grazerCount = 0;
  predCount = 0;
  for (let k = 0; k < 140; k++) {
    const gi = randLand();
    spawnAgent(1, <f32>(gi % GRID) + 0.5, <f32>(gi / GRID) + 0.5, 70.0);
  }
  for (let k = 0; k < 5; k++) {
    const gi = randLand();
    spawnAgent(2, <f32>(gi % GRID) + 0.5, <f32>(gi / GRID) + 0.5, 120.0);
  }
}

export function init(seed: u32): void {
  if (seed == 0) seed = 0x1234567;
  rng = seed;

  heightBuf = heap.alloc(<usize>CELLS << 2);
  grassBuf = heap.alloc(<usize>CELLS << 2);
  nextGrass = heap.alloc(<usize>CELLS << 2);
  treeBuf = heap.alloc(<usize>CELLS << 2);
  occGrazer = heap.alloc(<usize>CELLS << 2);
  occPred = heap.alloc(<usize>CELLS << 2);

  aX = heap.alloc(<usize>MAX_AGENTS << 2);
  aZ = heap.alloc(<usize>MAX_AGENTS << 2);
  aY = heap.alloc(<usize>MAX_AGENTS << 2);
  aHeading = heap.alloc(<usize>MAX_AGENTS << 2);
  aEnergy = heap.alloc(<usize>MAX_AGENTS << 2);
  aAge = heap.alloc(<usize>MAX_AGENTS << 2);
  aKind = heap.alloc(<usize>MAX_AGENTS);

  generateTerrain(seed);
  seedLife(seed);
  tick = 0;
  recount();
}

// Restart the living layers (grass/trees/creatures) without regenerating land.
export function reseed(seed: u32): void {
  seedLife(seed);
  tick = 0;
  recount();
}

// Regenerate a brand-new island and repopulate it.
export function regenerate(seed: u32): void {
  if (seed == 0) seed = rand();
  generateTerrain(seed);
  seedLife(seed ^ 0x9e3779b9);
  tick = 0;
  recount();
}

// ---- Tuning constants for the ecology ----
const GRASS_RATE: f32 = 0.03; // logistic regrowth speed
const GRASS_SPREAD: f32 = 0.06; // diffusion toward neighbour average
const TREE_INTERVAL: u32 = 6; // ticks between tree updates
const TREE_GROW: f32 = 0.02;
const TREE_SEED_CHANCE: f32 = 0.06;
const TREE_SPROUT_CHANCE: f32 = 0.002;
const TREE_DEATH_CHANCE: f32 = 0.004;

const GRAZER_META: f32 = 0.35; // energy spent per tick living
const GRAZER_MOVE: f32 = 0.55; // grid cells per tick
const GRAZER_BITE: f32 = 0.4; // max grass eaten per tick
const GRAZER_FOOD: f32 = 80.0; // energy per unit of grass
const GRAZER_REPRO: f32 = 100.0;
const GRAZER_MAXAGE: f32 = 2000.0;
const GRAZER_CAP: i32 = 1000; // soft carrying capacity (breeding stops above)

const PRED_META: f32 = 1.1; // predators starve quickly without prey
const PRED_MOVE: f32 = 0.9;
const PRED_FOOD: f32 = 38.0; // energy gained per grazer eaten
const PRED_REPRO: f32 = 260.0; // needs several kills to breed
const PRED_MAXAGE: f32 = 1200.0;
const PRED_SENSE: i32 = 4; // cells a predator can smell prey
const PRED_CAP: i32 = 200; // soft carrying capacity for predators
const EAT_DIST: f32 = 0.95; // grid distance to make a kill

// ---- Grass: logistic growth + diffusion, shaded by tree canopy ----
function updateGrass(): void {
  let total: f32 = 0;
  for (let gz = 0; gz < GRID; gz++) {
    for (let gx = 0; gx < GRID; gx++) {
      const i = idxOf(gx, gz);
      const h = load<f32>(heightBuf + (<usize>i << 2));
      if (h < SEA) {
        store<f32>(nextGrass + (<usize>i << 2), 0);
        continue;
      }
      let g = load<f32>(grassBuf + (<usize>i << 2));

      // Fertility tapers with altitude; tree canopy shades the ground.
      const alt = (h - SEA) / (1.0 - SEA);
      const fert = clampf(1.0 - alt * 0.55, 0.25, 1.0);
      const shade = load<f32>(treeBuf + (<usize>i << 2));
      const rate = GRASS_RATE * fert * (1.0 - shade * 0.8);
      g += rate * (1.0 - g);

      // Diffusion: blend toward the 4-neighbour average so grass spreads.
      let sum: f32 = 0;
      let cnt: f32 = 0;
      if (gx > 0) {
        sum += load<f32>(grassBuf + (<usize>idxOf(gx - 1, gz) << 2));
        cnt += 1;
      }
      if (gx < GRID - 1) {
        sum += load<f32>(grassBuf + (<usize>idxOf(gx + 1, gz) << 2));
        cnt += 1;
      }
      if (gz > 0) {
        sum += load<f32>(grassBuf + (<usize>idxOf(gx, gz - 1) << 2));
        cnt += 1;
      }
      if (gz < GRID - 1) {
        sum += load<f32>(grassBuf + (<usize>idxOf(gx, gz + 1) << 2));
        cnt += 1;
      }
      if (cnt > 0) g += GRASS_SPREAD * (sum / cnt - g);

      g = clampf(g, 0, 1);
      store<f32>(nextGrass + (<usize>i << 2), g);
      total += g;
    }
  }
  memory.copy(grassBuf, nextGrass, <usize>CELLS << 2);
  grassAvg = total / <f32>CELLS;
}

// ---- Trees: grow with light, shade grass, seed neighbours, die of old age ----
function updateTrees(): void {
  let count = 0;
  for (let gz = 0; gz < GRID; gz++) {
    for (let gx = 0; gx < GRID; gx++) {
      const i = idxOf(gx, gz);
      const h = load<f32>(heightBuf + (<usize>i << 2));
      if (h < SEA + 0.04) {
        store<f32>(treeBuf + (<usize>i << 2), 0);
        continue;
      }
      let t = load<f32>(treeBuf + (<usize>i << 2));
      const g = load<f32>(grassBuf + (<usize>i << 2));

      if (t > 0) {
        if (g > 0.3 && t < 1.0) t += TREE_GROW * g;
        // Mature trees occasionally die (old age / crowding), freeing ground.
        if (t > 0.5 && rndf() < TREE_DEATH_CHANCE) {
          t = 0;
        } else if (t > 0.6 && rndf() < TREE_SEED_CHANCE) {
          // Seed a random neighbour that has grass and no tree yet.
          const nx = gx + (<i32>(rand() % 3) - 1);
          const nz = gz + (<i32>(rand() % 3) - 1);
          if (nx >= 0 && nx < GRID && nz >= 0 && nz < GRID) {
            const ni = idxOf(nx, nz);
            if (
              load<f32>(heightBuf + (<usize>ni << 2)) > SEA + 0.04 &&
              load<f32>(treeBuf + (<usize>ni << 2)) == 0 &&
              load<f32>(grassBuf + (<usize>ni << 2)) > 0.3
            ) {
              store<f32>(treeBuf + (<usize>ni << 2), 0.06);
            }
          }
        }
      } else if (g > 0.6 && rndf() < TREE_SPROUT_CHANCE) {
        t = 0.05; // a fresh sapling on rich ground
      }

      t = clampf(t, 0, 1);
      store<f32>(treeBuf + (<usize>i << 2), t);
      if (t > 0.08) count++;
    }
  }
  treeCount = count;
}

// Rebuild the occupancy grids from current agent positions.
function buildOccupancy(): void {
  for (let i = 0; i < CELLS; i++) {
    store<i32>(occGrazer + (<usize>i << 2), -1);
    store<i32>(occPred + (<usize>i << 2), -1);
  }
  for (let i = 0; i < MAX_AGENTS; i++) {
    const k = load<u8>(aKind + <usize>i);
    if (k == 0) continue;
    const gx = clampi(<i32>load<f32>(aX + (<usize>i << 2)), 0, GRID - 1);
    const gz = clampi(<i32>load<f32>(aZ + (<usize>i << 2)), 0, GRID - 1);
    const ci = idxOf(gx, gz);
    if (k == 1) store<i32>(occGrazer + (<usize>ci << 2), i);
    else store<i32>(occPred + (<usize>ci << 2), i);
  }
}

// Locate the nearest predator within radius; returns its index or -1.
function nearestPredator(gx: i32, gz: i32, radius: i32): i32 {
  for (let r = 1; r <= radius; r++) {
    for (let dz = -r; dz <= r; dz++) {
      const z = gz + dz;
      if (z < 0 || z >= GRID) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (Mathf.abs(<f32>dx) < <f32>r && Mathf.abs(<f32>dz) < <f32>r) continue;
        const x = gx + dx;
        if (x < 0 || x >= GRID) continue;
        const pi = load<i32>(occPred + (<usize>idxOf(x, z) << 2));
        if (pi >= 0) return pi;
      }
    }
  }
  return -1;
}

// Locate the nearest grazer within radius; returns its index or -1.
function nearestGrazer(gx: i32, gz: i32, radius: i32): i32 {
  for (let r = 1; r <= radius; r++) {
    for (let dz = -r; dz <= r; dz++) {
      const z = gz + dz;
      if (z < 0 || z >= GRID) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (Mathf.abs(<f32>dx) < <f32>r && Mathf.abs(<f32>dz) < <f32>r) continue;
        const x = gx + dx;
        if (x < 0 || x >= GRID) continue;
        const gi = load<i32>(occGrazer + (<usize>idxOf(x, z) << 2));
        if (gi >= 0) return gi;
      }
    }
  }
  return -1;
}

function updateGrazer(i: i32): void {
  let x = load<f32>(aX + (<usize>i << 2));
  let z = load<f32>(aZ + (<usize>i << 2));
  let head = load<f32>(aHeading + (<usize>i << 2));
  let e = load<f32>(aEnergy + (<usize>i << 2));
  let age = load<f32>(aAge + (<usize>i << 2)) + 1.0;

  const gx = clampi(<i32>x, 0, GRID - 1);
  const gz = clampi(<i32>z, 0, GRID - 1);

  // Flee a nearby predator, otherwise steer toward the greenest direction.
  const pi = nearestPredator(gx, gz, 3);
  if (pi >= 0) {
    const px = load<f32>(aX + (<usize>pi << 2));
    const pz = load<f32>(aZ + (<usize>pi << 2));
    head = Mathf.atan2(z - pz, x - px) + (rndf() - 0.5) * 0.5;
  } else {
    const hl = head - 0.6;
    const hr = head + 0.6;
    const gAheadS = grassAt(x + Mathf.cos(head) * 2.0, z + Mathf.sin(head) * 2.0);
    const gAheadL = grassAt(x + Mathf.cos(hl) * 2.0, z + Mathf.sin(hl) * 2.0);
    const gAheadR = grassAt(x + Mathf.cos(hr) * 2.0, z + Mathf.sin(hr) * 2.0);
    let best = head;
    if (gAheadL > gAheadS && gAheadL >= gAheadR) best = hl;
    else if (gAheadR > gAheadS && gAheadR > gAheadL) best = hr;
    head = best + (rndf() - 0.5) * 0.5;
  }

  // Attempt to move; if the step would enter the sea, turn back instead.
  const nx = x + Mathf.cos(head) * GRAZER_MOVE;
  const nz = z + Mathf.sin(head) * GRAZER_MOVE;
  if (isWater(nx, nz) || nx < 0 || nx >= <f32>GRID || nz < 0 || nz >= <f32>GRID) {
    head += 3.14159 + (rndf() - 0.5) * 0.8;
  } else {
    x = nx;
    z = nz;
    e -= GRAZER_MOVE * 0.25;
  }

  // Graze the current cell.
  const ci = idxOf(clampi(<i32>x, 0, GRID - 1), clampi(<i32>z, 0, GRID - 1));
  let g = load<f32>(grassBuf + (<usize>ci << 2));
  const bite = g < GRAZER_BITE ? g : GRAZER_BITE;
  g -= bite;
  store<f32>(grassBuf + (<usize>ci << 2), g);
  e += bite * GRAZER_FOOD;
  e -= GRAZER_META;

  // Reproduce when well-fed (bounded by the herd's carrying capacity).
  if (e > GRAZER_REPRO && grazerCount < GRAZER_CAP) {
    if (spawnAgent(1, x, z, e * 0.45)) e *= 0.5;
  }

  // Die of starvation or old age.
  if (e <= 0 || age > GRAZER_MAXAGE) {
    store<u8>(aKind + <usize>i, 0);
    grazerCount--;
    return;
  }

  store<f32>(aX + (<usize>i << 2), x);
  store<f32>(aZ + (<usize>i << 2), z);
  store<f32>(aHeading + (<usize>i << 2), head);
  store<f32>(aEnergy + (<usize>i << 2), e);
  store<f32>(aAge + (<usize>i << 2), age);
  store<f32>(aY + (<usize>i << 2), HEIGHT_SCALE * heightAt(x, z));
}

function updatePredator(i: i32): void {
  let x = load<f32>(aX + (<usize>i << 2));
  let z = load<f32>(aZ + (<usize>i << 2));
  let head = load<f32>(aHeading + (<usize>i << 2));
  let e = load<f32>(aEnergy + (<usize>i << 2));
  let age = load<f32>(aAge + (<usize>i << 2)) + 1.0;

  const gx = clampi(<i32>x, 0, GRID - 1);
  const gz = clampi(<i32>z, 0, GRID - 1);

  // Hunt the nearest grazer; if one is close enough, make the kill.
  let prey = nearestGrazer(gx, gz, PRED_SENSE);
  if (prey >= 0 && load<u8>(aKind + <usize>prey) != 1) prey = -1; // already eaten this tick
  if (prey >= 0) {
    const tx = load<f32>(aX + (<usize>prey << 2));
    const tz = load<f32>(aZ + (<usize>prey << 2));
    head = Mathf.atan2(tz - z, tx - x) + (rndf() - 0.5) * 0.25;
    const ddx = tx - x;
    const ddz = tz - z;
    if (Mathf.sqrt(ddx * ddx + ddz * ddz) < EAT_DIST) {
      store<u8>(aKind + <usize>prey, 0); // grazer eaten
      grazerCount--;
      e += PRED_FOOD;
    }
  } else {
    head += (rndf() - 0.5) * 0.6; // wander
  }

  const nx = x + Mathf.cos(head) * PRED_MOVE;
  const nz = z + Mathf.sin(head) * PRED_MOVE;
  if (isWater(nx, nz) || nx < 0 || nx >= <f32>GRID || nz < 0 || nz >= <f32>GRID) {
    head += 3.14159 + (rndf() - 0.5) * 0.8;
  } else {
    x = nx;
    z = nz;
  }

  e -= PRED_META;

  if (e > PRED_REPRO && predCount < PRED_CAP) {
    if (spawnAgent(2, x, z, e * 0.45)) e *= 0.5;
  }

  if (e <= 0 || age > PRED_MAXAGE) {
    store<u8>(aKind + <usize>i, 0);
    predCount--;
    return;
  }

  store<f32>(aX + (<usize>i << 2), x);
  store<f32>(aZ + (<usize>i << 2), z);
  store<f32>(aHeading + (<usize>i << 2), head);
  store<f32>(aEnergy + (<usize>i << 2), e);
  store<f32>(aAge + (<usize>i << 2), age);
  store<f32>(aY + (<usize>i << 2), HEIGHT_SCALE * heightAt(x, z));
}

// Tally living populations (also keeps the render side honest).
function recount(): void {
  let g = 0;
  let p = 0;
  for (let i = 0; i < MAX_AGENTS; i++) {
    const k = load<u8>(aKind + <usize>i);
    if (k == 1) g++;
    else if (k == 2) p++;
  }
  grazerCount = g;
  predCount = p;
}

// Self-balance: gently reintroduce life so the island never goes barren.
function govern(): void {
  if (grazerCount == 0) {
    for (let k = 0; k < 8; k++) {
      const gi = randLand();
      spawnAgent(1, <f32>(gi % GRID) + 0.5, <f32>(gi / GRID) + 0.5, 70.0);
    }
  } else if (grazerCount < 6 && (tick % 40) == 0) {
    const gi = randLand();
    spawnAgent(1, <f32>(gi % GRID) + 0.5, <f32>(gi / GRID) + 0.5, 70.0);
  }

  if (predCount == 0 && grazerCount > 80 && (tick % 150) == 0) {
    for (let k = 0; k < 3; k++) {
      const gi = randLand();
      spawnAgent(2, <f32>(gi % GRID) + 0.5, <f32>(gi / GRID) + 0.5, 120.0);
    }
  }
}

// Advance the ecosystem by one tick.
export function step(): void {
  updateGrass();
  if ((tick % TREE_INTERVAL) == 0) updateTrees();

  buildOccupancy();
  for (let i = 0; i < MAX_AGENTS; i++) {
    const k = load<u8>(aKind + <usize>i);
    if (k == 1) updateGrazer(i);
    else if (k == 2) updatePredator(i);
  }

  govern();
  // Periodic authoritative resync guards against any counter drift.
  if ((tick & 255) == 0) recount();
  tick += 1;
}

// ---- Read-only accessors / memory pointers for the JS host ----
export function gridDim(): i32 {
  return GRID;
}
export function cellCount(): i32 {
  return CELLS;
}
export function maxAgents(): i32 {
  return MAX_AGENTS;
}
export function seaLevel(): f32 {
  return SEA;
}
export function heightScale(): f32 {
  return HEIGHT_SCALE;
}

export function heightPtr(): usize {
  return heightBuf;
}
export function grassPtr(): usize {
  return grassBuf;
}
export function treePtr(): usize {
  return treeBuf;
}
export function agentXPtr(): usize {
  return aX;
}
export function agentZPtr(): usize {
  return aZ;
}
export function agentYPtr(): usize {
  return aY;
}
export function agentHeadingPtr(): usize {
  return aHeading;
}
export function agentEnergyPtr(): usize {
  return aEnergy;
}
export function agentKindPtr(): usize {
  return aKind;
}

export function generation(): u32 {
  return tick;
}
export function grazers(): i32 {
  return grazerCount;
}
export function predators(): i32 {
  return predCount;
}
export function trees(): i32 {
  return treeCount;
}
export function grassCover(): f32 {
  return grassAvg;
}
