import { useRef, useMemo, useEffect, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { Terrain } from './Terrain';
import { Clouds } from './Clouds';
import { Particles } from './Particles';
import { DIAMOND_POS, LANTERN_POSITIONS, type Env, type Vec3 } from '../world';

// Day -> sunset -> night -> dawn -> day palette (p in 0..1).
const SKY = [
  { p: 0.0, sky: new THREE.Color(0x8ec9ff), fog: new THREE.Color(0xbfe6ff) },
  { p: 0.25, sky: new THREE.Color(0xff8c42), fog: new THREE.Color(0xffa15a) },
  { p: 0.5, sky: new THREE.Color(0x0a0f2c), fog: new THREE.Color(0x0a0e26) },
  { p: 0.75, sky: new THREE.Color(0xff6f91), fog: new THREE.Color(0xffb27a) },
  { p: 1.0, sky: new THREE.Color(0x8ec9ff), fog: new THREE.Color(0xbfe6ff) },
];

function paletteInto(out: THREE.Color, p: number, key: 'sky' | 'fog') {
  for (let i = 0; i < SKY.length - 1; i++) {
    const a = SKY[i];
    const b = SKY[i + 1];
    if (p >= a.p && p <= b.p) {
      const t = (p - a.p) / (b.p - a.p);
      return out.copy(a[key]).lerp(b[key], t);
    }
  }
  return out.copy(SKY[SKY.length - 1][key]);
}

// Cinematic camera keyframes: wide hero -> orbit -> high night -> low dawn skim -> push to diamond.
interface Key {
  p: number;
  pos: Vec3;
  look: Vec3;
}
const CAM: Key[] = [
  { p: 0.0, pos: [0, 7, 30], look: [0, 4, 0] },
  { p: 0.25, pos: [25, 13, 16], look: [0, 5, 0] },
  { p: 0.5, pos: [-24, 21, -18], look: [0, 6, 0] },
  { p: 0.75, pos: [-10, 4.5, 18], look: [2, 5, 0] },
  { p: 1.0, pos: [6.5, 11, 8.5], look: DIAMOND_POS },
];

const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function sampleCam(p: number, outPos: THREE.Vector3, outLook: THREE.Vector3) {
  let a = CAM[0];
  let b = CAM[1];
  for (let i = 0; i < CAM.length - 1; i++) {
    if (p >= CAM[i].p && p <= CAM[i + 1].p) {
      a = CAM[i];
      b = CAM[i + 1];
      break;
    }
  }
  if (p >= CAM[CAM.length - 1].p) {
    a = CAM[CAM.length - 2];
    b = CAM[CAM.length - 1];
  }
  const t = smoothstep((p - a.p) / (b.p - a.p || 1));
  outPos.set(
    THREE.MathUtils.lerp(a.pos[0], b.pos[0], t),
    THREE.MathUtils.lerp(a.pos[1], b.pos[1], t),
    THREE.MathUtils.lerp(a.pos[2], b.pos[2], t)
  );
  outLook.set(
    THREE.MathUtils.lerp(a.look[0], b.look[0], t),
    THREE.MathUtils.lerp(a.look[1], b.look[1], t),
    THREE.MathUtils.lerp(a.look[2], b.look[2], t)
  );
}

function Scene({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const { scene } = useThree();
  const sunLight = useRef<THREE.DirectionalLight>(null);
  const moonLight = useRef<THREE.DirectionalLight>(null);
  const ambient = useRef<THREE.AmbientLight>(null);
  const sunDisc = useRef<THREE.Group>(null);
  const moonDisc = useRef<THREE.Group>(null);
  const starsGroup = useRef<THREE.Group>(null);
  const sparklesGroup = useRef<THREE.Group>(null);
  const diamondLight = useRef<THREE.PointLight>(null);
  const lanternLights = useRef<(THREE.PointLight | null)[]>([]);

  const envRef = useRef<Env>({ night: 0, daylight: 1 });
  const smooth = useRef(0);

  // Reusable temporaries (avoid per-frame allocations).
  const camPos = useMemo(() => new THREE.Vector3(0, 7, 30), []);
  const camLook = useMemo(() => new THREE.Vector3(0, 4, 0), []);
  const bg = useMemo(() => new THREE.Color(0x8ec9ff), []);
  const sunColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    scene.background = bg;
  }, [scene, bg]);

  useFrame((state, delta) => {
    // Smooth the raw scroll progress for cinematic easing.
    smooth.current += (progressRef.current - smooth.current) * Math.min(delta * 4, 1);
    const p = smooth.current;
    const time = state.clock.elapsedTime;

    // --- Camera path with a touch of idle sway.
    sampleCam(p, camPos, camLook);
    camPos.x += Math.sin(time * 0.25) * 0.25;
    camPos.y += Math.sin(time * 0.4) * 0.15;
    state.camera.position.lerp(camPos, Math.min(delta * 6, 1));
    state.camera.lookAt(camLook);

    // --- Day/night cycle.
    const cycle = Math.cos(p * Math.PI * 2); // 1 day, -1 night
    const daylight = THREE.MathUtils.clamp(cycle, 0, 1);
    const night = THREE.MathUtils.clamp(-cycle, 0, 1);
    envRef.current.daylight = daylight;
    envRef.current.night = night;

    const sx = Math.sin(p * Math.PI * 2) * 45;
    const sy = Math.cos(p * Math.PI * 2) * 45;
    if (sunLight.current) {
      sunLight.current.position.set(sx, Math.max(sy, -10), 18);
      sunLight.current.intensity = daylight * 2.0;
      const horizon = 1 - daylight;
      sunColor.setRGB(1, 1 - horizon * 0.45, 1 - horizon * 0.78);
      sunLight.current.color = sunColor;
    }
    if (sunDisc.current) {
      sunDisc.current.position.set(sx, sy, 18);
      sunDisc.current.visible = sy > -8;
    }
    if (moonLight.current) {
      moonLight.current.position.set(-sx, -sy, -18);
      moonLight.current.intensity = night * 0.7;
    }
    if (moonDisc.current) {
      moonDisc.current.position.set(-sx, -sy, -18);
      moonDisc.current.visible = -sy > -8;
    }
    if (ambient.current) ambient.current.intensity = 0.5 - night * 0.32;

    if (starsGroup.current) starsGroup.current.visible = night > 0.04;
    if (sparklesGroup.current) sparklesGroup.current.visible = night > 0.04;

    for (let i = 0; i < lanternLights.current.length; i++) {
      const l = lanternLights.current[i];
      if (l) l.intensity = night * (1.8 + Math.sin(time * 6 + i) * 0.25);
    }
    if (diamondLight.current) {
      diamondLight.current.intensity = 0.5 + night * 1.4 + Math.sin(time * 3) * 0.3;
    }

    // --- Sky + fog grade.
    paletteInto(bg, p, 'sky');
    if (scene.fog && scene.fog instanceof THREE.Fog) paletteInto(scene.fog.color, p, 'fog');
  });

  return (
    <>
      <fog attach="fog" args={[0xbfe6ff, 30, 95]} />
      <ambientLight ref={ambient} intensity={0.5} />
      <hemisphereLight args={[0xbfd8ff, 0x3a5a2a, 0.45]} />
      <directionalLight
        ref={sunLight}
        position={[30, 45, 18]}
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />
      <directionalLight ref={moonLight} position={[-30, 30, -18]} intensity={0} color={0x9fc0ff} />

      {/* Sun disc + halo */}
      <group ref={sunDisc} position={[0, 45, 18]}>
        <mesh>
          <sphereGeometry args={[3.2, 24, 24]} />
          <meshBasicMaterial color={0xfff2c4} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[5.4, 24, 24]} />
          <meshBasicMaterial
            color={0xffd27a}
            transparent
            opacity={0.25}
            toneMapped={false}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Moon disc + halo */}
      <group ref={moonDisc} position={[0, -45, -18]} visible={false}>
        <mesh>
          <sphereGeometry args={[2.6, 24, 24]} />
          <meshBasicMaterial color={0xcfe0ff} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[4.2, 24, 24]} />
          <meshBasicMaterial
            color={0x9fc0ff}
            transparent
            opacity={0.22}
            toneMapped={false}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      <group ref={starsGroup} visible={false}>
        <Stars radius={140} depth={70} count={5000} factor={4} saturation={0} fade speed={0.4} />
      </group>

      <group ref={sparklesGroup} visible={false}>
        <Sparkles count={70} scale={[34, 20, 34]} position={[0, 9, 0]} size={5} speed={0.35} color={0xfff1b8} opacity={0.9} />
      </group>

      <Clouds />
      <Particles count={150} envRef={envRef} />

      {/* Lantern point lights aligned to the glowstone blocks. */}
      {LANTERN_POSITIONS.map((pos, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            lanternLights.current[i] = el;
          }}
          position={pos}
          color={0xffb24d}
          distance={14}
          decay={2}
          intensity={0}
        />
      ))}

      {/* Diamond beacon. */}
      <pointLight ref={diamondLight} position={DIAMOND_POS} color={0x66f0ff} distance={16} decay={2} intensity={0.6} />

      <Terrain />
    </>
  );
}

export function MinecraftWorld({ progressRef }: { progressRef: MutableRefObject<number> }) {
  return (
    <div className="canvas-root">
      <Canvas
        shadows
        camera={{ position: [0, 7, 30], fov: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        dpr={[1, 2]}
      >
        <Scene progressRef={progressRef} />
      </Canvas>
    </div>
  );
}

export default MinecraftWorld;
