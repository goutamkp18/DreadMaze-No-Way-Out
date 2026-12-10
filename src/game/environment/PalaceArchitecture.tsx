import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { Direction, GeneratedMaze, LockedDoorSpec } from '../../algorithms/types';
import { getPalaceTextures } from './proceduralTextures';
import {
  createDustShaderMaterial,
  createMirrorShaderMaterial,
  createVolumetricShaftMaterial,
} from '../effects/shaders';
import { cellToWorld } from '../../utilities/worldCoords';
import { useGameStore } from '../../stores/useGameStore';
import { liveRuntime } from '../liveState';

interface PalaceArchitectureProps {
  maze: GeneratedMaze;
}

const WALL_HEIGHT = 4.2;
const WALL_THICKNESS = 0.36;

type InteriorZone =
  | 'bedroom'
  | 'storage'
  | 'kitchen'
  | 'basement'
  | 'prison'
  | 'temple'
  | 'courtroom'
  | 'library'
  | 'vault'
  | 'courtyard'
  | 'corridor';

interface WallPlacement {
  x: number;
  z: number;
  rotY: number;
}

interface ColliderRun {
  x: number;
  z: number;
  hx: number;
  hz: number;
}

function resolveZone(cellIndex: number, roomType: string): InteriorZone {
  if (roomType === 'darbar') return cellIndex % 2 === 0 ? 'courtroom' : 'library';
  if (roomType === 'bedchamber') return cellIndex % 2 === 0 ? 'bedroom' : 'storage';
  if (roomType === 'temple') return 'temple';
  if (roomType === 'courtyard') return 'courtyard';
  if (roomType === 'vault') return cellIndex % 2 === 0 ? 'vault' : 'prison';
  if (roomType === 'underground') return cellIndex % 2 === 0 ? 'basement' : 'kitchen';
  if (roomType === 'entrance' || roomType === 'exit_hall') return 'courtroom';
  return 'corridor';
}

function buildWallData(maze: GeneratedMaze) {
  const { rows, cols, cellSize, cells } = maze;
  const placements: WallPlacement[] = [];
  const colliderRuns: ColliderRun[] = [];

  for (let r = 0; r <= rows; r++) {
    let runStart = -1;
    for (let c = 0; c <= cols; c++) {
      const hasWall =
        c < cols &&
        (r === 0
          ? cells[c].walls.N
          : r === rows
            ? cells[(rows - 1) * cols + c].walls.S
            : cells[r * cols + c].walls.N);

      if (hasWall) {
        placements.push({ x: (c + 0.5) * cellSize, z: r * cellSize, rotY: 0 });
        if (runStart === -1) runStart = c;
      } else if (runStart !== -1) {
        const lenCols = c - runStart;
        colliderRuns.push({
          x: (runStart + lenCols * 0.5) * cellSize,
          z: r * cellSize,
          hx: (lenCols * cellSize) * 0.5,
          hz: WALL_THICKNESS * 0.5,
        });
        runStart = -1;
      }
    }
  }

  for (let c = 0; c <= cols; c++) {
    let runStart = -1;
    for (let r = 0; r <= rows; r++) {
      const hasWall =
        r < rows &&
        (c === 0
          ? cells[r * cols].walls.W
          : c === cols
            ? cells[r * cols + (cols - 1)].walls.E
            : cells[r * cols + c].walls.W);

      if (hasWall) {
        placements.push({ x: c * cellSize, z: (r + 0.5) * cellSize, rotY: Math.PI * 0.5 });
        if (runStart === -1) runStart = r;
      } else if (runStart !== -1) {
        const lenRows = r - runStart;
        colliderRuns.push({
          x: c * cellSize,
          z: (runStart + lenRows * 0.5) * cellSize,
          hx: WALL_THICKNESS * 0.5,
          hz: (lenRows * cellSize) * 0.5,
        });
        runStart = -1;
      }
    }
  }

  const pillars: Array<{ x: number; z: number }> = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const nWall =
        r > 0 && c < cols && (c === 0 ? cells[(r - 1) * cols].walls.W : cells[(r - 1) * cols + c].walls.W);
      const sWall =
        r < rows && c < cols && (c === 0 ? cells[r * cols].walls.W : cells[r * cols + c].walls.W);
      const wWall =
        c > 0 && r < rows && (r === 0 ? cells[c - 1].walls.N : cells[r * cols + (c - 1)].walls.N);
      const eWall =
        c < cols && r < rows && (r === 0 ? cells[c].walls.N : cells[r * cols + c].walls.N);

      if (nWall || sWall || wWall || eWall) {
        pillars.push({ x: c * cellSize, z: r * cellSize });
      }
    }
  }

  return { placements, colliderRuns, pillars };
}

function getWallMountTransform(
  wp: [number, number, number],
  cellSize: number,
  dir: Direction,
  inset: number
): { pos: [number, number, number]; rotY: number } {
  const offset = cellSize * 0.5 - WALL_THICKNESS * 0.5 - inset;
  if (dir === 'N') return { pos: [wp[0], wp[1], wp[2] - offset], rotY: 0 };
  if (dir === 'S') return { pos: [wp[0], wp[1], wp[2] + offset], rotY: Math.PI };
  if (dir === 'W') return { pos: [wp[0] - offset, wp[1], wp[2]], rotY: Math.PI * 0.5 };
  return { pos: [wp[0] + offset, wp[1], wp[2]], rotY: -Math.PI * 0.5 };
}

const InteractiveDoorMesh: React.FC<{
  door: LockedDoorSpec;
  cols: number;
  cellSize: number;
  woodMap: THREE.Texture;
  rustedMetalMap: THREE.Texture;
}> = ({ door, cols, cellSize, woodMap, rustedMetalMap }) => {
  const pivotRef = useRef<THREE.Group>(null);
  const posA = cellToWorld(door.cellA, cols, cellSize, 0);
  const posB = cellToWorld(door.cellB, cols, cellSize, 0);
  const midX = (posA[0] + posB[0]) * 0.5;
  const midZ = (posA[2] + posB[2]) * 0.5;
  const isHorizontalWall = door.directionFromA === 'N' || door.directionFromA === 'S';
  const doorWidth = cellSize * 0.54;
  const doorHeight = 2.68;

  useFrame((_, delta) => {
    if (!pivotRef.current) return;
    const targetRot = door.isOpen ? Math.PI * 0.48 : 0;
    pivotRef.current.rotation.y = THREE.MathUtils.lerp(
      pivotRef.current.rotation.y,
      targetRot,
      Math.min(1, delta * 6.5)
    );
  });

  return (
    <group position={[midX, 0, midZ]} rotation={[0, isHorizontalWall ? 0 : Math.PI * 0.5, 0]}>
      {/* Weathered Carved Arch Frame */}
      <mesh position={[0, 3.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[cellSize - 0.18, 1.52, 0.42]} />
        <meshStandardMaterial color="#6e5e4d" roughness={0.92} metalness={0.04} />
      </mesh>
      <mesh position={[-cellSize * 0.37, doorHeight * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[cellSize * 0.24, doorHeight, 0.44]} />
        <meshStandardMaterial color="#635344" roughness={0.92} metalness={0.04} />
      </mesh>
      <mesh position={[cellSize * 0.37, doorHeight * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[cellSize * 0.24, doorHeight, 0.44]} />
        <meshStandardMaterial color="#635344" roughness={0.92} metalness={0.04} />
      </mesh>

      {!door.isOpen && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider
            args={[doorWidth * 0.5, doorHeight * 0.5, 0.14]}
            position={[0, doorHeight * 0.5, 0]}
          />
        </RigidBody>
      )}

      {/* Hinged Old Wooden Door Leaf */}
      <group ref={pivotRef} position={[-doorWidth * 0.5, 0, 0]}>
        <mesh position={[doorWidth * 0.5, doorHeight * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[doorWidth, doorHeight, 0.14]} />
          <meshStandardMaterial
            map={woodMap}
            color={door.isLocked ? '#753437' : '#8c6d53'}
            roughness={0.88}
            metalness={0.05}
          />
        </mesh>
        {/* Rusted Hinge Straps */}
        <mesh position={[doorWidth * 0.22, 0.65, 0.08]}>
          <boxGeometry args={[0.42, 0.08, 0.02]} />
          <meshStandardMaterial map={rustedMetalMap} roughness={0.85} metalness={0.35} />
        </mesh>
        <mesh position={[doorWidth * 0.22, 2.0, 0.08]}>
          <boxGeometry args={[0.42, 0.08, 0.02]} />
          <meshStandardMaterial map={rustedMetalMap} roughness={0.85} metalness={0.35} />
        </mesh>
        {/* Brass Ring Handle / Lock Plate */}
        <mesh position={[doorWidth * 0.85, 1.25, 0.09]}>
          <torusGeometry args={[0.08, 0.022, 8, 16]} />
          <meshStandardMaterial
            color={door.isLocked ? '#a11220' : '#b89b65'}
            emissive={door.isLocked ? '#650810' : '#3a2d14'}
            emissiveIntensity={door.isLocked ? 0.85 : 0.25}
            metalness={0.55}
            roughness={0.42}
          />
        </mesh>
      </group>
    </group>
  );
};

export const PalaceArchitecture: React.FC<PalaceArchitectureProps> = ({ maze }) => {
  const graphicsPreset = useGameStore((s) => s.graphicsPreset);
  const collectedKeys = useGameStore((s) => s.collectedKeys);
  const collectedPickups = useGameStore((s) => s.collectedPickups);
  const activeHintPath = useGameStore((s) => s.activeHintPath);
  const lightningFlash = useGameStore((s) => s.lightningFlash);
  const targetedId = useGameStore((s) => s.activeInteractable?.id ?? null);

  const textures = useMemo(() => getPalaceTextures(), []);
  const { placements, colliderRuns, pillars } = useMemo(() => buildWallData(maze), [maze]);

  const wallInstRef = useRef<THREE.InstancedMesh>(null);
  const pillarInstRef = useRef<THREE.InstancedMesh>(null);
  const dangerInstRef = useRef<THREE.InstancedMesh>(null);
  const curtainGroupRef = useRef<THREE.Group>(null);
  const keysGroupRef = useRef<THREE.Group>(null);
  const pooledLampLightsRef = useRef<Array<THREE.PointLight | null>>([]);

  const dustMaterial = useMemo(() => createDustShaderMaterial(), []);
  const mirrorMaterial = useMemo(() => createMirrorShaderMaterial(), []);
  const shaftMaterial = useMemo(() => createVolumetricShaftMaterial(), []);

  useEffect(() => {
    return () => {
      dustMaterial.dispose();
      mirrorMaterial.dispose();
      shaftMaterial.dispose();
    };
  }, [dustMaterial, mirrorMaterial, shaftMaterial]);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (wallInstRef.current) {
      placements.forEach((p, idx) => {
        dummy.position.set(p.x, WALL_HEIGHT * 0.5, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wallInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      wallInstRef.current.count = placements.length;
      wallInstRef.current.instanceMatrix.needsUpdate = true;
      wallInstRef.current.computeBoundingSphere();
    }

    if (pillarInstRef.current) {
      pillars.forEach((p, idx) => {
        dummy.position.set(p.x, WALL_HEIGHT * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pillarInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      pillarInstRef.current.count = pillars.length;
      pillarInstRef.current.instanceMatrix.needsUpdate = true;
      pillarInstRef.current.computeBoundingSphere();
    }

    if (dangerInstRef.current) {
      const dangerCells = maze.cells.filter((c) => c.isDangerZone);
      dangerCells.forEach((c, idx) => {
        const wp = cellToWorld(c.index, maze.cols, maze.cellSize, 0.018);
        dummy.position.set(wp[0], wp[1], wp[2]);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dangerInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      dangerInstRef.current.count = dangerCells.length;
      dangerInstRef.current.instanceMatrix.needsUpdate = true;
      dangerInstRef.current.computeBoundingSphere();
    }
  }, [maze, placements, pillars]);

  const dustGeo = useMemo(() => {
    const count =
      graphicsPreset === 'low' ? 160 : graphicsPreset === 'medium' ? 380 : 750;
    const totalW = maze.cols * maze.cellSize;
    const totalH = maze.rows * maze.cellSize;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = Math.random() * totalW;
      positions[i * 3 + 1] = 0.4 + Math.random() * 3.3;
      positions[i * 3 + 2] = Math.random() * totalH;
      scales[i] = 1.4 + Math.random() * 2.2;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    return geo;
  }, [maze, graphicsPreset]);

  useEffect(() => () => dustGeo.dispose(), [dustGeo]);

  // Build distinctive 11-zone interior furnishing & atmospheric props safely against existing walls
  const propsData = useMemo(() => {
    const lamps: Array<{ id: string; pos: [number, number, number] }> = [];
    const portraits: Array<{ id: string; pos: [number, number, number]; rotY: number }> = [];
    const mirrors: Array<{ id: string; pos: [number, number, number]; rotY: number }> = [];
    const curtains: Array<{ id: string; pos: [number, number, number]; rotY: number }> = [];
    const windows: Array<{ id: string; pos: [number, number, number]; rotY: number }> = [];
    const cobwebs: Array<{ id: string; pos: [number, number, number]; rotY: number }> = [];
    const chandeliers: Array<{ id: string; pos: [number, number, number] }> = [];
    const carpets: Array<{ id: string; pos: [number, number, number] }> = [];

    const zoneFurniture: Array<{
      id: string;
      zone: InteriorZone;
      pos: [number, number, number];
      rotY: number;
    }> = [];

    const hidingSet = new Set(maze.hidingSpots.map((h) => h.cellIndex));

    for (const cell of maze.cells) {
      const wp = cellToWorld(cell.index, maze.cols, maze.cellSize, 0);
      const closedDirs = (['N', 'S', 'E', 'W'] as Direction[]).filter((d) => cell.walls[d]);
      const zone = resolveZone(cell.index, cell.roomType);

      // Lamps in ~28% of cells for warm/cool contrast
      if (cell.hasLamp || cell.index === maze.startCell || cell.index === maze.exitCell) {
        const lampPos: [number, number, number] =
          closedDirs.length > 0
            ? getWallMountTransform(wp, maze.cellSize, closedDirs[0], 0.28).pos
            : [wp[0] + 1.15, 0, wp[2] - 1.15];
        lamps.push({
          id: `lamp-${cell.index}`,
          pos: [lampPos[0], 1.38, lampPos[2]],
        });
      }

      if (cell.hasChandelier) {
        chandeliers.push({ id: `chand-${cell.index}`, pos: [wp[0], WALL_HEIGHT - 0.55, wp[2]] });
      }

      if (zone === 'courtroom') {
        carpets.push({ id: `carpet-${cell.index}`, pos: [wp[0], 0.015, wp[2]] });
      }

      if (closedDirs.length > 0) {
        const wallDir = closedDirs[0];
        if (cell.hasPortrait) {
          const t = getWallMountTransform(wp, maze.cellSize, wallDir, 0.05);
          portraits.push({ id: `portrait-${cell.index}`, pos: [t.pos[0], 2.1, t.pos[2]], rotY: t.rotY });
        } else if (cell.hasMirror) {
          const t = getWallMountTransform(wp, maze.cellSize, wallDir, 0.06);
          mirrors.push({ id: `mirror-${cell.index}`, pos: [t.pos[0], 1.75, t.pos[2]], rotY: t.rotY });
        } else if (cell.index % 7 === 0) {
          // Broken window frames with pale moonlight contrast
          const t = getWallMountTransform(wp, maze.cellSize, wallDir, 0.05);
          windows.push({ id: `win-${cell.index}`, pos: [t.pos[0], 2.25, t.pos[2]], rotY: t.rotY });
        }

        if (cell.hasCurtain) {
          const cDir = closedDirs[closedDirs.length - 1];
          const t = getWallMountTransform(wp, maze.cellSize, cDir, 0.14);
          curtains.push({ id: `curtain-${cell.index}`, pos: [t.pos[0], 2.35, t.pos[2]], rotY: t.rotY });
        }

        // Cobwebs in upper wall corners
        if (cell.index % 4 === 0) {
          const t = getWallMountTransform(wp, maze.cellSize, wallDir, 0.18);
          cobwebs.push({ id: `web-${cell.index}`, pos: [t.pos[0], 3.55, t.pos[2]], rotY: t.rotY });
        }

        // Wall-hugging zone furniture (never blocking doorways or hiding spots!)
        if (!hidingSet.has(cell.index) && cell.index !== maze.startCell && cell.index !== maze.exitCell) {
          if (zone !== 'corridor' || cell.hasFurniture) {
            const fDir = closedDirs[cell.index % closedDirs.length];
            const t = getWallMountTransform(wp, maze.cellSize, fDir, 0.45);
            zoneFurniture.push({
              id: `zf-${cell.index}`,
              zone,
              pos: [t.pos[0], 0, t.pos[2]],
              rotY: t.rotY,
            });
          }
        }
      }
    }

    return {
      lamps,
      portraits,
      mirrors,
      curtains,
      windows,
      cobwebs,
      chandeliers,
      carpets,
      zoneFurniture,
    };
  }, [maze]);

  const pooledLightCount =
    graphicsPreset === 'low' ? 3 : graphicsPreset === 'medium' ? 5 : graphicsPreset === 'high' ? 8 : 10;

  const dangerCellsCount = useMemo(
    () => maze.cells.filter((c) => c.isDangerZone).length,
    [maze]
  );

  // Animate shaders, pooled proximity lamp lights, keys, and curtains
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    dustMaterial.uniforms.uTime.value = t;
    mirrorMaterial.uniforms.uTime.value = t;
    mirrorMaterial.uniforms.uDistortion.value = useGameStore.getState().dangerLevel;
    shaftMaterial.uniforms.uTime.value = t;

    if (curtainGroupRef.current) {
      curtainGroupRef.current.children.forEach((child, idx) => {
        child.rotation.z = Math.sin(t * 1.2 + idx) * 0.06;
      });
    }

    if (keysGroupRef.current) {
      keysGroupRef.current.children.forEach((child, idx) => {
        child.rotation.y = t * 1.5 + idx;
        child.position.y = 1.05 + Math.sin(t * 2.2 + idx) * 0.1;
      });
    }

    // Light pooling: position the closest N point lights onto the nearest oil lamps
    const pPos = liveRuntime.playerPos;
    const lamps = propsData.lamps;
    if (lamps.length > 0 && pooledLampLightsRef.current.length > 0) {
      const nearest = lamps
        .map((l) => ({
          lamp: l,
          d2:
            (l.pos[0] - pPos[0]) * (l.pos[0] - pPos[0]) +
            (l.pos[2] - pPos[2]) * (l.pos[2] - pPos[2]),
        }))
        .sort((a, b) => a.d2 - b.d2);

      for (let i = 0; i < pooledLightCount; i++) {
        const light = pooledLampLightsRef.current[i];
        const entry = nearest[i];
        if (light && entry) {
          light.position.set(entry.lamp.pos[0], entry.lamp.pos[1] + 0.15, entry.lamp.pos[2]);
          light.intensity = 4.2 + Math.sin(t * 7 + i * 2.1) * 0.45;
        }
      }
    }
  });

  const worldWidth = maze.cols * maze.cellSize;
  const worldDepth = maze.rows * maze.cellSize;
  const exitPos = cellToWorld(maze.exitCell, maze.cols, maze.cellSize, 0);
  const allKeysCollected = collectedKeys.length >= maze.keys.length;

  const floorTexture = useMemo(() => {
    const t = textures.floorMap.clone();
    t.repeat.set(maze.cols, maze.rows);
    t.needsUpdate = true;
    return t;
  }, [textures.floorMap, maze.cols, maze.rows]);

  const ceilingTexture = useMemo(() => {
    const t = textures.ceilingMap.clone();
    t.repeat.set(maze.cols, maze.rows);
    t.needsUpdate = true;
    return t;
  }, [textures.ceilingMap, maze.cols, maze.rows]);

  useEffect(() => {
    return () => {
      floorTexture.dispose();
      ceilingTexture.dispose();
    };
  }, [floorTexture, ceilingTexture]);

  return (
    <group>
      {/* Floor & Ceiling Colliders */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[worldWidth * 0.5, 0.25, worldDepth * 0.5]}
          position={[worldWidth * 0.5, -0.25, worldDepth * 0.5]}
        />
        <CuboidCollider
          args={[worldWidth * 0.5, 0.25, worldDepth * 0.5]}
          position={[worldWidth * 0.5, WALL_HEIGHT + 0.25, worldDepth * 0.5]}
        />
      </RigidBody>

      {/* Damaged Weathered Palace Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[worldWidth * 0.5, 0, worldDepth * 0.5]}
        receiveShadow
      >
        <planeGeometry args={[worldWidth, worldDepth]} />
        <meshStandardMaterial
          map={floorTexture}
          bumpMap={textures.floorBump}
          bumpScale={0.05}
          roughnessMap={textures.floorRoughness}
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {/* Weathered Wooden Coffered Ceiling */}
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        position={[worldWidth * 0.5, WALL_HEIGHT, worldDepth * 0.5]}
      >
        <planeGeometry args={[worldWidth, worldDepth]} />
        <meshStandardMaterial map={ceilingTexture} roughness={0.95} metalness={0.02} />
      </mesh>

      {/* Merged Rapier Wall Colliders */}
      <RigidBody type="fixed" colliders={false}>
        {colliderRuns.map((run, idx) => (
          <CuboidCollider
            key={idx}
            args={[run.hx, WALL_HEIGHT * 0.5, run.hz]}
            position={[run.x, WALL_HEIGHT * 0.5, run.z]}
          />
        ))}
      </RigidBody>

      {/* Instanced Dirty Cracked Sandstone Walls */}
      <instancedMesh
        key={`walls-${maze.seed}-${placements.length}`}
        ref={wallInstRef}
        args={[undefined, undefined, placements.length]}
        frustumCulled={false}
        castShadow={graphicsPreset !== 'low'}
        receiveShadow
      >
        <boxGeometry args={[maze.cellSize, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          bumpMap={textures.sandstoneBump}
          bumpScale={0.08}
          roughnessMap={textures.sandstoneRoughness}
          roughness={0.94}
          metalness={0.03}
        />
      </instancedMesh>

      {/* Instanced Decorative Carved Pillars */}
      <instancedMesh
        key={`pillars-${maze.seed}-${pillars.length}`}
        ref={pillarInstRef}
        args={[undefined, undefined, pillars.length]}
        frustumCulled={false}
        castShadow={graphicsPreset === 'high' || graphicsPreset === 'ultra'}
        receiveShadow
      >
        <cylinderGeometry args={[0.26, 0.34, WALL_HEIGHT, 8]} />
        <meshStandardMaterial
          map={textures.sandstoneMap}
          color="#8a7965"
          roughness={0.92}
          metalness={0.04}
        />
      </instancedMesh>

      {/* Cursed Danger Zones (Weighted Dijkstra Graph Tiles) */}
      {dangerCellsCount > 0 && (
        <instancedMesh
          key={`danger-${maze.seed}-${dangerCellsCount}`}
          ref={dangerInstRef}
          args={[undefined, undefined, dangerCellsCount]}
          frustumCulled={false}
        >
          <planeGeometry args={[maze.cellSize * 0.72, maze.cellSize * 0.72]} />
          <meshStandardMaterial
            color="#650810"
            emissive="#3b0509"
            emissiveIntensity={0.3}
            transparent
            opacity={0.55}
            roughness={0.95}
          />
        </instancedMesh>
      )}

      {/* Pooled Warm Oil-Lamp Point Lights */}
      {Array.from({ length: pooledLightCount }).map((_, idx) => (
        <pointLight
          key={`pooled-lamp-${idx}`}
          ref={(el) => {
            pooledLampLightsRef.current[idx] = el;
          }}
          color="#ffaa5c"
          intensity={4.2}
          distance={12}
          decay={1.6}
        />
      ))}

      {/* Interactive Doors */}
      {maze.doors.map((door) => (
        <InteractiveDoorMesh
          key={door.id}
          door={door}
          cols={maze.cols}
          cellSize={maze.cellSize}
          woodMap={textures.woodMap}
          rustedMetalMap={textures.rustedMetalMap}
        />
      ))}

      {/* Traditional Oil Lamps (Diyas) */}
      {propsData.lamps.map((lamp) => (
        <group key={lamp.id} position={lamp.pos}>
          <mesh position={[0, -0.68, 0]}>
            <cylinderGeometry args={[0.07, 0.16, 1.35, 8]} />
            <meshStandardMaterial map={textures.rustedMetalMap} roughness={0.78} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <coneGeometry args={[0.1, 0.19, 6]} />
            <meshBasicMaterial color="#ffb457" />
          </mesh>
        </group>
      ))}

      {/* Hanging Rusted Chandeliers */}
      {propsData.chandeliers.map((ch) => (
        <group key={ch.id} position={ch.pos}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.6, 6]} />
            <meshStandardMaterial map={textures.rustedMetalMap} metalness={0.45} roughness={0.65} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.62, 0.04, 6, 16]} />
            <meshStandardMaterial color="#8f7545" metalness={0.55} roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Royal Courtroom Carpets */}
      {propsData.carpets.map((cp) => (
        <mesh key={cp.id} position={cp.pos} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.2, 3.0]} />
          <meshStandardMaterial map={textures.carpetMap} roughness={0.96} metalness={0} />
        </mesh>
      ))}

      {/* Broken Windows with Pale Moonlight Panes */}
      {propsData.windows.map((w) => (
        <group key={w.id} position={w.pos} rotation={[0, w.rotY, 0]}>
          <mesh>
            <planeGeometry args={[1.25, 1.75]} />
            <meshBasicMaterial color="#758da8" transparent opacity={0.45} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[1.32, 0.08, 0.08]} />
            <meshStandardMaterial map={textures.woodMap} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.08, 1.8, 0.08]} />
            <meshStandardMaterial map={textures.woodMap} roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Royal Portraits */}
      {propsData.portraits.map((p) => (
        <mesh key={p.id} position={p.pos} rotation={[0, p.rotY, 0]}>
          <planeGeometry args={[1.15, 1.45]} />
          <meshStandardMaterial map={textures.portraitMap} roughness={0.85} metalness={0.05} />
        </mesh>
      ))}

      {/* Haunted Antique Mirrors */}
      {propsData.mirrors.map((m) => (
        <group key={m.id} position={m.pos} rotation={[0, m.rotY, 0]}>
          <mesh position={[0, 0, -0.02]}>
            <boxGeometry args={[1.25, 1.9, 0.06]} />
            <meshStandardMaterial color="#7d643c" metalness={0.4} roughness={0.65} />
          </mesh>
          <mesh material={mirrorMaterial}>
            <planeGeometry args={[1.05, 1.7]} />
          </mesh>
        </group>
      ))}

      {/* Cobwebs in Upper Corners */}
      {propsData.cobwebs.map((cw) => (
        <mesh key={cw.id} position={cw.pos} rotation={[0, cw.rotY, 0]}>
          <planeGeometry args={[1.1, 1.1]} />
          <meshBasicMaterial
            map={textures.cobwebMap}
            transparent
            opacity={0.7}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Animated Torn Faded-Olive Curtains */}
      <group ref={curtainGroupRef}>
        {propsData.curtains.map((c) => (
          <mesh key={c.id} position={c.pos} rotation={[0, c.rotY, 0]}>
            <planeGeometry args={[0.85, 2.5]} />
            <meshStandardMaterial
              map={textures.fabricMap}
              side={THREE.DoubleSide}
              transparent
              opacity={0.9}
              roughness={0.96}
            />
          </mesh>
        ))}
      </group>

      {/* Distinctive 11-Zone Interior Furniture & Environmental Details */}
      {propsData.zoneFurniture.map((f) => {
        if (f.zone === 'bedroom') {
          return (
            <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
              <mesh position={[0, 0.32, 0.35]} castShadow receiveShadow>
                <boxGeometry args={[1.4, 0.35, 1.25]} />
                <meshStandardMaterial map={textures.woodMap} roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.52, 0.38]} receiveShadow>
                <boxGeometry args={[1.28, 0.12, 1.15]} />
                <meshStandardMaterial map={textures.fabricMap} roughness={0.96} />
              </mesh>
              <mesh position={[0, 0.9, -0.22]}>
                <boxGeometry args={[1.4, 1.1, 0.1]} />
                <meshStandardMaterial map={textures.woodMap} roughness={0.9} />
              </mesh>
            </group>
          );
        }
        if (f.zone === 'library') {
          return (
            <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
              <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.6, 2.5, 0.42]} />
                <meshStandardMaterial map={textures.bookshelfMap} roughness={0.9} />
              </mesh>
            </group>
          );
        }
        if (f.zone === 'storage' || f.zone === 'vault') {
          return (
            <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
              <mesh position={[-0.3, 0.35, 0.1]} castShadow receiveShadow>
                <boxGeometry args={[0.68, 0.7, 0.68]} />
                <meshStandardMaterial map={textures.woodMap} roughness={0.92} />
              </mesh>
              <mesh position={[0.42, 0.38, 0.1]} castShadow>
                <cylinderGeometry args={[0.26, 0.28, 0.76, 10]} />
                <meshStandardMaterial
                  map={f.zone === 'vault' ? textures.rustedMetalMap : textures.woodMap}
                  roughness={0.88}
                />
              </mesh>
            </group>
          );
        }
        if (f.zone === 'kitchen') {
          return (
            <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
              <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.5, 0.9, 0.55]} />
                <meshStandardMaterial map={textures.sandstoneMap} roughness={0.92} />
              </mesh>
              <mesh position={[-0.35, 1.04, 0]}>
                <cylinderGeometry args={[0.18, 0.14, 0.26, 10]} />
                <meshStandardMaterial map={textures.rustedMetalMap} roughness={0.75} metalness={0.4} />
              </mesh>
            </group>
          );
        }
        if (f.zone === 'prison' || f.zone === 'basement') {
          return (
            <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
              {[-0.5, -0.2, 0.1, 0.4].map((bx) => (
                <mesh key={bx} position={[bx, 1.35, 0.1]}>
                  <cylinderGeometry args={[0.03, 0.03, 2.7, 6]} />
                  <meshStandardMaterial map={textures.rustedMetalMap} roughness={0.8} metalness={0.45} />
                </mesh>
              ))}
            </group>
          );
        }
        if (f.zone === 'temple' || f.zone === 'courtyard') {
          return (
            <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
              <mesh position={[0, 0.45, 0.15]} castShadow>
                <boxGeometry args={[0.68, 0.9, 0.68]} />
                <meshStandardMaterial map={textures.sandstoneMap} roughness={0.92} />
              </mesh>
              <mesh position={[0, 1.25, 0.15]}>
                <cylinderGeometry args={[0.18, 0.24, 0.72, 8]} />
                <meshStandardMaterial color="#8c8376" roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.72, 0.15]}>
                <sphereGeometry args={[0.17, 10, 10]} />
                <meshStandardMaterial color="#8c8376" roughness={0.9} />
              </mesh>
            </group>
          );
        }
        // Courtroom / default wooden table or bench
        return (
          <group key={f.id} position={f.pos} rotation={[0, f.rotY, 0]}>
            <mesh position={[0, 0.42, 0.15]} castShadow>
              <boxGeometry args={[1.1, 0.84, 0.5]} />
              <meshStandardMaterial map={textures.woodMap} roughness={0.9} />
            </mesh>
          </group>
        );
      })}

      {/* Hiding Wardrobes (Dusty Teak Almirahs with solid collider) */}
      {maze.hidingSpots.map((spot) => {
        const wp = cellToWorld(spot.cellIndex, maze.cols, maze.cellSize, 0);
        return (
          <group key={spot.id} position={[wp[0] + 1.05, 0, wp[2] - 1.05]}>
            <RigidBody type="fixed" colliders={false}>
              <CuboidCollider args={[0.45, 1.15, 0.45]} position={[0, 1.15, 0]} />
            </RigidBody>
            <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.92, 2.3, 0.85]} />
              <meshStandardMaterial
                map={textures.woodMap}
                emissive={targetedId === spot.id ? '#6e5028' : '#000000'}
                emissiveIntensity={targetedId === spot.id ? 0.35 : 0}
                roughness={0.88}
                metalness={0.04}
              />
            </mesh>
            <mesh position={[0, 2.38, 0]}>
              <boxGeometry args={[1.02, 0.14, 0.94]} />
              <meshStandardMaterial color="#4a3322" roughness={0.9} />
            </mesh>
          </group>
        );
      })}

      {/* Collectible Ancient Keys (Clear Antique Gold / Jewel Visibility) */}
      <group ref={keysGroupRef}>
        {maze.keys
          .filter((k) => !collectedKeys.includes(k.keyIndex))
          .map((k) => {
            const wp = cellToWorld(k.cellIndex, maze.cols, maze.cellSize, 1.05);
            return (
              <group key={k.id} position={wp}>
                <mesh castShadow>
                  <torusGeometry args={[0.22, 0.055, 8, 16]} />
                  <meshStandardMaterial
                    color={k.color}
                    emissive={k.color}
                    emissiveIntensity={targetedId === k.id ? 1.4 : 0.65}
                    metalness={0.75}
                    roughness={0.32}
                  />
                </mesh>
                <mesh position={[0.28, 0, 0]}>
                  <boxGeometry args={[0.44, 0.08, 0.06]} />
                  <meshStandardMaterial
                    color={k.color}
                    emissive={k.color}
                    emissiveIntensity={0.55}
                    metalness={0.75}
                    roughness={0.32}
                  />
                </mesh>
              </group>
            );
          })}
      </group>

      {/* Pickups: Batteries, Health Elixirs, Lore Notes */}
      {maze.pickups
        .filter((p) => !collectedPickups.includes(p.id))
        .map((p) => {
          const wp = cellToWorld(p.cellIndex, maze.cols, maze.cellSize, 0.55);
          if (p.type === 'battery') {
            return (
              <group key={p.id} position={wp}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.13, 0.13, 0.36, 12]} />
                  <meshStandardMaterial
                    color="#b89b65"
                    emissive={targetedId === p.id ? '#e0b35a' : '#6e5627'}
                    emissiveIntensity={targetedId === p.id ? 1.15 : 0.45}
                    metalness={0.55}
                    roughness={0.38}
                  />
                </mesh>
              </group>
            );
          }
          if (p.type === 'health') {
            return (
              <group key={p.id} position={wp}>
                <mesh>
                  <octahedronGeometry args={[0.22, 0]} />
                  <meshStandardMaterial
                    color="#4b8f64"
                    emissive={targetedId === p.id ? '#38b566' : '#255436'}
                    emissiveIntensity={targetedId === p.id ? 1.1 : 0.55}
                    roughness={0.35}
                  />
                </mesh>
              </group>
            );
          }
          return (
            <group key={p.id} position={[wp[0], 0.08, wp[2]]}>
              <mesh rotation={[-Math.PI / 2, 0, 0.3]}>
                <planeGeometry args={[0.58, 0.44]} />
                <meshStandardMaterial
                  color="#dfcfa8"
                  emissive={targetedId === p.id ? '#b89b65' : '#4a3c22'}
                  emissiveIntensity={targetedId === p.id ? 0.95 : 0.35}
                  roughness={0.92}
                />
              </mesh>
            </group>
          );
        })}

      {/* Environmental Puzzle Altars */}
      {maze.puzzles.map((pz) => {
        const wp = cellToWorld(pz.cellIndex, maze.cols, maze.cellSize, 0);
        return (
          <group key={pz.id} position={[wp[0], 0, wp[2]]}>
            <mesh position={[0, 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.55, 1.1, 8]} />
              <meshStandardMaterial map={textures.sandstoneMap} roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.25, 0]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color={pz.solved ? '#3fb984' : '#d48742'}
                emissive={pz.solved ? '#257d56' : '#854614'}
                emissiveIntensity={0.65}
              />
            </mesh>
          </group>
        );
      })}

      {/* Grand Singh Dwar Exit Gate */}
      <group position={exitPos}>
        <mesh position={[0, 1.85, 0]}>
          <torusGeometry args={[1.35, 0.14, 10, 28, Math.PI]} />
          <meshStandardMaterial
            color={allKeysCollected ? '#b89b65' : '#80232b'}
            emissive={allKeysCollected ? '#7d632c' : '#4a0d13'}
            emissiveIntensity={allKeysCollected ? 0.85 : 0.45}
            metalness={0.55}
            roughness={0.45}
          />
        </mesh>
        <mesh position={[0, 1.4, 0]}>
          <planeGeometry args={[2.1, 2.7]} />
          <meshBasicMaterial
            color={allKeysCollected ? '#e8cc84' : '#73151d'}
            transparent
            opacity={allKeysCollected ? 0.42 : 0.25}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight
          color={allKeysCollected ? '#ffd166' : '#a11220'}
          intensity={allKeysCollected ? 5 : 2.8}
          distance={12}
        />
      </group>

      {/* Active DP Escape Hint Floor Breadcrumbs */}
      {activeHintPath.length > 0 &&
        activeHintPath.map((cellIdx, idx) => {
          if (idx % 2 !== 0 && idx !== activeHintPath.length - 1) return null;
          const wp = cellToWorld(cellIdx, maze.cols, maze.cellSize, 0.08);
          return (
            <mesh key={`hint-${cellIdx}-${idx}`} position={wp} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.22, 0.34, 16]} />
              <meshBasicMaterial color="#ffd166" transparent opacity={0.85} />
            </mesh>
          );
        })}

      {/* Subtle Volumetric Moonlight Shaft */}
      {graphicsPreset !== 'low' && (
        <group position={[exitPos[0], 2.2, exitPos[2]]}>
          <mesh material={shaftMaterial} rotation={[0, 0.6, 0.18]}>
            <coneGeometry args={[1.9, 4.2, 16, 1, true]} />
          </mesh>
        </group>
      )}
      {lightningFlash > 0.02 && (
        <directionalLight
          color="#c8dbf0"
          intensity={lightningFlash * 2.5}
          position={[worldWidth * 0.5, 18, worldDepth * 0.5]}
        />
      )}

      {/* GLSL Floating Dust Particles */}
      <points geometry={dustGeo} material={dustMaterial} frustumCulled={false} />
    </group>
  );
};
