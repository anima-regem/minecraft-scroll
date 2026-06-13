// Imperative control channel between the HUD/Playground and the renderers.
export interface SimControl {
  paused: boolean;
  tps: number; // simulation ticks per second
  stepOnce: boolean; // set true to advance exactly one tick while paused
  dirty: boolean; // set true to force an instance rebuild (after reseed)
  terrainDirty: boolean; // set true to rebuild the terrain mesh (after regenerate)
}
