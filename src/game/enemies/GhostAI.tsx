import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { runAStar } from '../../algorithms/astar';
import { buildDoorLookup, hasGridLineOfSight } from '../../algorithms/gridGraph';
import { DIFFICULTY_CONFIGS, GeneratedMaze, PathfindingMetrics } from '../../algorithms/types';
import { GhostHUDState, useGameStore } from '../../stores/useGameStore';
import { cellToWorld, worldToCell } from '../../utilities/worldCoords';
import { liveRuntime } from '../liveState';
import { GhostStateName } from './ghostTypes';
import { soundEngine } from '../audio/soundEngine';
import { GhostCharacterMesh, GhostRigRefs } from './GhostCharacterMesh';

interface GhostAgentRuntime {
  id: string;
  name: string;
  state: GhostStateName;
  pos: THREE.Vector3;
  yaw: number;
  currentCell: number;
  targetCell: number;
  lastKnownPlayerCell: number;
  path: number[];
  pathStepIdx: number;
  recalcTimer: number;
  stateTimer: number;
  whisperTimer: number;
  damageCooldown: number;
  lastMetrics: PathfindingMetrics | null;
  lastDoorSignature: string;
}

interface GhostAIProps {
  maze: GeneratedMaze;
}

export const GhostAI: React.FC<GhostAIProps> = ({ maze }) => {
  const ghostRigs = useRef<Record<string, GhostRigRefs>>({});
  const agentsRef = useRef<GhostAgentRuntime[]>([]);
  const hudSyncRef = useRef(0);

  const initialGhosts = useGameStore((s) => s.ghosts);

  // Initialize ghost runtime agents whenever maze changes
  useEffect(() => {
    agentsRef.current = maze.ghostSpawnCells.map((spawnCell, idx) => {
      const id = `ghost-${idx}`;
      const wp = cellToWorld(spawnCell, maze.cols, maze.cellSize, 0);
      const name =
        useGameStore.getState().ghosts[idx]?.name ??
        ['Rajkumari Chhaya', 'Senapati Bhairav', 'Tantrik Kaal'][idx % 3];
      return {
        id,
        name,
        state: 'PATROL',
        pos: new THREE.Vector3(wp[0], 0, wp[2]),
        yaw: 0,
        currentCell: spawnCell,
        targetCell: spawnCell,
        lastKnownPlayerCell: spawnCell,
        path: [],
        pathStepIdx: 0,
        recalcTimer: 0,
        stateTimer: 1.0,
        whisperTimer: 3 + idx * 2,
        damageCooldown: 0,
        lastMetrics: null,
        lastDoorSignature: '',
      };
    });
  }, [maze]);

  const pickRandomCell = useMemo(
    () => (excludeCell: number) => {
      let cand = Math.floor(Math.random() * maze.cells.length);
      if (cand === excludeCell) cand = (cand + 7) % maze.cells.length;
      return cand;
    },
    [maze]
  );

  useFrame((frameState, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const store = useGameStore.getState();

    // Allow ghost motion during active play OR during demo mode
    const running = store.phase === 'active' || store.screen === 'demo';
    if (!running || agentsRef.current.length === 0) return;

    const cfg = DIFFICULTY_CONFIGS[store.difficulty];
    const doorLookup = buildDoorLookup(maze.doors);
    const doorSignature = maze.doors.map((d) => (d.isOpen ? '1' : '0')).join('');
    const playerPos = liveRuntime.playerPos;
    const playerCell = liveRuntime.playerCell;
    const nowMs = performance.now();

    let minGhostDist = 999;

    for (let i = 0; i < agentsRef.current.length; i++) {
      const agent = agentsRef.current[i];
      const hudGhost = store.ghosts[i];
      const isStunned = hudGhost ? hudGhost.stunnedUntil > nowMs : false;

      agent.damageCooldown = Math.max(0, agent.damageCooldown - delta);
      agent.whisperTimer -= delta;

      const distToPlayer = Math.hypot(agent.pos.x - playerPos[0], agent.pos.z - playerPos[2]);
      if (distToPlayer < minGhostDist) minGhostDist = distToPlayer;

      if (agent.whisperTimer <= 0 && distToPlayer < 24) {
        agent.whisperTimer = 4.5 + Math.random() * 5;
        soundEngine.playSpatialWhisper([agent.pos.x, 1.5, agent.pos.z]);
      }

      if (isStunned) {
        const rig = ghostRigs.current[agent.id];
        if (rig?.root) {
          rig.root.position.set(agent.pos.x, 0, agent.pos.z);
          if (rig.head) rig.head.rotation.z = Math.sin(frameState.clock.elapsedTime * 16) * 0.25;
        }
        continue;
      }

      // 1. Perception: Line of Sight (raycast on maze grid) & Acoustic Noise Detection
      const canSeePlayer =
        !store.isHiding &&
        distToPlayer < maze.cellSize * 6.5 &&
        hasGridLineOfSight(maze.cells, maze.rows, maze.cols, agent.currentCell, playerCell, doorLookup);

      const heardRecentNoise =
        !store.isHiding &&
        nowMs - liveRuntime.lastNoiseTime < 1400 &&
        liveRuntime.lastNoiseCell >= 0 &&
        distToPlayer < maze.cellSize * (3.5 + liveRuntime.lastNoiseStrength * 5.5);

      const prevState = agent.state;

      if (canSeePlayer) {
        agent.state = 'CHASE';
        agent.lastKnownPlayerCell = playerCell;
        agent.targetCell = playerCell;
        agent.stateTimer = 5.0;
        if (prevState !== 'CHASE') {
          store.incrementGhostEncounter();
          if (store.screen === 'playing') {
            soundEngine.playSpatialWhisper([agent.pos.x, 1.6, agent.pos.z]);
          }
        }
      } else if (agent.state === 'CHASE') {
        agent.state = 'SEARCH';
        agent.targetCell = agent.lastKnownPlayerCell;
        agent.stateTimer = 4.5;
      } else if (heardRecentNoise && agent.state !== 'SEARCH') {
        agent.state = 'INVESTIGATE';
        agent.targetCell = liveRuntime.lastNoiseCell;
        agent.stateTimer = 5.0;
      }

      // 2. FSM State Transitions & Target Selection
      if (agent.state === 'IDLE') {
        agent.stateTimer -= delta;
        if (agent.stateTimer <= 0) {
          agent.state = 'PATROL';
          agent.targetCell = pickRandomCell(agent.currentCell);
          agent.recalcTimer = 0;
        }
      } else if (agent.state === 'SEARCH') {
        agent.stateTimer -= delta;
        if (agent.currentCell === agent.targetCell || agent.stateTimer <= 0) {
          if (agent.stateTimer > 1.8) {
            agent.targetCell = pickRandomCell(agent.lastKnownPlayerCell);
            agent.recalcTimer = 0;
          } else {
            agent.state = 'RETURN_TO_PATROL';
            agent.targetCell = pickRandomCell(agent.currentCell);
            agent.recalcTimer = 0;
          }
        }
      } else if (agent.state === 'INVESTIGATE') {
        agent.stateTimer -= delta;
        if (agent.currentCell === agent.targetCell || agent.stateTimer <= 0) {
          agent.state = 'RETURN_TO_PATROL';
          agent.targetCell = pickRandomCell(agent.currentCell);
          agent.recalcTimer = 0;
        }
      } else if (agent.state === 'RETURN_TO_PATROL') {
        if (agent.currentCell === agent.targetCell || agent.path.length === 0) {
          agent.state = 'PATROL';
          agent.targetCell = pickRandomCell(agent.currentCell);
          agent.recalcTimer = 0;
        }
      } else if (agent.state === 'PATROL') {
        if (agent.currentCell === agent.targetCell || agent.path.length === 0) {
          agent.state = 'IDLE';
          agent.stateTimer = 0.8 + Math.random() * 0.9;
        }
      }

      // 3. Dynamic A* Path Recalculation (on door state change, timer, or empty path)
      agent.recalcTimer -= delta;
      const doorsChanged = agent.lastDoorSignature !== doorSignature;
      if (
        agent.state !== 'IDLE' &&
        (agent.recalcTimer <= 0 || doorsChanged || agent.path.length === 0)
      ) {
        agent.lastDoorSignature = doorSignature;
        agent.recalcTimer = agent.state === 'CHASE' ? 0.35 : 0.95;

        let res = runAStar(maze.cells, maze.rows, maze.cols, agent.currentCell, agent.targetCell, {
          doors: maze.doors,
          respectClosedDoors: true,
        });

        // If closed doors isolate the ghost from target, pick an accessible patrol cell
        if (!res.found) {
          const fallbackTarget = pickRandomCell(agent.currentCell);
          res = runAStar(maze.cells, maze.rows, maze.cols, agent.currentCell, fallbackTarget, {
            doors: maze.doors,
            respectClosedDoors: true,
          });
          if (res.found) {
            agent.targetCell = fallbackTarget;
          }
        }

        if (res.found && res.path.length > 0) {
          agent.path = res.path;
          agent.pathStepIdx = res.path.length > 1 ? 1 : 0;
          agent.lastMetrics = res;
        }
      }

      // 4. Movement Interpolation along A* Path Nodes
      if (agent.state !== 'IDLE' && agent.path.length > 0) {
        const nextNodeCell = agent.path[Math.min(agent.pathStepIdx, agent.path.length - 1)];
        const targetWp = cellToWorld(nextNodeCell, maze.cols, maze.cellSize, 0);
        const dx = targetWp[0] - agent.pos.x;
        const dz = targetWp[2] - agent.pos.z;
        const distToNode = Math.hypot(dx, dz);

        if (distToNode < 0.25) {
          agent.currentCell = nextNodeCell;
          if (agent.pathStepIdx < agent.path.length - 1) {
            agent.pathStepIdx++;
          }
        } else {
          const speed =
            agent.state === 'CHASE'
              ? cfg.ghostSpeed
              : agent.state === 'INVESTIGATE' || agent.state === 'SEARCH'
                ? cfg.ghostPatrolSpeed * 1.2
                : cfg.ghostPatrolSpeed;

          const step = Math.min(distToNode, speed * delta);
          agent.pos.x += (dx / distToNode) * step;
          agent.pos.z += (dz / distToNode) * step;
          agent.yaw = Math.atan2(dx, dz);
          agent.currentCell = worldToCell(
            agent.pos.x,
            agent.pos.z,
            maze.rows,
            maze.cols,
            maze.cellSize
          );
        }
      }

      // 5. Update 3D Humanoid Rig Transform, Stride & Chasing Animation
      const rig = ghostRigs.current[agent.id];
      if (rig?.root) {
        const t = frameState.clock.elapsedTime;
        const isChasing = agent.state === 'CHASE';
        const isMoving = agent.state !== 'IDLE';
        const strideSpeed = isChasing ? 11.5 : 5.4;
        const strideAmp = isMoving ? (isChasing ? 0.55 : 0.32) : 0.04;

        rig.root.position.set(
          agent.pos.x,
          isMoving ? Math.abs(Math.sin(t * strideSpeed + i)) * 0.045 : 0,
          agent.pos.z
        );
        rig.root.rotation.y = agent.yaw;

        if (rig.torso) {
          rig.torso.rotation.x = THREE.MathUtils.lerp(
            rig.torso.rotation.x,
            isChasing ? 0.24 : 0.04,
            0.15
          );
        }
        if (rig.head) {
          rig.head.rotation.z = Math.sin(t * 2.1 + i) * 0.14 + (isChasing ? 0.18 : 0);
          rig.head.rotation.x = isChasing ? -0.18 : 0.04;
        }
        if (rig.leftLeg && rig.rightLeg) {
          rig.leftLeg.rotation.x = Math.sin(t * strideSpeed + i) * strideAmp;
          rig.rightLeg.rotation.x = -Math.sin(t * strideSpeed + i) * strideAmp;
        }
        if (rig.leftArm && rig.rightArm) {
          if (isChasing) {
            rig.leftArm.rotation.x = -1.25 + Math.sin(t * strideSpeed) * 0.22;
            rig.rightArm.rotation.x = -1.25 - Math.sin(t * strideSpeed) * 0.22;
          } else {
            rig.leftArm.rotation.x = -Math.sin(t * strideSpeed + i) * strideAmp * 0.85;
            rig.rightArm.rotation.x = Math.sin(t * strideSpeed + i) * strideAmp * 0.85;
          }
        }
      }

      liveRuntime.ghostPositions[agent.id] = {
        pos: [agent.pos.x, 0, agent.pos.z],
        yaw: agent.yaw,
        cell: agent.currentCell,
        state: agent.state,
        path: agent.path,
        targetCell: agent.targetCell,
      };

      // 6. Player Capture / Attack Check
      if (
        store.screen === 'playing' &&
        !store.isHiding &&
        distToPlayer < 1.38 &&
        agent.damageCooldown <= 0
      ) {
        agent.damageCooldown = 1.65;
        soundEngine.playJumpScare(store.jumpScareIntensity);
        store.applyPlayerDamage(35);
      }
    }

    liveRuntime.nearestGhostDist = minGhostDist;
    const danger = THREE.MathUtils.clamp(1 - minGhostDist / (maze.cellSize * 5.2), 0, 1);
    soundEngine.setChaseIntensity(danger);

    // Sync Ghost HUD & Algorithm Visualization metrics at ~6 Hz
    hudSyncRef.current += delta;
    if (hudSyncRef.current >= 0.16) {
      hudSyncRef.current = 0;
      const hudList: GhostHUDState[] = agentsRef.current.map((a, idx) => ({
        id: a.id,
        name: a.name,
        state: a.state,
        cellIndex: a.currentCell,
        targetCell: a.targetCell,
        path: a.path,
        lastMetrics: a.lastMetrics,
        stunnedUntil: store.ghosts[idx]?.stunnedUntil ?? 0,
      }));
      store.updateGhostHUD(hudList, danger);
    }
  });

  return (
    <group>
      {initialGhosts.map((g) => {
        const spawnWp = cellToWorld(g.cellIndex, maze.cols, maze.cellSize, 0);
        const isChasing = g.state === 'CHASE';
        const isStunned = g.stunnedUntil > performance.now();

        return (
          <GhostCharacterMesh
            key={g.id}
            spawnPos={spawnWp}
            isChasing={isChasing}
            isStunned={isStunned}
            registerRig={(rig) => {
              ghostRigs.current[g.id] = rig;
            }}
          />
        );
      })}
    </group>
  );
};
