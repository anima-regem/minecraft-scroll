# Living Island — a WASM ecosystem in the browser

A self-running 3D ecosystem simulated entirely in WebAssembly (AssemblyScript)
and rendered with React Three Fiber. A procedurally generated island grows
grass, sprouts forests, and is roamed by herds of grazers and the predators
that hunt them — a self-balancing food web you can fly through in first person.

## Highlights

- **WASM core** — terrain, grass, trees, and agent behaviour all run in
  `assembly/index.ts`, compiled to a single ~10 KB `sim.wasm`. State lives in
  linear memory and is exposed to JS as zero-copy typed-array views.
- **Self-balancing ecology** — logistic grass growth, tree spread/shade, and a
  predator–prey loop with live carrying-capacity caps keep the world alive
  indefinitely without manual input.
- **Instanced rendering** — terrain is a single displaced mesh with per-vertex
  grass colours; flora and fauna are drawn with instanced meshes (one draw call
  each) and eased between fixed simulation ticks for smooth motion.
- **Explore it** — free-fly first-person camera, plus controls to pause, step,
  reseed life, or generate a brand-new island.

## Controls

`Click` to fly · `WASD` move · mouse look · `Space`/`C` up·down · `Shift` sprint
· `Esc` release · `P` pause · `N` step · `R` reseed life · `G` new island.

## Tech stack

React · TypeScript · Vite · Three.js / React Three Fiber · AssemblyScript → WASM

## Development

```bash
npm install      # install dependencies
npm run asbuild  # compile assembly/index.ts -> public/sim.wasm
npm run dev      # start the Vite dev server
npm run build    # type-check + compile WASM + production build to dist/
```

`npm run build` runs `prebuild` (`asbuild`) automatically, so the WASM module is
always recompiled before bundling.

## Deployment

The project is a static Vite SPA. On Vercel it is detected automatically; the
`vercel.json` pins the framework, build command (`npm run build`), and output
directory (`dist`). Because `assemblyscript` is a dev dependency, the WASM
module is recompiled as part of the Vercel build.
