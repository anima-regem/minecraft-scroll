import { useMemo } from 'react';
import { Block } from './Block';
import { InstancedBlocks, BlockData } from './InstancedBlocks';
import { DIAMOND_POS, LANTERN_POSITIONS, MAIN_ISLAND, ISLET, type Vec3 } from '../world';

// Deterministic pseudo-random generator so the world is stable across re-renders.
function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate one rounded floating island with grassy top, sandy shores,
// tapered underside, water pools and trees.
function generateIsland(offset: Vec3, size: number, seed: number): BlockData[] {
  const result: BlockData[] = [];
  const rand = mulberry32(seed);

  const heightAt = (x: number, z: number) => {
    const dist = Math.sqrt(x * x + z * z);
    const base =
      Math.sin((x + seed) * 0.35) * 1.8 +
      Math.cos((z + seed) * 0.35) * 1.8 +
      Math.sin((x + z) * 0.2) * 1.2;
    return Math.floor(base + 3 - dist * 0.15);
  };

  for (let x = -size; x <= size; x++) {
    for (let z = -size; z <= size; z++) {
      const dist = Math.sqrt(x * x + z * z);
      if (dist > size) continue; // round the edges

      const height = heightAt(x, z);
      const worldX = x + offset[0];
      const worldZ = z + offset[2];
      const bottom = -3 - Math.floor((size - dist) * 0.6);

      for (let y = height; y >= bottom; y--) {
        const worldY = y + offset[1];
        let type = 'stone';
        if (y === height) {
          type = dist > size - 1.5 ? 'sand' : 'grass';
        } else if (y >= height - 2) {
          type = dist > size - 1.5 ? 'sand' : 'dirt';
        } else if (y > bottom) {
          type = 'stone';
        } else {
          type = 'bedrock';
        }
        result.push({ position: [worldX, worldY, worldZ], type });
      }

      if (height <= 1 && dist < size - 2 && rand() > 0.7) {
        result.push({ position: [worldX, height + offset[1], worldZ], type: 'water' });
      }

      if (rand() > 0.9 && height >= 1 && dist < size - 2) {
        const trunkH = 3 + Math.floor(rand() * 2);
        for (let i = 1; i <= trunkH; i++) {
          result.push({ position: [worldX, height + i + offset[1], worldZ], type: 'wood' });
        }
        for (let lx = -2; lx <= 2; lx++) {
          for (let lz = -2; lz <= 2; lz++) {
            for (let ly = trunkH - 1; ly <= trunkH + 1; ly++) {
              const r = Math.abs(lx) + Math.abs(lz) + Math.abs(ly - trunkH);
              if (r < 4 && (lx !== 0 || lz !== 0 || ly !== trunkH)) {
                result.push({
                  position: [worldX + lx, height + ly + offset[1], worldZ + lz],
                  type: 'leaves',
                });
              }
            }
          }
        }
      }
    }
  }
  return result;
}

export function Terrain() {
  const blocks = useMemo(() => {
    const result: BlockData[] = [];
    result.push(...generateIsland(MAIN_ISLAND.offset, MAIN_ISLAND.size, MAIN_ISLAND.seed));
    result.push(...generateIsland(ISLET.offset, ISLET.size, ISLET.seed));

    // Lantern posts: a short wood pole topped with a glowing glowstone block.
    for (const [lx, ly, lz] of LANTERN_POSITIONS) {
      result.push({ position: [lx, ly, lz], type: 'glowstone' });
      result.push({ position: [lx, ly - 1, lz], type: 'wood' });
      result.push({ position: [lx, ly - 2, lz], type: 'wood' });
    }

    return result;
  }, []);

  return (
    <group>
      <InstancedBlocks blocks={blocks} />
      {/* Diamond stays a separate animated mesh for its glow + float. */}
      <Block position={DIAMOND_POS} type="diamond" animated highlight />
    </group>
  );
}

export default Terrain;
