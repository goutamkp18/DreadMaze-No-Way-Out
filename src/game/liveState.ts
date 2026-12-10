import { GhostStateName } from '../game/enemies/ghostTypes';

export type InteractableType =
  | 'hide_exit'
  | 'key'
  | 'exit'
  | 'battery'
  | 'health'
  | 'note'
  | 'puzzle'
  | 'door'
  | 'wardrobe';

export interface ActiveInteractable {
  type: InteractableType;
  id: string;
  label: string;
  actionable: boolean;
  cellIndex: number;
}

/**
 * High-frequency mutable state updated inside R3F's useFrame loop
 * to avoid triggering React re-renders every animation frame.
 */
export interface LiveRuntimeState {
  playerPos: [number, number, number];
  playerYaw: number;
  playerPitch: number;
  playerCell: number;
  playerSpeed: number;
  lastNoisePos: [number, number, number] | null;
  lastNoiseCell: number;
  lastNoiseStrength: number;
  lastNoiseTime: number;
  ghostPositions: Record<
    string,
    {
      pos: [number, number, number];
      yaw: number;
      cell: number;
      state: GhostStateName;
      path: number[];
      targetCell: number;
    }
  >;
  nearestGhostDist: number;
  fps: number;
  frameTimeMs: number;
  demoCameraOverride: {
    active: boolean;
    pos: [number, number, number];
    lookAt: [number, number, number];
  };

  // Multi-touch mobile inputs (zero React re-renders per frame)
  mobileMoveX: number; // [-1, 1] right/left
  mobileMoveY: number; // [-1, 1] forward/back
  mobileLookDeltaX: number;
  mobileLookDeltaY: number;
  mobileSprintActive: boolean;
  mobileCrouchActive: boolean;

  // Contextual raycasted interactable
  activeInteractable: ActiveInteractable | null;
}

export const liveRuntime: LiveRuntimeState = {
  playerPos: [2, 1.65, 2],
  playerYaw: 0,
  playerPitch: 0,
  playerCell: 0,
  playerSpeed: 0,
  lastNoisePos: null,
  lastNoiseCell: -1,
  lastNoiseStrength: 0,
  lastNoiseTime: 0,
  ghostPositions: {},
  nearestGhostDist: 999,
  fps: 60,
  frameTimeMs: 16.6,
  demoCameraOverride: {
    active: false,
    pos: [2, 2, 2],
    lookAt: [6, 1.6, 2],
  },
  mobileMoveX: 0,
  mobileMoveY: 0,
  mobileLookDeltaX: 0,
  mobileLookDeltaY: 0,
  mobileSprintActive: false,
  mobileCrouchActive: false,
  activeInteractable: null,
};

export function emitPlayerNoise(cell: number, pos: [number, number, number], strength: number): void {
  liveRuntime.lastNoiseCell = cell;
  liveRuntime.lastNoisePos = pos;
  liveRuntime.lastNoiseStrength = strength;
  liveRuntime.lastNoiseTime = performance.now();
}

export function clearMobileInputState(): void {
  liveRuntime.mobileMoveX = 0;
  liveRuntime.mobileMoveY = 0;
  liveRuntime.mobileLookDeltaX = 0;
  liveRuntime.mobileLookDeltaY = 0;
  liveRuntime.mobileSprintActive = false;
  liveRuntime.mobileCrouchActive = false;
}
