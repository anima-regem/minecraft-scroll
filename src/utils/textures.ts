import * as THREE from 'three';

const textureSize = 64;

function createPixelTexture(
  baseColor: string,
  noiseAmount: number = 0.1,
  pattern?: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = textureSize;
  canvas.height = textureSize;
  const ctx = canvas.getContext('2d')!;

  const base = new THREE.Color(baseColor);
  
  // Fill with base color
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, textureSize, textureSize);

  // Add pixel noise
  for (let i = 0; i < textureSize; i += 4) {
    for (let j = 0; j < textureSize; j += 4) {
      const noise = (Math.random() - 0.5) * noiseAmount;
      const r = Math.max(0, Math.min(255, (base.r + noise) * 255));
      const g = Math.max(0, Math.min(255, (base.g + noise) * 255));
      const b = Math.max(0, Math.min(255, (base.b + noise) * 255));
      ctx.fillStyle = `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
      ctx.fillRect(i, j, 4, 4);
    }
  }

  // Apply pattern if provided
  if (pattern) {
    pattern(ctx, textureSize);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Grass top - green with noise
export const grassTopTexture = createPixelTexture('#4a8c36', 0.15, (ctx, size) => {
  // Add some grass blades
  ctx.fillStyle = '#5ba347';
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, 4, 8);
  }
});

// Dirt - brown
export const dirtTexture = createPixelTexture('#8b6f47', 0.2);

// Stone - gray with darker spots
export const stoneTexture = createPixelTexture('#7a7a7a', 0.15, (ctx, size) => {
  ctx.fillStyle = '#5a5a5a';
  for (let i = 0; i < 15; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, 8, 8);
  }
});

// Wood - brown with vertical stripes
export const woodTexture = createPixelTexture('#6b4e3d', 0.1, (ctx, size) => {
  ctx.fillStyle = '#5a3f30';
  for (let i = 0; i < size; i += 16) {
    ctx.fillRect(i, 0, 4, size);
  }
});

// Leaves - dark green noisy
export const leavesTexture = createPixelTexture('#2d5016', 0.25);

// Diamond ore - stone with cyan specks
export const diamondTexture = createPixelTexture('#7a7a7a', 0.15, (ctx, size) => {
  ctx.fillStyle = '#00ffff';
  for (let i = 0; i < 8; i++) {
    const x = Math.random() * (size - 8);
    const y = Math.random() * (size - 8);
    ctx.fillRect(x, y, 6, 6);
    ctx.fillRect(x + 2, y - 2, 4, 4);
  }
});

// Bedrock - dark gray
export const bedrockTexture = createPixelTexture('#2a2a2a', 0.1);

// Sand - tan
export const sandTexture = createPixelTexture('#dbd3a4', 0.15);

// Glowstone - warm glowing speckles
export const glowstoneTexture = createPixelTexture('#e8b15a', 0.18, (ctx, size) => {
  ctx.fillStyle = '#fff1b8';
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * (size - 6);
    const y = Math.random() * (size - 6);
    ctx.fillRect(x, y, 6, 6);
  }
});

// Water - blue translucent
export const waterTexture = createPixelTexture('#3d7ea0', 0.1);

// Grass side - dirt with grass overlay on top
export const grassSideTexture = createPixelTexture('#8b6f47', 0.2, (ctx, size) => {
  // Add grass overlay on top
  ctx.fillStyle = '#4a8c36';
  for (let i = 0; i < size; i += 4) {
    const height = 8 + Math.random() * 16;
    ctx.fillRect(i, 0, 4, height);
  }
  // Add dirt below
  for (let i = 0; i < size; i += 4) {
    for (let j = 24; j < size; j += 4) {
      const noise = Math.random() * 0.1;
      const color = `rgb(${139 + noise * 50}, ${111 + noise * 30}, ${71 + noise * 20})`;
      ctx.fillStyle = color;
      ctx.fillRect(i, j, 4, 4);
    }
  }
});

// Get material by block type
export function getBlockMaterial(type: string): THREE.MeshStandardMaterial {
  const materials: Record<string, THREE.MeshStandardMaterial> = {
    grass: new THREE.MeshStandardMaterial({
      map: grassTopTexture,
      roughness: 0.8,
    }),
    dirt: new THREE.MeshStandardMaterial({
      map: dirtTexture,
      roughness: 0.9,
    }),
    stone: new THREE.MeshStandardMaterial({
      map: stoneTexture,
      roughness: 0.7,
    }),
    wood: new THREE.MeshStandardMaterial({
      map: woodTexture,
      roughness: 0.8,
    }),
    leaves: new THREE.MeshStandardMaterial({
      map: leavesTexture,
      roughness: 0.9,
      transparent: true,
    }),
    diamond: new THREE.MeshStandardMaterial({
      map: diamondTexture,
      roughness: 0.4,
      metalness: 0.3,
      emissive: new THREE.Color(0x004444),
      emissiveIntensity: 0.2,
    }),
    bedrock: new THREE.MeshStandardMaterial({
      map: bedrockTexture,
      roughness: 1,
    }),
    sand: new THREE.MeshStandardMaterial({
      map: sandTexture,
      roughness: 0.9,
    }),
    water: new THREE.MeshStandardMaterial({
      map: waterTexture,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: 0.8,
    }),
    glowstone: new THREE.MeshStandardMaterial({
      map: glowstoneTexture,
      roughness: 0.6,
      emissive: new THREE.Color(0xffb24d),
      emissiveMap: glowstoneTexture,
      emissiveIntensity: 1.2,
    }),
    grassSide: new THREE.MeshStandardMaterial({
      map: grassSideTexture,
      roughness: 0.8,
    }),
  };

  return materials[type] || materials.stone;
}

// Multi-material for grass block (different textures on each face)
export function getGrassBlockMaterials(): THREE.MeshStandardMaterial[] {
  return [
    getBlockMaterial('grassSide'), // right
    getBlockMaterial('grassSide'), // left
    getBlockMaterial('grass'),     // top
    getBlockMaterial('dirt'),      // bottom
    getBlockMaterial('grassSide'), // front
    getBlockMaterial('grassSide'), // back
  ];
}
