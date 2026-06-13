import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EcoAPI } from '../../wasm/useEcosystem';
import type { SimControl } from './types';

interface EcoTerrainProps {
  eco: EcoAPI;
  control: MutableRefObject<SimControl>;
}

// Biome palette, blended per-vertex from height + grass biomass.
const SAND = new THREE.Color(0xcdbd8a);
const DRY = new THREE.Color(0x8a955a); // sparse / dry grass
const LUSH = new THREE.Color(0x3f8f3a); // rich meadow
const ROCK = new THREE.Color(0x6f6a60);
const SNOW = new THREE.Color(0xeef2f6);

const tmp = new THREE.Color();
const a = new THREE.Color();
const b = new THREE.Color();

// Resolve the colour of a land/sea vertex given normalized height + grass.
function vertexColor(h: number, sea: number, grass: number, out: THREE.Color): void {
  if (h < sea + 0.012) {
    // Beach / shallow seabed.
    out.copy(SAND);
    return;
  }
  const alt = (h - sea) / (1 - sea);
  // Grass colour by biomass (dry → lush).
  a.copy(DRY).lerp(LUSH, Math.min(1, grass * 1.6));
  if (alt > 0.78) {
    // Snowy peaks.
    b.copy(ROCK).lerp(SNOW, Math.min(1, (alt - 0.78) / 0.22));
    out.copy(b);
  } else if (alt > 0.52) {
    // Grass giving way to bare rock on the slopes.
    out.copy(a).lerp(ROCK, (alt - 0.52) / 0.26);
  } else {
    out.copy(a);
  }
}

// The connected island: a single mesh displaced from the WASM heightmap, with
// per-vertex colours that animate as grass grows and is grazed. A translucent
// plane sits at sea level to ring the land with water.
export function EcoTerrain({ eco, control }: EcoTerrainProps) {
  const G = eco.grid;
  const half = G / 2;

  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts = G * G;
    const pos = new Float32Array(verts * 3);
    const col = new Float32Array(verts * 3);
    for (let gz = 0; gz < G; gz++) {
      for (let gx = 0; gx < G; gx++) {
        const i = gz * G + gx;
        pos[i * 3 + 0] = gx - half;
        pos[i * 3 + 1] = eco.heightScale * eco.height[i];
        pos[i * 3 + 2] = gz - half;
      }
    }
    const idx = new Uint32Array((G - 1) * (G - 1) * 6);
    let p = 0;
    for (let gz = 0; gz < G - 1; gz++) {
      for (let gx = 0; gx < G - 1; gx++) {
        const tl = gz * G + gx;
        const tr = tl + 1;
        const bl = (gz + 1) * G + gx;
        const br = bl + 1;
        idx[p++] = tl;
        idx[p++] = bl;
        idx[p++] = tr;
        idx[p++] = tr;
        idx[p++] = bl;
        idx[p++] = br;
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }, [eco, G, half]);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.95,
        metalness: 0.0,
        flatShading: false,
      }),
    []
  );

  // Recompute terrain vertex heights + normals (only after a regenerate).
  const rebuildHeights = () => {
    const pos = geom.attributes.position.array as Float32Array;
    for (let i = 0; i < eco.cells; i++) {
      pos[i * 3 + 1] = eco.heightScale * eco.height[i];
    }
    geom.attributes.position.needsUpdate = true;
    geom.computeVertexNormals();
  };

  // Paint the living grass cover into the vertex colours every frame (cheap).
  const paintGrass = () => {
    const col = geom.attributes.color.array as Float32Array;
    const { height, grass, sea, cells } = eco;
    for (let i = 0; i < cells; i++) {
      vertexColor(height[i], sea, grass[i], tmp);
      col[i * 3 + 0] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    geom.attributes.color.needsUpdate = true;
  };

  const primed = useRef(false);
  useFrame(() => {
    if (!primed.current) {
      primed.current = true;
      paintGrass();
    }
    if (control.current.terrainDirty) {
      control.current.terrainDirty = false;
      rebuildHeights();
    }
    paintGrass();
  });

  const waterY = eco.sea * eco.heightScale;

  return (
    <group>
      <mesh geometry={geom} material={material} receiveShadow castShadow />
      {/* Ocean ring */}
      <mesh rotation-x={-Math.PI / 2} position={[0, waterY, 0]} receiveShadow>
        <planeGeometry args={[G * 1.6, G * 1.6, 1, 1]} />
        <meshStandardMaterial
          color={0x2f6f9f}
          transparent
          opacity={0.74}
          roughness={0.15}
          metalness={0.25}
        />
      </mesh>
      {/* Seabed floor so the world reads as solid from below the waterline */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.5, 0]}>
        <planeGeometry args={[G * 1.6, G * 1.6, 1, 1]} />
        <meshStandardMaterial color={0x16324a} roughness={1} metalness={0} />
      </mesh>
    </group>
  );
}

export default EcoTerrain;
