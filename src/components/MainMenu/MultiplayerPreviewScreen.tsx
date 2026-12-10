import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Users,
  KeyRound,
  Lock,
  Sparkles,
  Mic,
  HeartPulse,
  Trophy,
  Eye,
  Compass,
  Ghost,
  UserPlus,
} from 'lucide-react';
import { createDustShaderMaterial } from '../../game/effects/shaders';
import { getPalaceTextures } from '../../game/environment/proceduralTextures';
import { GhostCharacterMesh, GhostRigRefs } from '../../game/enemies/GhostCharacterMesh';
import { useGameStore } from '../../stores/useGameStore';
import { soundEngine } from '../../game/audio/soundEngine';

class PreviewWebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Graceful fallback if WebGL context is unavailable
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const SurvivorSilhouette: React.FC<{
  position: [number, number, number];
  yaw?: number;
  hasLantern?: boolean;
}> = ({ position, yaw = Math.PI, hasLantern = false }) => {
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      {/* Legs */}
      <mesh position={[-0.1, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.05, 0.84, 8]} />
        <meshStandardMaterial color="#18181c" roughness={0.92} />
      </mesh>
      <mesh position={[0.1, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.05, 0.84, 8]} />
        <meshStandardMaterial color="#18181c" roughness={0.92} />
      </mesh>
      {/* Coat / Torso */}
      <mesh position={[0, 1.12, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.21, 0.68, 10]} />
        <meshStandardMaterial color="#202026" roughness={0.9} />
      </mesh>
      {/* Arms */}
      <mesh position={[-0.24, 1.1, 0.04]} rotation={[0.15, 0, 0.1]}>
        <cylinderGeometry args={[0.045, 0.038, 0.54, 8]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.92} />
      </mesh>
      <mesh position={[0.24, 1.1, 0.12]} rotation={[-0.4, 0, -0.08]}>
        <cylinderGeometry args={[0.045, 0.038, 0.54, 8]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.92} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.135, 12, 12]} />
        <meshStandardMaterial color="#25242a" roughness={0.85} />
      </mesh>
      {/* Subtle warm lantern rim on one survivor */}
      {hasLantern && (
        <group position={[0.28, 1.0, 0.35]}>
          <mesh>
            <cylinderGeometry args={[0.04, 0.05, 0.12, 8]} />
            <meshBasicMaterial color="#ffd79a" />
          </mesh>
          <pointLight color="#ffaa55" intensity={3.4} distance={8} decay={1.8} />
        </group>
      )}
    </group>
  );
};

const MultiplayerCorridorScene: React.FC = () => {
  const ghostRigRef = useRef<GhostRigRefs | null>(null);
  const lampRefs = useRef<Array<THREE.PointLight | null>>([]);
  const dustMat = useMemo(() => createDustShaderMaterial(), []);
  const textures = useMemo(() => getPalaceTextures(), []);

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
    const count = 260;
    const pos = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 8;
      pos[i * 3 + 1] = 0.2 + Math.random() * 3.8;
      pos[i * 3 + 2] = 2 - Math.random() * 28;
      scales[i] = 1.2 + Math.random() * 1.6;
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

    state.camera.position.x = Math.sin(t * 0.22) * 0.45;
    state.camera.position.y = 1.7 + Math.cos(t * 0.3) * 0.06;
    state.camera.position.z = 2.8 - Math.sin(t * 0.16) * 0.8;
    state.camera.lookAt(0.3, 1.45, -14);

    lampRefs.current.forEach((l, idx) => {
      if (l) l.intensity = 3.8 + Math.sin(t * 8 + idx * 1.7) * 0.45;
    });

    if (ghostRigRef.current?.root) {
      ghostRigRef.current.root.position.x = 0.15 + Math.sin(t * 0.5) * 0.35;
      if (ghostRigRef.current.head) {
        ghostRigRef.current.head.rotation.z = Math.sin(t * 1.6) * 0.14;
      }
    }
  });

  const pillarZ = [-2, -6, -10, -14, -18, -22];

  return (
    <group>
      <color attach="background" args={['#14161b']} />
      <fogExp2 attach="fog" args={['#16181e', 0.032]} />
      <ambientLight intensity={0.4} color="#9aa4b2" />
      <hemisphereLight args={['#a9bacf', '#574a3c', 0.82]} />
      <directionalLight position={[5, 10, -4]} color="#c5d6e8" intensity={0.55} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -12]} receiveShadow>
        <planeGeometry args={[9, 36]} />
        <meshStandardMaterial map={floorMap} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -12]}>
        <planeGeometry args={[2.2, 34]} />
        <meshStandardMaterial map={textures.carpetMap} roughness={0.96} />
      </mesh>
      <mesh position={[-4.2, 2.2, -12]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[36, 4.4]} />
        <meshStandardMaterial map={wallMap} roughness={0.94} />
      </mesh>
      <mesh position={[4.2, 2.2, -12]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[36, 4.4]} />
        <meshStandardMaterial map={wallMap} roughness={0.94} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 4.4, -12]}>
        <planeGeometry args={[9, 36]} />
        <meshStandardMaterial map={textures.ceilingMap} roughness={0.95} />
      </mesh>

      {pillarZ.map((z, idx) => (
        <React.Fragment key={z}>
          <mesh position={[-2.9, 2.2, z]}>
            <cylinderGeometry args={[0.26, 0.34, 4.4, 8]} />
            <meshStandardMaterial map={textures.sandstoneMap} roughness={0.92} />
          </mesh>
          <mesh position={[2.9, 2.2, z]}>
            <cylinderGeometry args={[0.26, 0.34, 4.4, 8]} />
            <meshStandardMaterial map={textures.sandstoneMap} roughness={0.92} />
          </mesh>
          <pointLight
            ref={(el) => {
              lampRefs.current[idx] = el;
            }}
            position={[idx % 2 === 0 ? -2.2 : 2.2, 1.6, z]}
            color="#ffaa5c"
            intensity={3.8}
            distance={10}
            decay={1.6}
          />
        </React.Fragment>
      ))}

      {/* Four Survivor Silhouettes Standing Together */}
      <SurvivorSilhouette position={[-1.05, 0, -7.8]} yaw={Math.PI * 0.92} />
      <SurvivorSilhouette position={[-0.25, 0, -8.5]} yaw={Math.PI * 0.98} hasLantern />
      <SurvivorSilhouette position={[0.55, 0, -8.1]} yaw={Math.PI * 1.05} />
      <SurvivorSilhouette position={[1.25, 0, -7.3]} yaw={Math.PI * 1.12} />

      {/* Supernatural Entity Lurking in the Background */}
      <GhostCharacterMesh
        spawnPos={[0.15, 0, -16.5]}
        isChasing={true}
        isStunned={false}
        registerRig={(rig) => {
          ghostRigRef.current = rig;
        }}
      />

      <points geometry={dustGeo} material={dustMat} frustumCulled={false} />
    </group>
  );
};

const UPCOMING_FEATURES = [
  {
    icon: Users,
    title: '2–4 Player Online Co-op Survival',
    desc: 'Enter the cursed palace wings together and coordinate escape routes in real time.',
  },
  {
    icon: Lock,
    title: 'Private Rooms via Invite Codes',
    desc: 'Create private lobbies with shareable invite codes to play exclusively with friends.',
  },
  {
    icon: UserPlus,
    title: 'Play with Friends',
    desc: 'Seamless party formation designed for tense, coordinated horror sessions.',
  },
  {
    icon: Compass,
    title: 'Synchronized Procedural Mazes',
    desc: 'Shared deterministic Kruskal-generated palace layouts, doors, and rooms across all clients.',
  },
  {
    icon: KeyRound,
    title: 'Shared Keys & Inventory',
    desc: 'Coordinate key collection, trade vital lantern cells, and unlock sealed wings together.',
  },
  {
    icon: Sparkles,
    title: 'Cooperative Puzzle Solving',
    desc: 'Multi-step ancient altar and ritual seals requiring synchronized teamwork.',
  },
  {
    icon: Ghost,
    title: 'Multi-Target Ghost AI',
    desc: 'Intelligent A* pursuit adapting dynamically across multiple survivors and noise sources.',
  },
  {
    icon: Mic,
    title: 'Proximity-Based Voice Chat',
    desc: 'Spatialized whispers and voice attenuation—separation in the maze cuts off contact.',
  },
  {
    icon: HeartPulse,
    title: 'Revive Fallen Teammates',
    desc: 'Risk exposure to rescue incapacitated allies before the palace claims them.',
  },
  {
    icon: Trophy,
    title: 'Multiplayer Leaderboards',
    desc: 'Track fastest squad escapes, survival rates, and team route efficiency.',
  },
  {
    icon: Eye,
    title: 'Spectator Mode',
    desc: 'Observe surviving teammates or the stalking entity after falling in the labyrinth.',
  },
];

export const MultiplayerPreviewScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const graphicsPreset = useGameStore((s) => s.graphicsPreset);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-40 overflow-y-auto bg-[#080809] text-[#E5DFD3]"
    >
      {/* 3D Haunted Corridor Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <PreviewWebGLErrorBoundary
          fallback={
            <div className="fixed inset-0 bg-[radial-gradient(circle_at_70%_35%,#2d1b1e_0%,#151518_55%,#080809_100%)]" />
          }
        >
          <Canvas
            camera={{ fov: 60, near: 0.1, far: 60 }}
            dpr={graphicsPreset === 'low' ? [0.75, 1] : [1, 1.5]}
            gl={{
              antialias: graphicsPreset !== 'low',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
          >
            <MultiplayerCorridorScene />
          </Canvas>
        </PreviewWebGLErrorBoundary>
        <div className="absolute inset-0 bg-gradient-to-b from-[#080809]/85 via-[#080809]/65 to-[#080809]/95" />
      </div>

      {/* Foreground Expansion Showcase */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-8 sm:px-10 space-y-10">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4A3B30]/50 pb-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-[0.28em] bg-[#A11220] text-[#E5DFD3] animate-pulse">
              COMING SOON
            </span>
            <span className="text-xs uppercase tracking-[0.25em] text-[#B89B65]">
              Major Expansion · V2.0
            </span>
          </div>

          <button
            onClick={() => {
              soundEngine.playUiConfirm();
              onBack();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#151518]/90 border border-[#4A3B30]/70 text-xs uppercase tracking-widest text-[#E5DFD3] hover:border-[#B89B65] transition"
          >
            <ArrowLeft className="w-4 h-4 text-[#B89B65]" /> Return to Main Menu
          </button>
        </div>

        {/* Hero Branding */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="space-y-4 max-w-3xl"
        >
          <p className="text-xs uppercase tracking-[0.35em] text-[#B89B65]">
            Coming in the next major update
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-[0.22em] text-[#E5DFD3]">
            MULTIPLAYER
          </h1>
          <p className="font-display text-lg sm:text-xl text-[#A11220] tracking-wider">
            The nightmare is better shared.
          </p>
          <p className="text-sm text-[#E5DFD3]/75 tracking-wide">
            Escape together. Survive together. Trust no one.
          </p>

          {/* Promotional Quote */}
          <div className="mt-6 border-l-2 border-[#A11220] bg-[#151518]/75 px-5 py-4 backdrop-blur-sm">
            <p className="font-display text-base sm:text-lg tracking-[0.18em] text-[#E5DFD3] leading-relaxed">
              &ldquo;YOU ESCAPED ALONE.
              <br />
              <span className="text-[#B89B65]">BUT CAN YOU SURVIVE TOGETHER?&rdquo;</span>
            </p>
          </div>
        </motion.div>

        {/* Upcoming Feature Cards */}
        <section className="space-y-4">
          <div className="text-xs uppercase tracking-[0.3em] text-[#B89B65] font-semibold">
            Planned Cooperative Features
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {UPCOMING_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.05 * idx }}
                  className="p-4 bg-[#151518]/80 border-l-2 border-[#B89B65]/50 hover:border-[#A11220] backdrop-blur-sm transition"
                >
                  <div className="flex items-center gap-2.5 text-[#E5DFD3]">
                    <Icon className="w-4 h-4 text-[#A11220] shrink-0" />
                    <h3 className="text-xs font-semibold tracking-wider uppercase">{feat.title}</h3>
                  </div>
                  <p className="mt-2 text-xs text-[#77777D] leading-relaxed">{feat.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Version Roadmap */}
        <section className="grid md:grid-cols-2 gap-4 pt-2 pb-6">
          <div className="p-5 bg-[#151518]/85 border border-[#4A3B30]/60">
            <div className="text-[11px] uppercase tracking-[0.28em] text-[#B89B65] font-semibold">
              Current Version — V1.0
            </div>
            <p className="mt-2 text-xs text-[#E5DFD3]/80 leading-relaxed">
              Single-player survival, procedural maze generation, intelligent ghost AI and Algorithm
              Laboratory.
            </p>
          </div>
          <div className="p-5 bg-[#151518]/85 border border-[#A11220]/60">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.28em] text-[#A11220] font-semibold">
                Planned Next Major Update — V2.0
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#B89B65]">
                In Development
              </span>
            </div>
            <p className="mt-2 text-xs text-[#E5DFD3]/80 leading-relaxed">
              Online multiplayer cooperative survival, private rooms and synchronized game
              environments.
            </p>
          </div>
        </section>
      </div>
    </motion.div>
  );
};
