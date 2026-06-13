// Shared world constants so terrain geometry and scene lighting stay aligned.

export type Vec3 = [number, number, number];

// Imperative day/night state, updated every frame and read by scene children.
export interface Env {
  night: number; // 0 = full day, 1 = deep night
  daylight: number; // 0..1 sun above horizon
}

// The floating diamond the camera pushes into at the finale.
export const DIAMOND_POS: Vec3 = [3, 9.5, 2];

// Lantern (glowstone) positions. Each gets a matching point light at night.
export const LANTERN_POSITIONS: Vec3[] = [
  [5.5, 7.5, -3.5],
  [-4.5, 7, 4.5],
  [-6, 8, -5],
  [2.5, 6.5, 6],
];

// Main island + a smaller satellite islet.
export const MAIN_ISLAND = { offset: [0, 0, 0] as Vec3, size: 8, seed: 12345 };
export const ISLET = { offset: [16, -3, -10] as Vec3, size: 4, seed: 777 };
