import * as THREE from 'three';
import { buildDoorLookup, hasGridLineOfSight } from '../../algorithms/gridGraph';
import { useGameStore } from '../../stores/useGameStore';
import { cellToWorld } from '../../utilities/worldCoords';
import { soundEngine } from '../audio/soundEngine';
import { ActiveInteractable, emitPlayerNoise, liveRuntime } from '../liveState';

interface Candidate extends ActiveInteractable {
  score: number; // higher = better aligned with camera crosshair & closer
}

/**
 * Resolves the single best valid interactable object the player is near and looking toward,
 * enforcing wall line-of-sight checks so objects cannot be triggered through walls.
 */
export function resolveTargetInteractable(
  camPos: THREE.Vector3,
  lookDir: THREE.Vector3,
  playerCell: number
): ActiveInteractable | null {
  const s = useGameStore.getState();
  const m = s.maze;
  if (!m) return null;

  if (s.isHiding) {
    return {
      type: 'hide_exit',
      id: s.hidingSpotId ?? 'wardrobe',
      label: 'Leave Hiding Spot',
      actionable: true,
      cellIndex: playerCell,
    };
  }

  const doorLookup = buildDoorLookup(m.doors);
  const candidates: Candidate[] = [];

  const evalTarget = (
    type: ActiveInteractable['type'],
    id: string,
    label: string,
    actionable: boolean,
    cellIndex: number,
    worldPos: [number, number, number],
    maxDist: number,
    requireSameDoorSide = false,
    doorPair?: [number, number]
  ) => {
    const dx = worldPos[0] - camPos.x;
    const dy = worldPos[1] - camPos.y;
    const dz = worldPos[2] - camPos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxDist || dist < 0.01) return;

    const dot = (dx * lookDir.x + dy * lookDir.y + dz * lookDir.z) / dist;
    // Must be looking toward the object (forward cone ~63 deg)
    if (dot < 0.42 && dist > 0.45) return;

    if (requireSameDoorSide && doorPair) {
      if (playerCell !== doorPair[0] && playerCell !== doorPair[1]) return;
    } else if (!hasGridLineOfSight(m.cells, m.rows, m.cols, playerCell, cellIndex, doorLookup)) {
      return;
    }

    candidates.push({
      type,
      id,
      label,
      actionable,
      cellIndex,
      score: dot * 2.0 - dist * 0.35,
    });
  };

  // 1. Keys
  for (const k of m.keys) {
    if (s.collectedKeys.includes(k.keyIndex)) continue;
    const wp = cellToWorld(k.cellIndex, m.cols, m.cellSize, 1.05);
    evalTarget('key', k.id, 'Pick up Key', true, k.cellIndex, wp, 2.35);
  }

  // 2. Exit Gate
  {
    const wp = cellToWorld(m.exitCell, m.cols, m.cellSize, 1.4);
    const hasAll = s.collectedKeys.length >= m.keys.length;
    evalTarget(
      'exit',
      'exit-gate',
      hasAll ? 'Escape Palace' : `Locked (${s.collectedKeys.length}/${m.keys.length} Keys)`,
      true,
      m.exitCell,
      wp,
      2.6
    );
  }

  // 3. Pickups (Battery, Health, Ancient Note)
  for (const p of m.pickups) {
    if (s.collectedPickups.includes(p.id)) continue;
    const y = p.type === 'note' ? 0.15 : 0.65;
    const wp = cellToWorld(p.cellIndex, m.cols, m.cellSize, y);
    const label =
      p.type === 'battery'
        ? 'Pick up Battery'
        : p.type === 'health'
          ? 'Pick up Health'
          : 'Read Note';
    evalTarget(p.type === 'relic' ? 'note' : p.type, p.id, label, true, p.cellIndex, wp, 2.3);
  }

  // 4. Puzzles
  for (const pz of m.puzzles) {
    if (pz.solved) continue;
    const wp = cellToWorld(pz.cellIndex, m.cols, m.cellSize, 1.1);
    evalTarget('puzzle', pz.id, 'Solve Puzzle', true, pz.cellIndex, wp, 2.45);
  }

  // 5. Doors
  for (const door of m.doors) {
    const posA = cellToWorld(door.cellA, m.cols, m.cellSize, 1.25);
    const posB = cellToWorld(door.cellB, m.cols, m.cellSize, 1.25);
    const mid: [number, number, number] = [
      (posA[0] + posB[0]) * 0.5,
      1.25,
      (posA[2] + posB[2]) * 0.5,
    ];
    const label = door.isLocked ? 'Unlock Door' : door.isOpen ? 'Close Door' : 'Open Door';
    evalTarget(
      'door',
      door.id,
      label,
      true,
      door.cellA,
      mid,
      2.55,
      true,
      [door.cellA, door.cellB]
    );
  }

  // 6. Hiding Wardrobes
  for (const spot of m.hidingSpots) {
    const wp = cellToWorld(spot.cellIndex, m.cols, m.cellSize, 1.2);
    const wPos: [number, number, number] = [wp[0] + 1.05, 1.2, wp[2] - 1.05];
    evalTarget('wardrobe', spot.id, 'Hide in Wardrobe', true, spot.cellIndex, wPos, 2.45);
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  return {
    type: best.type,
    id: best.id,
    label: best.label,
    actionable: best.actionable,
    cellIndex: best.cellIndex,
  };
}

/**
 * Unified interaction executor invoked by BOTH mobile USE button and desktop E key.
 */
export function executeActiveInteraction(): boolean {
  const s = useGameStore.getState();
  const m = s.maze;
  const target = liveRuntime.activeInteractable ?? s.activeInteractable;
  if (!m || !target) return false;

  const triggerHaptic = () => {
    if (s.hapticsEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(16);
      } catch {
        // ignore
      }
    }
  };

  if (target.type === 'hide_exit') {
    soundEngine.playDoorCreak(true);
    s.exitHideSpot();
    triggerHaptic();
    return true;
  }

  if (target.type === 'key') {
    const k = m.keys.find((item) => item.id === target.id);
    if (!k || s.collectedKeys.includes(k.keyIndex)) return false;
    s.collectKey(k.keyIndex, k.name);
    soundEngine.playKeyPickup();
    emitPlayerNoise(liveRuntime.playerCell, liveRuntime.playerPos, 0.4);
    triggerHaptic();
    return true;
  }

  if (target.type === 'exit') {
    const hasAll = s.collectedKeys.length >= m.keys.length;
    if (hasAll) {
      soundEngine.playVictoryChord();
      s.triggerVictory();
      triggerHaptic();
    } else {
      s.pushStatusMessage(
        `Singh Dwar sealed. Collect all ${m.keys.length} ancient keys (${s.collectedKeys.length}/${m.keys.length}).`
      );
    }
    return true;
  }

  if (target.type === 'battery' || target.type === 'health' || target.type === 'note') {
    if (s.collectedPickups.includes(target.id)) return false;
    s.collectPickup(target.id);
    soundEngine.playKeyPickup();
    triggerHaptic();
    return true;
  }

  if (target.type === 'puzzle') {
    const pz = m.puzzles.find((p) => p.id === target.id);
    if (!pz || pz.solved) return false;
    if (document.pointerLockElement) document.exitPointerLock();
    s.openPuzzle(pz);
    triggerHaptic();
    return true;
  }

  if (target.type === 'door') {
    const res = s.toggleDoor(target.id);
    if (res.changed) {
      const door = m.doors.find((d) => d.id === target.id);
      soundEngine.playDoorCreak(Boolean(door?.isOpen));
      emitPlayerNoise(liveRuntime.playerCell, liveRuntime.playerPos, 1.0);
      triggerHaptic();
      return true;
    }
    return false;
  }

  if (target.type === 'wardrobe') {
    soundEngine.playDoorCreak(false);
    s.enterHideSpot(target.id);
    triggerHaptic();
    return true;
  }

  return false;
}
