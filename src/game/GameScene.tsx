import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { EffectComposer, Vignette } from '@react-three/postprocessing';
import { GeneratedMaze } from '../algorithms/types';
import { useGameStore } from '../stores/useGameStore';
import { PalaceArchitecture } from './environment/PalaceArchitecture';
import { FirstPersonPlayer } from './player/FirstPersonPlayer';
import { GhostAI } from './enemies/GhostAI';
import { HorrorDirector } from './effects/HorrorDirector';
import { LoadingOverlay } from '../components/HUD/LoadingOverlay';
import { computeCellLightingZones, LIGHTING_PROFILES } from './lighting/lightingZones';
import { liveRuntime } from './liveState';

/**
 * Smoothly interpolates scene lighting & fog between Zone A (Normally Lit),
 * Zone B (Dimly Lit), and Zone C (High-Darkness) as the player moves.
 */
const DynamicZoneLightingRig: React.FC<{ maze: GeneratedMaze; exposure: number; shadowSize: number; castShadows: boolean }> = ({
  maze,
  exposure,
  shadowSize,
  castShadows,
}) => {
  const { gl } = useThree();
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const dirMoonRef = useRef<THREE.DirectionalLight>(null);
  const dirFillRef = useRef<THREE.DirectionalLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const bgRef = useRef<THREE.Color>(null);

  const zones = useMemo(() => computeCellLightingZones(maze), [maze]);
  const targetFogColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const speed = delta * 2.4;
    const cellIdx = liveRuntime.playerCell;
    const zoneId = zones[cellIdx] ?? 'A';
    const profile = LIGHTING_PROFILES[zoneId];
    const danger = useGameStore.getState().dangerLevel;

    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        profile.ambientIntensity,
        speed
      );
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        profile.hemiIntensity,
        speed
      );
    }
    if (dirMoonRef.current) {
      dirMoonRef.current.intensity = THREE.MathUtils.lerp(
        dirMoonRef.current.intensity,
        profile.dirIntensity,
        speed
      );
    }
    if (dirFillRef.current) {
      dirFillRef.current.intensity = THREE.MathUtils.lerp(
        dirFillRef.current.intensity,
        profile.fillIntensity,
        speed
      );
    }
    if (fogRef.current) {
      fogRef.current.density = THREE.MathUtils.lerp(
        fogRef.current.density,
        profile.fogDensity + danger * 0.01,
        speed
      );
      targetFogColor.set(profile.fogColor);
      fogRef.current.color.lerp(targetFogColor, speed);
      if (bgRef.current) {
        bgRef.current.lerp(targetFogColor, speed);
      }
    }
  });

  const worldCenterX = maze.cols * maze.cellSize * 0.5;
  const worldCenterZ = maze.rows * maze.cellSize * 0.5;

  return (
    <>
      <color ref={bgRef} attach="background" args={['#1a1d22']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#1a1d22', 0.016]} />

      <ambientLight ref={ambientRef} intensity={0.48} color="#a4adb8" />
      <hemisphereLight ref={hemiRef} args={['#b2c4d6', '#695848', 0.9]} />

      <directionalLight
        ref={dirMoonRef}
        position={[worldCenterX + 18, 28, worldCenterZ - 14]}
        color="#c5d6e8"
        intensity={0.7}
        castShadow={castShadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0005}
      />

      <directionalLight
        ref={dirFillRef}
        position={[worldCenterX - 18, 16, worldCenterZ + 18]}
        color="#cbb18e"
        intensity={0.38}
      />
    </>
  );
};

export const GameScene: React.FC = () => {
  const maze = useGameStore((s) => s.maze);
  const graphicsPreset = useGameStore((s) => s.graphicsPreset);
  const dangerLevel = useGameStore((s) => s.dangerLevel);
  const brightness = useGameStore((s) => s.brightness);
  const gamma = useGameStore((s) => s.gamma);
  const contrast = useGameStore((s) => s.contrast);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    setSceneReady(false);
    const id = window.setTimeout(() => setSceneReady(true), 420);
    return () => window.clearTimeout(id);
  }, [maze?.seed]);

  if (!maze) return null;

  // Device pixel ratio limits for smooth mobile 30-60 FPS
  const dpr: [number, number] =
    graphicsPreset === 'low'
      ? [0.7, 0.95]
      : graphicsPreset === 'medium'
        ? [1, 1.2]
        : graphicsPreset === 'high'
          ? [1, 1.5]
          : [1, 2];

  const shadowSize = graphicsPreset === 'ultra' ? 2048 : graphicsPreset === 'high' ? 1024 : 512;

  return (
    <div
      className="fixed inset-0 bg-[#15181d] gameplay-touch-lock"
      style={{
        filter: `brightness(${gamma.toFixed(2)}) contrast(${contrast.toFixed(2)})`,
      }}
    >
      {!sceneReady && <LoadingOverlay />}
      <HorrorDirector />
      <Canvas
        shadows={graphicsPreset !== 'low'}
        dpr={dpr}
        camera={{ fov: 72, near: 0.1, far: 100 }}
        gl={{
          antialias: graphicsPreset !== 'low',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: brightness,
        }}
        onCreated={() => setSceneReady(true)}
      >
        <DynamicZoneLightingRig
          maze={maze}
          exposure={brightness}
          shadowSize={shadowSize}
          castShadows={graphicsPreset !== 'low'}
        />

        <Suspense fallback={null}>
          <Physics gravity={[0, -18, 0]}>
            <PalaceArchitecture maze={maze} />
            <FirstPersonPlayer maze={maze} />
          </Physics>
          <GhostAI maze={maze} />
        </Suspense>

        {/* Reduced post-processing on mobile / low & medium presets */}
        {graphicsPreset !== 'low' && graphicsPreset !== 'medium' && dangerLevel > 0.25 && (
          <EffectComposer multisampling={0}>
            <Vignette eskil={false} offset={0.34} darkness={dangerLevel * 0.42} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
};
