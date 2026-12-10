import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { createDustShaderMaterial } from '../../game/effects/shaders';
import { getPalaceTextures } from '../../game/environment/proceduralTextures';
import { GhostCharacterMesh, GhostRigRefs } from '../../game/enemies/GhostCharacterMesh';
import { useGameStore } from '../../stores/useGameStore';

class WebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Fallback cleanly when WebGL context cannot initialize
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const PalaceMenuScene: React.FC<{ mouseParallax: React.MutableRefObject<{ x: number; y: number }> }> = ({
  mouseParallax,
}) => {
  const lampRefs = useRef<Array<THREE.PointLight | null>>([]);
  const curtainRefs = useRef<Array<THREE.Mesh | null>>([]);
  const ghostRigRef = useRef<GhostRigRefs | null>(null);
  const dustMat = useMemo(() => createDustShaderMaterial(), []);
  const textures = useMemo(() => getPalaceTextures(), []);
  const reduceShake = useGameStore((s) => s.reduceShake);

  const wallMap = useMemo(() => {
    const t = textures.sandstoneMap.clone();
    t.repeat.set(6, 1);
    t.needsUpdate = true;
    return t;
  }, [textures.sandstoneMap]);

  const floorMap = useMemo(() => {
    const t = textures.floorMap.clone();
    t.repeat.set(3, 12);
    t.needsUpdate = true;
    return t;
  }, [textures.floorMap]);

  const dustGeo = useMemo(() => {
    const count = 280;
    const pos = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 7.5;
      pos[i * 3 + 1] = 0.2 + Math.random() * 3.8;
      pos[i * 3 + 2] = 2 - Math.random() * 28;
      scales[i] = 1.2 + Math.random() * 1.8;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      wallMap.dispose();
      floorMap.dispose();
      dustMat.dispose();
      dustGeo.dispose();
    };
  }, [wallMap, floorMap, dustMat, dustGeo]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    dustMat.uniforms.uTime.value = t;

    const motionScale = reduceShake ? 0.15 : 1;
    const targetCamX = (0.75 + Math.sin(t * 0.2) * 0.28 + mouseParallax.current.x * 0.45) * motionScale;
    const targetCamY = 1.65 + (Math.cos(t * 0.25) * 0.06 - mouseParallax.current.y * 0.22) * motionScale;
    const targetCamZ = 3.4 - Math.sin(t * 0.14) * 0.9 * motionScale;

    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetCamX, 0.04);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetCamY, 0.04);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetCamZ, 0.04);
    // Offset lookAt slightly left so the palace hall showcases cleanly on the right side of the screen
    state.camera.lookAt(-0.45, 1.55, -14);

    curtainRefs.current.forEach((mesh, i) => {
      if (mesh) mesh.rotation.z = Math.sin(t * 1.1 + i * 1.5) * 0.06;
    });

    lampRefs.current.forEach((l, idx) => {
      if (l) {
        l.intensity = 4.2 + Math.sin(t * 7.5 + idx * 1.9) * 0.55 + Math.cos(t * 14 + idx) * 0.2;
      }
    });

    if (ghostRigRef.current?.root) {
      ghostRigRef.current.root.position.x = 0.65 + Math.sin(t * 0.45) * 0.25;
      if (ghostRigRef.current.head) {
        ghostRigRef.current.head.rotation.z = Math.sin(t * 1.4) * 0.12;
      }
    }
  });

  const pillarZ = [-2, -6, -10, -14, -18, -22];

  return (
    <group>
      {/* Desaturated Granny-inspired palace atmosphere — clearly visible */}
      <color attach="background" args={['#171a1f']} />
      <fogExp2 attach="fog" args={['#181b20', 0.026]} />
      <ambientLight intensity={0.44} color="#a4adb8" />
      <hemisphereLight args={['#b2c4d6', '#695848', 0.88]} />
      <directionalLight position={[6, 10, -6]} color="#c5d6e8" intensity={0.65} castShadow />

      {/* Worn Floor & Faded Royal Carpet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -12]} receiveShadow>
        <planeGeometry args={[9, 36]} />
        <meshStandardMaterial
          map={floorMap}
          roughnessMap={textures.floorRoughness}
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.015, -12]} receiveShadow>
        <planeGeometry args={[2.1, 34]} />
        <meshStandardMaterial map={textures.carpetMap} roughness={0.96} />
      </mesh>

      {/* Weathered Sandstone Walls & Coffered Timber Ceiling */}
      <mesh position={[-4.2, 2.2, -12]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[36, 4.4]} />
        <meshStandardMaterial
          map={wallMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.06}
          roughness={0.94}
        />
      </mesh>
      <mesh position={[4.2, 2.2, -12]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[36, 4.4]} />
        <meshStandardMaterial
          map={wallMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.06}
          roughness={0.94}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.4, -12]}>
        <planeGeometry args={[9, 36]} />
        <meshStandardMaterial map={textures.ceilingMap} roughness={0.95} />
      </mesh>

      {/* Back Arch Wall with Moonlight Window & Old Wooden Double Door */}
      <mesh position={[0, 2.2, -26]} receiveShadow>
        <planeGeometry args={[9, 4.4]} />
        <meshStandardMaterial map={wallMap} roughness={0.94} />
      </mesh>
      <mesh position={[0.65, 1.35, -25.9]}>
        <boxGeometry args={[1.9, 2.7, 0.14]} />
        <meshStandardMaterial map={textures.woodMap} roughness={0.88} />
      </mesh>
      <mesh position={[0.65, 3.25, -25.88]}>
        <planeGeometry args={[1.5, 0.9]} />
        <meshBasicMaterial color="#758da8" transparent opacity={0.42} />
      </mesh>

      {/* Carved Sandstone Pillars, Decorative Arches, Curtains & Flickering Oil Lamps */}
      {pillarZ.map((z, idx) => (
        <React.Fragment key={z}>
          <mesh position={[-2.9, 2.2, z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.34, 4.4, 8]} />
            <meshStandardMaterial map={textures.sandstoneMap} roughness={0.92} />
          </mesh>
          <mesh position={[2.9, 2.2, z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.34, 4.4, 8]} />
            <meshStandardMaterial map={textures.sandstoneMap} roughness={0.92} />
          </mesh>

          {/* Decorative Palace Arch Overhead every second bay */}
          {idx % 2 === 0 && (
            <mesh position={[0, 3.85, z]}>
              <boxGeometry args={[6.2, 0.55, 0.32]} />
              <meshStandardMaterial color="#6e5e4d" roughness={0.92} />
            </mesh>
          )}

          {/* Flickering Oil Lamps */}
          <group position={[idx % 2 === 0 ? 2.35 : -2.35, 1.38, z]}>
            <mesh position={[0, -0.68, 0]}>
              <cylinderGeometry args={[0.06, 0.14, 1.35, 8]} />
              <meshStandardMaterial map={textures.rustedMetalMap} roughness={0.78} metalness={0.35} />
            </mesh>
            <mesh>
              <coneGeometry args={[0.09, 0.17, 6]} />
              <meshBasicMaterial color="#ffb457" />
            </mesh>
            <pointLight
              ref={(el) => {
                lampRefs.current[idx] = el;
              }}
              color="#ffaa5c"
              intensity={4.2}
              distance={11}
              decay={1.6}
            />
          </group>
        </React.Fragment>
      ))}

      {/* Antique Palace Details: Bookshelf, Wooden Door, Portrait, Table & Torn Curtains */}
      <mesh position={[3.95, 1.25, -8]} rotation={[0, -Math.PI / 2, 0]} castShadow>
        <boxGeometry args={[1.6, 2.5, 0.42]} />
        <meshStandardMaterial map={textures.bookshelfMap} roughness={0.9} />
      </mesh>
      <mesh position={[4.12, 1.35, -13]} rotation={[0, -Math.PI / 2, 0]} castShadow>
        <boxGeometry args={[1.45, 2.65, 0.14]} />
        <meshStandardMaterial map={textures.woodMap} roughness={0.88} />
      </mesh>
      <mesh position={[4.14, 2.15, -5.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.15, 1.45]} />
        <meshStandardMaterial map={textures.portraitMap} roughness={0.85} />
      </mesh>
      <mesh position={[3.55, 0.42, -16.5]} castShadow>
        <boxGeometry args={[0.7, 0.84, 1.2]} />
        <meshStandardMaterial map={textures.woodMap} roughness={0.9} />
      </mesh>
      {[-5, -11, -17].map((cz, i) => (
        <mesh
          key={cz}
          ref={(el) => {
            curtainRefs.current[i] = el;
          }}
          position={[3.65, 2.4, cz]}
          rotation={[0, -Math.PI / 2, 0]}
        >
          <planeGeometry args={[0.9, 2.6]} />
          <meshStandardMaterial
            map={textures.fabricMap}
            transparent
            opacity={0.9}
            roughness={0.96}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Mysterious Humanoid Silhouette in the Distance */}
      <GhostCharacterMesh
        spawnPos={[0.65, 0, -16.8]}
        isChasing={false}
        isStunned={false}
        registerRig={(rig) => {
          ghostRigRef.current = rig;
        }}
      />

      <points geometry={dustGeo} material={dustMat} frustumCulled={false} />
    </group>
  );
};

export const MenuBackground3D: React.FC = () => {
  const graphicsPreset = useGameStore((s) => s.graphicsPreset);
  const mouseParallax = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouseParallax.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseParallax.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const fallbackBackdrop = (
    <div className="fixed inset-0 bg-[radial-gradient(circle_at_70%_40%,#2a241e_0%,#151518_55%,#080809_100%)]" />
  );

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#151518]">
      <WebGLErrorBoundary fallback={fallbackBackdrop}>
        <Canvas
          shadows={graphicsPreset !== 'low'}
          camera={{ fov: 60, near: 0.1, far: 60 }}
          dpr={graphicsPreset === 'low' ? [0.75, 1] : [1, 1.5]}
          gl={{
            antialias: graphicsPreset !== 'low',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
        >
          <PalaceMenuScene mouseParallax={mouseParallax} />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Left-side subtle gradient for menu readability ONLY — keeps right palace showcase clearly visible */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#080809]/92 via-[#080809]/52 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#080809]/80 to-transparent" />
    </div>
  );
};
