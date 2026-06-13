declare namespace __AdaptedExports {
  /** Exported memory */
  export const memory: WebAssembly.Memory;
  /**
   * assembly/index/init
   * @param seed `u32`
   */
  export function init(seed: number): void;
  /**
   * assembly/index/reseed
   * @param seed `u32`
   */
  export function reseed(seed: number): void;
  /**
   * assembly/index/regenerate
   * @param seed `u32`
   */
  export function regenerate(seed: number): void;
  /**
   * assembly/index/step
   */
  export function step(): void;
  /**
   * assembly/index/gridDim
   * @returns `i32`
   */
  export function gridDim(): number;
  /**
   * assembly/index/cellCount
   * @returns `i32`
   */
  export function cellCount(): number;
  /**
   * assembly/index/maxAgents
   * @returns `i32`
   */
  export function maxAgents(): number;
  /**
   * assembly/index/seaLevel
   * @returns `f32`
   */
  export function seaLevel(): number;
  /**
   * assembly/index/heightScale
   * @returns `f32`
   */
  export function heightScale(): number;
  /**
   * assembly/index/heightPtr
   * @returns `usize`
   */
  export function heightPtr(): number;
  /**
   * assembly/index/grassPtr
   * @returns `usize`
   */
  export function grassPtr(): number;
  /**
   * assembly/index/treePtr
   * @returns `usize`
   */
  export function treePtr(): number;
  /**
   * assembly/index/agentXPtr
   * @returns `usize`
   */
  export function agentXPtr(): number;
  /**
   * assembly/index/agentZPtr
   * @returns `usize`
   */
  export function agentZPtr(): number;
  /**
   * assembly/index/agentYPtr
   * @returns `usize`
   */
  export function agentYPtr(): number;
  /**
   * assembly/index/agentHeadingPtr
   * @returns `usize`
   */
  export function agentHeadingPtr(): number;
  /**
   * assembly/index/agentEnergyPtr
   * @returns `usize`
   */
  export function agentEnergyPtr(): number;
  /**
   * assembly/index/agentKindPtr
   * @returns `usize`
   */
  export function agentKindPtr(): number;
  /**
   * assembly/index/generation
   * @returns `u32`
   */
  export function generation(): number;
  /**
   * assembly/index/grazers
   * @returns `i32`
   */
  export function grazers(): number;
  /**
   * assembly/index/predators
   * @returns `i32`
   */
  export function predators(): number;
  /**
   * assembly/index/trees
   * @returns `i32`
   */
  export function trees(): number;
  /**
   * assembly/index/grassCover
   * @returns `f32`
   */
  export function grassCover(): number;
}
/** Instantiates the compiled WebAssembly module with the given imports. */
export declare function instantiate(module: WebAssembly.Module, imports: {
  env: unknown,
}): Promise<typeof __AdaptedExports>;
