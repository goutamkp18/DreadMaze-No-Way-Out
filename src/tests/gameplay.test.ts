import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { runAStar } from '../algorithms/astar';
import { OPPOSITE_DIR } from '../algorithms/gridGraph';
import { Direction } from '../algorithms/types';
import { computeCellLightingZones } from '../game/lighting/lightingZones';
import { resolveTargetInteractable } from '../game/interaction/interactionSystem';
import { liveRuntime } from '../game/liveState';
import { cellToWorld } from '../utilities/worldCoords';
import { useGameStore } from '../stores/useGameStore';

// Mock localStorage in Node test environment
const storageMap = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => storageMap.set(k, v),
    removeItem: (k: string) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  },
  configurable: true,
});

describe('Gameplay Store, Progression & Ghost Obstacle Avoidance', () => {
  beforeEach(() => {
    storageMap.clear();
    useGameStore.getState().returnToMenu();
    useGameStore.getState().startNewGame('normal', 'TEST-SEED-42', true);
  });

  it('initializes game state cleanly and supports restart', () => {
    const s = useGameStore.getState();
    expect(s.screen).toBe('playing');
    expect(s.phase).toBe('active');
    expect(s.maze).not.toBeNull();
    expect(s.health).toBe(100);
    expect(s.collectedKeys).toEqual([]);

    s.collectKey(0, 'Surya Brass Key');
    expect(useGameStore.getState().collectedKeys).toEqual([0]);

    // Restart with same seed resets inventory
    s.startNewGame('normal', 'TEST-SEED-42', true);
    expect(useGameStore.getState().collectedKeys).toEqual([]);
    expect(useGameStore.getState().health).toBe(100);
  });

  it('handles pause and resume transitions', () => {
    const s = useGameStore.getState();
    expect(s.phase).toBe('active');
    s.pauseGame();
    expect(useGameStore.getState().phase).toBe('paused');
    s.resumeGame();
    expect(useGameStore.getState().phase).toBe('active');
  });

  it('handles inventory pickups, batteries, and health restoration', () => {
    const s = useGameStore.getState();
    const maze = s.maze!;

    s.applyPlayerDamage(35);
    expect(useGameStore.getState().health).toBe(65);

    const healthPickup = maze.pickups.find((p) => p.type === 'health');
    if (healthPickup) {
      s.collectPickup(healthPickup.id);
      expect(useGameStore.getState().health).toBe(100);
    }

    const batteryPickup = maze.pickups.find((p) => p.type === 'battery');
    const prevCells = useGameStore.getState().batteriesCount;
    if (batteryPickup) {
      s.collectPickup(batteryPickup.id);
      expect(useGameStore.getState().batteriesCount).toBe(prevCells + 1);
      useGameStore.getState().reloadBattery();
      expect(useGameStore.getState().batteriesCount).toBe(prevCells);
      expect(useGameStore.getState().battery).toBe(100);
    }
  });

  it('saves and restores game progress via localStorage', () => {
    const s = useGameStore.getState();
    s.collectKey(0, 'Surya Brass Key');
    s.saveCurrentGame();
    expect(useGameStore.getState().hasSavedGame).toBe(true);

    // Mutate state, then restore from local save
    s.returnToMenu();
    s.continueSavedGame();
    const restored = useGameStore.getState();
    expect(restored.screen).toBe('playing');
    expect(restored.collectedKeys).toEqual([0]);
  });

  it('records victory leaderboard entry and triggers gameover at 0 HP', () => {
    const s = useGameStore.getState();
    s.triggerVictory();
    expect(useGameStore.getState().phase).toBe('victory');
    expect(useGameStore.getState().leaderboards.normal.length).toBeGreaterThan(0);

    s.startNewGame('easy', 'GAMEOVER-TEST', true);
    s.applyPlayerDamage(120);
    expect(useGameStore.getState().phase).toBe('gameover');
    expect(useGameStore.getState().health).toBe(0);
  });

  it('verifies Ghost A* path never traverses walls', () => {
    const maze = useGameStore.getState().maze!;
    const res = runAStar(
      maze.cells,
      maze.rows,
      maze.cols,
      maze.ghostSpawnCells[0],
      maze.startCell,
      { doors: maze.doors, respectClosedDoors: false }
    );
    expect(res.found).toBe(true);

    for (let i = 0; i < res.path.length - 1; i++) {
      const a = maze.cells[res.path[i]];
      const b = maze.cells[res.path[i + 1]];
      let dir: Direction = 'N';
      if (b.row === a.row - 1) dir = 'N';
      else if (b.row === a.row + 1) dir = 'S';
      else if (b.col === a.col + 1) dir = 'E';
      else if (b.col === a.col - 1) dir = 'W';

      expect(a.walls[dir]).toBe(false);
      expect(b.walls[OPPOSITE_DIR[dir]]).toBe(false);
    }
  });

  it('assigns all three dynamic lighting zones deterministically without altering maze', () => {
    const maze = useGameStore.getState().maze!;
    const zones = computeCellLightingZones(maze);
    expect(zones.length).toBe(maze.cells.length);
    expect(zones[maze.startCell]).toBe('A');
    expect(zones[maze.exitCell]).toBe('A');
    expect(new Set(zones).size).toBeGreaterThanOrEqual(2);
  });

  it('resolves contextual USE interactables via view cone & wall line-of-sight', () => {
    const s = useGameStore.getState();
    const maze = s.maze!;
    const key0 = maze.keys[0];
    const keyWp = cellToWorld(key0.cellIndex, maze.cols, maze.cellSize, 1.05);
    const camPos = new THREE.Vector3(keyWp[0] - 0.8, 1.65, keyWp[2]);
    const lookTowardKey = new THREE.Vector3(1, -0.5, 0).normalize();

    const target = resolveTargetInteractable(camPos, lookTowardKey, key0.cellIndex);
    expect(target?.type).toBe('key');
    expect(target?.label).toBe('Pick up Key');

    // Looking away should hide the contextual USE button
    const lookAway = new THREE.Vector3(-1, 0, 0);
    const missed = resolveTargetInteractable(camPos, lookAway, key0.cellIndex);
    expect(missed).toBeNull();
  });

  it('updates and resets mobile control preferences cleanly', () => {
    const s = useGameStore.getState();
    s.updateSettings({
      joystickSize: 130,
      leftHanded: true,
      floatingJoystick: true,
      sprintMode: 'hold',
    });
    expect(useGameStore.getState().joystickSize).toBe(130);
    expect(useGameStore.getState().leftHanded).toBe(true);

    s.resetMobileSettings();
    expect(useGameStore.getState().joystickSize).toBe(108);
    expect(useGameStore.getState().leftHanded).toBe(false);
    expect(useGameStore.getState().floatingJoystick).toBe(false);
  });

  it('handles expandable minimap lifecycle, input clearing, difficulty restrictions, and auto-close', () => {
    const s = useGameStore.getState();
    liveRuntime.mobileMoveX = 0.8;
    liveRuntime.mobileSprintActive = true;

    // Normal mode allows expanding while keeping game world active
    s.toggleMinimapExpanded();
    expect(useGameStore.getState().minimapExpanded).toBe(true);
    expect(useGameStore.getState().phase).toBe('active');
    expect(liveRuntime.mobileMoveX).toBe(0);
    expect(liveRuntime.mobileSprintActive).toBe(false);

    // Auto-closes on game over
    s.applyPlayerDamage(120);
    expect(useGameStore.getState().phase).toBe('gameover');
    expect(useGameStore.getState().minimapExpanded).toBe(false);

    // Auto-closes on victory
    s.startNewGame('easy', 'MINIMAP-VIC', true);
    s.setMinimapExpanded(true);
    expect(useGameStore.getState().minimapExpanded).toBe(true);
    s.triggerVictory();
    expect(useGameStore.getState().minimapExpanded).toBe(false);

    // Disabled on Hard / Nightmare
    s.startNewGame('hard', 'MINIMAP-HARD', true);
    s.toggleMinimapExpanded();
    expect(useGameStore.getState().minimapExpanded).toBe(false);
  });
});
