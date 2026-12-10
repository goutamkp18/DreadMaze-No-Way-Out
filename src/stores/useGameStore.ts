import { create } from 'zustand';
import {
  DIFFICULTY_CONFIGS,
  DifficultyId,
  GeneratedMaze,
  PathfindingMetrics,
  PuzzleSpec,
} from '../algorithms/types';
import { generatePalaceMaze } from '../algorithms/kruskal';
import { optimizeKeyCollection } from '../algorithms/keyOptimization';
import { runAStar } from '../algorithms/astar';
import { GhostStateName } from '../game/enemies/ghostTypes';
import { cellToWorld } from '../utilities/worldCoords';
import { ActiveInteractable, clearMobileInputState, liveRuntime } from '../game/liveState';

export type ScreenMode = 'menu' | 'playing' | 'laboratory' | 'demo';
export type GamePhase = 'intro_narration' | 'active' | 'paused' | 'victory' | 'gameover';
export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type InputMode = 'auto' | 'mobile' | 'desktop';
export type HoldToggleMode = 'toggle' | 'hold';

function detectInitialGraphicsPreset(): GraphicsPreset {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return 'high';
  const isTouch = navigator.maxTouchPoints > 0 || window.innerWidth < 960;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (isTouch) return cores <= 4 ? 'low' : 'medium';
  if (cores <= 4) return 'medium';
  return 'high';
}

export interface GhostHUDState {
  id: string;
  name: string;
  state: GhostStateName;
  cellIndex: number;
  targetCell: number;
  path: number[];
  lastMetrics: PathfindingMetrics | null;
  stunnedUntil: number;
}

export interface LeaderboardEntry {
  id: string;
  difficulty: DifficultyId;
  seed: number;
  completionTimeSec: number;
  score: number;
  efficiencyPercent: number;
  hintsUsed: number;
  dateIso: string;
}

export interface SavedGameSnapshot {
  difficulty: DifficultyId;
  seed: number;
  health: number;
  stamina: number;
  battery: number;
  batteriesCount: number;
  playerCell: number;
  collectedKeys: number[];
  collectedPickups: string[];
  openedDoors: string[];
  unlockedDoors: string[];
  solvedPuzzles: string[];
  visitedCells: number[];
  elapsedSeconds: number;
  distanceTraveled: number;
  hintsUsed: number;
  hintsRemaining: number;
  ghostEncounters: number;
  savedAt: string;
}

const SAVE_STORAGE_KEY = 'dreadmaze_save_v1';
const LEADERBOARD_STORAGE_KEY = 'dreadmaze_leaderboard_v1';
const SETTINGS_STORAGE_KEY = 'dreadmaze_settings_v1';

const LEGACY_SAVE_STORAGE_KEY = 'bhool_bhulaiyaa_save_v1';
const LEGACY_LEADERBOARD_STORAGE_KEY = 'bhool_bhulaiyaa_leaderboard_v1';
const LEGACY_SETTINGS_STORAGE_KEY = 'bhool_bhulaiyaa_settings_v1';

function readWithMigration<T>(primaryKey: string, legacyKey: string): T | null {
  try {
    const raw = localStorage.getItem(primaryKey);
    if (raw) return JSON.parse(raw) as T;
    const legacyRaw = localStorage.getItem(legacyKey);
    if (legacyRaw) {
      localStorage.setItem(primaryKey, legacyRaw);
      return JSON.parse(legacyRaw) as T;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function loadLeaderboards(): Record<DifficultyId, LeaderboardEntry[]> {
  return (
    readWithMigration<Record<DifficultyId, LeaderboardEntry[]>>(
      LEADERBOARD_STORAGE_KEY,
      LEGACY_LEADERBOARD_STORAGE_KEY
    ) ?? { easy: [], normal: [], hard: [], nightmare: [] }
  );
}

function loadSavedSnapshot(): SavedGameSnapshot | null {
  return readWithMigration<SavedGameSnapshot>(SAVE_STORAGE_KEY, LEGACY_SAVE_STORAGE_KEY);
}

interface SettingsSnapshot {
  graphicsPreset?: GraphicsPreset;
  mouseSensitivity?: number;
  showFps?: boolean;
  brightness?: number;
  gamma?: number;
  contrast?: number;
  reduceFlashing?: boolean;
  reduceShake?: boolean;
  jumpScareIntensity?: number;
  volumeMaster?: number;
  volumeMusic?: number;
  volumeAmbience?: number;
  volumeSfx?: number;
  muted?: boolean;
  inputMode?: InputMode;
  joystickSize?: number;
  actionButtonSize?: number;
  controlOpacity?: number;
  joystickDeadZone?: number;
  floatingJoystick?: boolean;
  sprintMode?: HoldToggleMode;
  crouchMode?: HoldToggleMode;
  leftHanded?: boolean;
  hapticsEnabled?: boolean;
  hudVisible?: boolean;
}

function loadSettings(): SettingsSnapshot | null {
  return readWithMigration<SettingsSnapshot>(SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_STORAGE_KEY);
}

const GHOST_NAMES = ['Rajkumari Chhaya', 'Senapati Bhairav', 'Tantrik Kaal'];

export interface GameStoreState {
  screen: ScreenMode;
  phase: GamePhase;
  difficulty: DifficultyId;
  seedInput: string;
  maze: GeneratedMaze | null;

  // Settings
  graphicsPreset: GraphicsPreset;
  mouseSensitivity: number;
  showFps: boolean;
  brightness: number;
  gamma: number;
  contrast: number;
  reduceFlashing: boolean;
  reduceShake: boolean;
  jumpScareIntensity: number;
  volumeMaster: number;
  volumeMusic: number;
  volumeAmbience: number;
  volumeSfx: number;
  muted: boolean;

  // Mobile Controls & Input Preferences
  inputMode: InputMode;
  joystickSize: number;
  actionButtonSize: number;
  controlOpacity: number;
  joystickDeadZone: number;
  floatingJoystick: boolean;
  sprintMode: HoldToggleMode;
  crouchMode: HoldToggleMode;
  leftHanded: boolean;
  hapticsEnabled: boolean;
  hudVisible: boolean;

  // Player state
  health: number;
  stamina: number;
  battery: number;
  batteriesCount: number;
  flashlightOn: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isHiding: boolean;
  hidingSpotId: string | null;
  playerCell: number;
  collectedKeys: number[];
  collectedPickups: string[];
  notesCollected: Array<{ id: string; title: string; content: string }>;
  visitedCells: number[];
  distanceTraveled: number;
  hintsRemaining: number;
  hintsUsed: number;
  activeHintPath: number[];
  activeHintTargetLabel: string | null;
  interactPrompt: string | null;
  activeInteractable: ActiveInteractable | null;
  statusMessage: string | null;
  activePuzzle: PuzzleSpec | null;
  inventoryOpen: boolean;
  minimapVisible: boolean;
  minimapExpanded: boolean;

  // Algorithm Visualization Mode (V)
  algoVisOpen: boolean;
  algoVisPaused: boolean;
  algoVisSpeed: number;
  algoVisStepTick: number;
  playerAStarMetrics: PathfindingMetrics | null;

  // Ghosts & Horror
  ghosts: GhostHUDState[];
  dangerLevel: number;
  lightningFlash: number;
  distortion: number;
  silenceActive: boolean;
  activeScareBanner: string | null;

  // Match Stats
  elapsedSeconds: number;
  ghostEncounters: number;
  finalScore: number;
  routeEfficiencyPercent: number;

  // Persistence
  hasSavedGame: boolean;
  leaderboards: Record<DifficultyId, LeaderboardEntry[]>;

  // Demo mode
  demoStepIndex: number;
  demoCaption: string;
  demoProgress: number;

  // Actions
  setScreen: (screen: ScreenMode) => void;
  setDifficulty: (diff: DifficultyId) => void;
  setSeedInput: (seed: string) => void;
  updateSettings: (
    partial: Partial<
      Pick<
        GameStoreState,
        | 'graphicsPreset'
        | 'mouseSensitivity'
        | 'showFps'
        | 'brightness'
        | 'gamma'
        | 'contrast'
        | 'reduceFlashing'
        | 'reduceShake'
        | 'jumpScareIntensity'
        | 'volumeMaster'
        | 'volumeMusic'
        | 'volumeAmbience'
        | 'volumeSfx'
        | 'muted'
        | 'inputMode'
        | 'joystickSize'
        | 'actionButtonSize'
        | 'controlOpacity'
        | 'joystickDeadZone'
        | 'floatingJoystick'
        | 'sprintMode'
        | 'crouchMode'
        | 'leftHanded'
        | 'hapticsEnabled'
        | 'hudVisible'
      >
    >
  ) => void;
  resetMobileSettings: () => void;

  startNewGame: (difficulty?: DifficultyId, customSeed?: string, skipNarration?: boolean) => void;
  continueSavedGame: () => void;
  saveCurrentGame: () => void;
  beginActivePlay: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  returnToMenu: () => void;

  // Gameplay updates
  setPlayerTelemetry: (
    cell: number,
    stamina: number,
    battery: number,
    isCrouching: boolean,
    isSprinting: boolean,
    distanceDelta: number
  ) => void;
  toggleFlashlight: () => void;
  reloadBattery: () => void;
  toggleInventory: () => void;
  toggleMinimap: () => void;
  setMinimapExpanded: (expanded: boolean) => void;
  toggleMinimapExpanded: () => void;
  toggleAlgoVis: () => void;
  setAlgoVisPaused: (paused: boolean) => void;
  setAlgoVisSpeed: (speed: number) => void;
  stepAlgoVis: () => void;
  setInteractPrompt: (prompt: string | null) => void;
  setActiveInteractable: (item: ActiveInteractable | null) => void;
  pushStatusMessage: (msg: string) => void;

  collectKey: (keyIndex: number, name: string) => void;
  collectPickup: (pickupId: string) => void;
  toggleDoor: (doorId: string) => { changed: boolean; lockedMessage?: string };
  enterHideSpot: (spotId: string) => void;
  exitHideSpot: () => void;
  openPuzzle: (puzzle: PuzzleSpec) => void;
  closePuzzle: () => void;
  solvePuzzle: (puzzleId: string) => void;
  useEscapeHint: () => void;

  updateGhostHUD: (ghosts: GhostHUDState[], dangerLevel: number) => void;
  incrementGhostEncounter: () => void;
  applyPlayerDamage: (amount: number) => void;
  triggerHorrorEffect: (effect: {
    lightningFlash?: number;
    distortion?: number;
    silenceActive?: boolean;
    banner?: string | null;
  }) => void;
  tickSecond: () => void;
  triggerVictory: () => void;
  triggerGameOver: () => void;
  setDemoStatus: (stepIndex: number, caption: string, progress: number) => void;
  clearLeaderboards: () => void;
}

const savedSettings = loadSettings();

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'menu',
  phase: 'active',
  difficulty: 'normal',
  seedInput: 'RVCE-EL-2026',
  maze: null,

  graphicsPreset: savedSettings?.graphicsPreset ?? detectInitialGraphicsPreset(),
  mouseSensitivity: savedSettings?.mouseSensitivity ?? 1.0,
  showFps: savedSettings?.showFps ?? false,
  brightness: savedSettings?.brightness ?? 1.15,
  gamma: savedSettings?.gamma ?? 1.0,
  contrast: savedSettings?.contrast ?? 1.02,
  reduceFlashing: savedSettings?.reduceFlashing ?? false,
  reduceShake: savedSettings?.reduceShake ?? false,
  jumpScareIntensity: savedSettings?.jumpScareIntensity ?? 0.85,
  volumeMaster: savedSettings?.volumeMaster ?? 0.8,
  volumeMusic: savedSettings?.volumeMusic ?? 0.55,
  volumeAmbience: savedSettings?.volumeAmbience ?? 0.75,
  volumeSfx: savedSettings?.volumeSfx ?? 0.85,
  muted: savedSettings?.muted ?? false,

  inputMode: savedSettings?.inputMode ?? 'auto',
  joystickSize: savedSettings?.joystickSize ?? 108,
  actionButtonSize: savedSettings?.actionButtonSize ?? 48,
  controlOpacity: savedSettings?.controlOpacity ?? 0.78,
  joystickDeadZone: savedSettings?.joystickDeadZone ?? 0.12,
  floatingJoystick: savedSettings?.floatingJoystick ?? false,
  sprintMode: savedSettings?.sprintMode ?? 'toggle',
  crouchMode: savedSettings?.crouchMode ?? 'toggle',
  leftHanded: savedSettings?.leftHanded ?? false,
  hapticsEnabled: savedSettings?.hapticsEnabled ?? true,
  hudVisible: savedSettings?.hudVisible ?? true,

  health: 100,
  stamina: 100,
  battery: 100,
  batteriesCount: 2,
  flashlightOn: true,
  isCrouching: false,
  isSprinting: false,
  isHiding: false,
  hidingSpotId: null,
  playerCell: 0,
  collectedKeys: [],
  collectedPickups: [],
  notesCollected: [],
  visitedCells: [0],
  distanceTraveled: 0,
  hintsRemaining: 3,
  hintsUsed: 0,
  activeHintPath: [],
  activeHintTargetLabel: null,
  interactPrompt: null,
  activeInteractable: null,
  statusMessage: null,
  activePuzzle: null,
  inventoryOpen: false,
  minimapVisible: true,
  minimapExpanded: false,

  algoVisOpen: false,
  algoVisPaused: false,
  algoVisSpeed: 1,
  algoVisStepTick: 0,
  playerAStarMetrics: null,

  ghosts: [],
  dangerLevel: 0,
  lightningFlash: 0,
  distortion: 0,
  silenceActive: false,
  activeScareBanner: null,

  elapsedSeconds: 0,
  ghostEncounters: 0,
  finalScore: 0,
  routeEfficiencyPercent: 100,

  hasSavedGame: Boolean(loadSavedSnapshot()),
  leaderboards: loadLeaderboards(),

  demoStepIndex: 0,
  demoCaption: '',
  demoProgress: 0,

  setScreen: (screen) => set({ screen }),
  setDifficulty: (difficulty) => set({ difficulty }),
  setSeedInput: (seedInput) => set({ seedInput }),

  updateSettings: (partial) => {
    set((state) => {
      const next = { ...state, ...partial };
      try {
        localStorage.setItem(
          SETTINGS_STORAGE_KEY,
          JSON.stringify({
            graphicsPreset: next.graphicsPreset,
            mouseSensitivity: next.mouseSensitivity,
            showFps: next.showFps,
            brightness: next.brightness,
            gamma: next.gamma,
            contrast: next.contrast,
            reduceFlashing: next.reduceFlashing,
            reduceShake: next.reduceShake,
            jumpScareIntensity: next.jumpScareIntensity,
            volumeMaster: next.volumeMaster,
            volumeMusic: next.volumeMusic,
            volumeAmbience: next.volumeAmbience,
            volumeSfx: next.volumeSfx,
            muted: next.muted,
            inputMode: next.inputMode,
            joystickSize: next.joystickSize,
            actionButtonSize: next.actionButtonSize,
            controlOpacity: next.controlOpacity,
            joystickDeadZone: next.joystickDeadZone,
            floatingJoystick: next.floatingJoystick,
            sprintMode: next.sprintMode,
            crouchMode: next.crouchMode,
            leftHanded: next.leftHanded,
            hapticsEnabled: next.hapticsEnabled,
            hudVisible: next.hudVisible,
          })
        );
      } catch {
        // ignore
      }
      return partial;
    });
  },

  resetMobileSettings: () => {
    get().updateSettings({
      inputMode: 'auto',
      joystickSize: 108,
      actionButtonSize: 48,
      controlOpacity: 0.78,
      joystickDeadZone: 0.12,
      floatingJoystick: false,
      sprintMode: 'toggle',
      crouchMode: 'toggle',
      leftHanded: false,
      hapticsEnabled: true,
      hudVisible: true,
    });
  },

  startNewGame: (difficultyArg, customSeed, skipNarration = false) => {
    const diff = difficultyArg ?? get().difficulty;
    const cfg = DIFFICULTY_CONFIGS[diff];
    const seed = customSeed ?? (get().seedInput || `${Date.now()}`);
    const maze = generatePalaceMaze({
      rows: cfg.mazeSize,
      cols: cfg.mazeSize,
      seed,
      requiredKeys: cfg.requiredKeys,
      ghostCount: cfg.ghostCount,
      loopRatio: 0.09,
      cellSize: 4.0,
    });

    const startPos = cellToWorld(maze.startCell, maze.cols, maze.cellSize, 1.65);
    liveRuntime.playerPos = startPos;
    liveRuntime.playerCell = maze.startCell;
    liveRuntime.playerYaw = 0;
    liveRuntime.playerPitch = 0;
    liveRuntime.lastNoiseCell = -1;
    liveRuntime.demoCameraOverride.active = false;
    liveRuntime.ghostPositions = {};

    const ghosts: GhostHUDState[] = maze.ghostSpawnCells.map((spawnCell, idx) => {
      const id = `ghost-${idx}`;
      const worldPos = cellToWorld(spawnCell, maze.cols, maze.cellSize, 0);
      liveRuntime.ghostPositions[id] = {
        pos: worldPos,
        yaw: 0,
        cell: spawnCell,
        state: 'PATROL',
        path: [],
        targetCell: spawnCell,
      };
      return {
        id,
        name: GHOST_NAMES[idx % GHOST_NAMES.length],
        state: 'PATROL',
        cellIndex: spawnCell,
        targetCell: spawnCell,
        path: [],
        lastMetrics: null,
        stunnedUntil: 0,
      };
    });

    const initialAStar = runAStar(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
      doors: maze.doors,
    });

    set({
      screen: 'playing',
      phase: skipNarration ? 'active' : 'intro_narration',
      difficulty: diff,
      seedInput: String(seed),
      maze,
      health: 100,
      stamina: 100,
      battery: 100,
      batteriesCount: diff === 'nightmare' ? 1 : 2,
      flashlightOn: true,
      isCrouching: false,
      isSprinting: false,
      isHiding: false,
      hidingSpotId: null,
      playerCell: maze.startCell,
      collectedKeys: [],
      collectedPickups: [],
      notesCollected: [],
      visitedCells: [maze.startCell],
      distanceTraveled: 0,
      hintsRemaining: cfg.maxHints,
      hintsUsed: 0,
      activeHintPath: [],
      activeHintTargetLabel: null,
      interactPrompt: null,
      statusMessage: null,
      activePuzzle: null,
      inventoryOpen: false,
      minimapVisible: cfg.minimapMode !== 'disabled',
      minimapExpanded: false,
      algoVisOpen: false,
      algoVisPaused: false,
      playerAStarMetrics: initialAStar,
      ghosts,
      dangerLevel: 0,
      lightningFlash: 0,
      distortion: 0,
      silenceActive: false,
      activeScareBanner: null,
      elapsedSeconds: 0,
      ghostEncounters: 0,
      finalScore: 0,
      routeEfficiencyPercent: 100,
    });
  },

  continueSavedGame: () => {
    const snap = loadSavedSnapshot();
    if (!snap) return;
    const cfg = DIFFICULTY_CONFIGS[snap.difficulty];
    const maze = generatePalaceMaze({
      rows: cfg.mazeSize,
      cols: cfg.mazeSize,
      seed: snap.seed,
      requiredKeys: cfg.requiredKeys,
      ghostCount: cfg.ghostCount,
      loopRatio: 0.09,
      cellSize: 4.0,
    });

    for (const door of maze.doors) {
      if (snap.unlockedDoors.includes(door.id)) door.isLocked = false;
      if (snap.openedDoors.includes(door.id)) door.isOpen = true;
    }
    for (const p of maze.puzzles) {
      if (snap.solvedPuzzles.includes(p.id)) p.solved = true;
    }

    const startPos = cellToWorld(snap.playerCell, maze.cols, maze.cellSize, 1.65);
    liveRuntime.playerPos = startPos;
    liveRuntime.playerCell = snap.playerCell;
    liveRuntime.ghostPositions = {};

    const ghosts: GhostHUDState[] = maze.ghostSpawnCells.map((spawnCell, idx) => {
      const id = `ghost-${idx}`;
      liveRuntime.ghostPositions[id] = {
        pos: cellToWorld(spawnCell, maze.cols, maze.cellSize, 0),
        yaw: 0,
        cell: spawnCell,
        state: 'PATROL',
        path: [],
        targetCell: spawnCell,
      };
      return {
        id,
        name: GHOST_NAMES[idx % GHOST_NAMES.length],
        state: 'PATROL',
        cellIndex: spawnCell,
        targetCell: spawnCell,
        path: [],
        lastMetrics: null,
        stunnedUntil: 0,
      };
    });

    const notesCollected = maze.pickups
      .filter((p) => p.type === 'note' && snap.collectedPickups.includes(p.id))
      .map((p) => ({ id: p.id, title: p.title, content: p.content ?? '' }));

    set({
      screen: 'playing',
      phase: 'active',
      difficulty: snap.difficulty,
      seedInput: String(snap.seed),
      maze,
      health: snap.health,
      stamina: snap.stamina,
      battery: snap.battery,
      batteriesCount: snap.batteriesCount,
      flashlightOn: true,
      isCrouching: false,
      isSprinting: false,
      isHiding: false,
      hidingSpotId: null,
      playerCell: snap.playerCell,
      collectedKeys: snap.collectedKeys,
      collectedPickups: snap.collectedPickups,
      notesCollected,
      visitedCells: snap.visitedCells,
      distanceTraveled: snap.distanceTraveled,
      hintsRemaining: snap.hintsRemaining,
      hintsUsed: snap.hintsUsed,
      elapsedSeconds: snap.elapsedSeconds,
      ghostEncounters: snap.ghostEncounters,
      ghosts,
      minimapVisible: cfg.minimapMode !== 'disabled',
      minimapExpanded: false,
      algoVisOpen: false,
      inventoryOpen: false,
      activePuzzle: null,
    });
  },

  saveCurrentGame: () => {
    const s = get();
    if (!s.maze) return;
    const snap: SavedGameSnapshot = {
      difficulty: s.difficulty,
      seed: s.maze.seed,
      health: s.health,
      stamina: s.stamina,
      battery: s.battery,
      batteriesCount: s.batteriesCount,
      playerCell: s.playerCell,
      collectedKeys: s.collectedKeys,
      collectedPickups: s.collectedPickups,
      openedDoors: s.maze.doors.filter((d) => d.isOpen).map((d) => d.id),
      unlockedDoors: s.maze.doors.filter((d) => !d.isLocked).map((d) => d.id),
      solvedPuzzles: s.maze.puzzles.filter((p) => p.solved).map((p) => p.id),
      visitedCells: s.visitedCells,
      elapsedSeconds: s.elapsedSeconds,
      distanceTraveled: s.distanceTraveled,
      hintsUsed: s.hintsUsed,
      hintsRemaining: s.hintsRemaining,
      ghostEncounters: s.ghostEncounters,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snap));
      set({ hasSavedGame: true, statusMessage: 'Progress inscribed into palace memory.' });
    } catch {
      // ignore
    }
  },

  beginActivePlay: () => {
    clearMobileInputState();
    set({ phase: 'active' });
  },
  pauseGame: () => {
    const s = get();
    clearMobileInputState();
    if (s.phase === 'active') set({ phase: 'paused', minimapExpanded: false });
  },
  resumeGame: () => {
    const s = get();
    clearMobileInputState();
    if (s.phase === 'paused') set({ phase: 'active' });
  },
  returnToMenu: () => {
    clearMobileInputState();
    liveRuntime.demoCameraOverride.active = false;
    liveRuntime.activeInteractable = null;
    set({
      screen: 'menu',
      phase: 'active',
      algoVisOpen: false,
      inventoryOpen: false,
      activePuzzle: null,
      minimapExpanded: false,
    });
  },

  setPlayerTelemetry: (cell, stamina, battery, isCrouching, isSprinting, distanceDelta) => {
    set((s) => {
      const visited = s.visitedCells.includes(cell) ? s.visitedCells : [...s.visitedCells, cell];
      let playerAStarMetrics = s.playerAStarMetrics;
      if (cell !== s.playerCell && s.maze) {
        playerAStarMetrics = runAStar(s.maze.cells, s.maze.rows, s.maze.cols, cell, s.maze.exitCell, {
          doors: s.maze.doors,
          respectClosedDoors: false,
        });
      }
      return {
        playerCell: cell,
        stamina,
        battery,
        isCrouching,
        isSprinting,
        visitedCells: visited,
        distanceTraveled: s.distanceTraveled + distanceDelta,
        playerAStarMetrics,
      };
    });
  },

  toggleFlashlight: () =>
    set((s) => {
      if (s.battery <= 0 && !DIFFICULTY_CONFIGS[s.difficulty].flashlightUnlimited) {
        return { flashlightOn: false, statusMessage: 'Battery depleted! Press R to replace.' };
      }
      return { flashlightOn: !s.flashlightOn };
    }),

  reloadBattery: () =>
    set((s) => {
      if (DIFFICULTY_CONFIGS[s.difficulty].flashlightUnlimited) {
        return { statusMessage: 'Royal lantern is eternal on Easy mode.' };
      }
      if (s.batteriesCount <= 0) {
        return { statusMessage: 'No spare lantern cells in inventory.' };
      }
      return {
        batteriesCount: s.batteriesCount - 1,
        battery: 100,
        flashlightOn: true,
        statusMessage: 'Replaced lantern cell (100%).',
      };
    }),

  toggleInventory: () => set((s) => ({ inventoryOpen: !s.inventoryOpen })),
  toggleMinimap: () =>
    set((s) => {
      if (DIFFICULTY_CONFIGS[s.difficulty].minimapMode === 'disabled') {
        return { statusMessage: 'Minimap is cursed and disabled on this difficulty.' };
      }
      return { minimapVisible: !s.minimapVisible, minimapExpanded: false };
    }),

  setMinimapExpanded: (expanded) => {
    const s = get();
    if (expanded && DIFFICULTY_CONFIGS[s.difficulty].minimapMode === 'disabled') {
      set({ statusMessage: 'Minimap is cursed and disabled on this difficulty.' });
      return;
    }
    if (expanded) {
      clearMobileInputState();
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    set({ minimapExpanded: expanded, minimapVisible: true });
  },

  toggleMinimapExpanded: () => {
    const s = get();
    if (DIFFICULTY_CONFIGS[s.difficulty].minimapMode === 'disabled') {
      set({ statusMessage: 'Minimap is cursed and disabled on this difficulty.' });
      return;
    }
    const next = !s.minimapExpanded;
    if (next) {
      clearMobileInputState();
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    set({ minimapExpanded: next, minimapVisible: true });
  },

  toggleAlgoVis: () => set((s) => ({ algoVisOpen: !s.algoVisOpen })),
  setAlgoVisPaused: (algoVisPaused) => set({ algoVisPaused }),
  setAlgoVisSpeed: (algoVisSpeed) => set({ algoVisSpeed }),
  stepAlgoVis: () => set((s) => ({ algoVisStepTick: s.algoVisStepTick + 1 })),

  setInteractPrompt: (interactPrompt) => set({ interactPrompt }),
  setActiveInteractable: (activeInteractable) => set({ activeInteractable }),
  pushStatusMessage: (statusMessage) => set({ statusMessage }),

  collectKey: (keyIndex, name) =>
    set((s) => {
      if (s.collectedKeys.includes(keyIndex)) return {};
      const nextKeys = [...s.collectedKeys, keyIndex];
      const total = s.maze?.keys.length ?? 0;
      return {
        collectedKeys: nextKeys,
        statusMessage:
          nextKeys.length >= total
            ? `Collected ${name}! All ${total} royal keys found — unlock the Singh Dwar Exit!`
            : `Collected ${name} (${nextKeys.length}/${total}).`,
      };
    }),

  collectPickup: (pickupId) =>
    set((s) => {
      if (s.collectedPickups.includes(pickupId) || !s.maze) return {};
      const pickup = s.maze.pickups.find((p) => p.id === pickupId);
      if (!pickup) return {};
      const nextPickups = [...s.collectedPickups, pickupId];

      if (pickup.type === 'battery') {
        return {
          collectedPickups: nextPickups,
          batteriesCount: s.batteriesCount + 1,
          statusMessage: 'Picked up a Brass Lantern Cell (press R to reload).',
        };
      }
      if (pickup.type === 'health') {
        return {
          collectedPickups: nextPickups,
          health: Math.min(100, s.health + 35),
          statusMessage: 'Drank Ayurvedic Elixir (+35 Health).',
        };
      }
      if (pickup.type === 'note') {
        return {
          collectedPickups: nextPickups,
          notesCollected: [
            ...s.notesCollected,
            { id: pickup.id, title: pickup.title, content: pickup.content ?? '' },
          ],
          statusMessage: `Discovered Note: "${pickup.title}" (Press Tab to read).`,
        };
      }
      return { collectedPickups: nextPickups };
    }),

  toggleDoor: (doorId) => {
    const s = get();
    if (!s.maze) return { changed: false };
    const door = s.maze.doors.find((d) => d.id === doorId);
    if (!door) return { changed: false };

    if (door.isLocked && door.requiredKeyIndex >= 0) {
      if (!s.collectedKeys.includes(door.requiredKeyIndex)) {
        const keySpec = s.maze.keys.find((k) => k.keyIndex === door.requiredKeyIndex);
        const msg = `Locked! Requires ${keySpec?.name ?? 'Royal Key'}.`;
        set({ statusMessage: msg });
        return { changed: false, lockedMessage: msg };
      }
      door.isLocked = false;
      door.isOpen = true;
      set({
        maze: { ...s.maze },
        statusMessage: `Unlocked ${door.label}!`,
      });
      return { changed: true };
    }

    door.isOpen = !door.isOpen;
    set({
      maze: { ...s.maze },
      statusMessage: door.isOpen ? 'Opened carved wooden door.' : 'Closed carved wooden door.',
    });
    return { changed: true };
  },

  enterHideSpot: (spotId) =>
    set({
      isHiding: true,
      hidingSpotId: spotId,
      flashlightOn: false,
      statusMessage: 'Hidden inside teak wardrobe. Press E to emerge.',
    }),

  exitHideSpot: () =>
    set({
      isHiding: false,
      hidingSpotId: null,
      statusMessage: 'Stepped out of the wardrobe.',
    }),

  openPuzzle: (puzzle) => set({ activePuzzle: puzzle }),
  closePuzzle: () => set({ activePuzzle: null }),

  solvePuzzle: (puzzleId) =>
    set((s) => {
      if (!s.maze) return {};
      const puzzle = s.maze.puzzles.find((p) => p.id === puzzleId);
      if (!puzzle || puzzle.solved) return { activePuzzle: null };
      puzzle.solved = true;

      if (puzzle.rewardType === 'ghost_stun') {
        const until = performance.now() + 10000;
        const stunnedGhosts = s.ghosts.map((g) => ({ ...g, stunnedUntil: until }));
        return {
          maze: { ...s.maze },
          activePuzzle: null,
          ghosts: stunnedGhosts,
          statusMessage: 'Sacred bell resonance! All palace spirits stunned for 10 seconds!',
        };
      }

      // hint_reveal
      const remainingKeys = s.maze.keys.filter((k) => !s.collectedKeys.includes(k.keyIndex));
      const dp = optimizeKeyCollection(
        s.maze.cells,
        s.maze.rows,
        s.maze.cols,
        s.playerCell,
        s.maze.exitCell,
        remainingKeys
      );
      return {
        maze: { ...s.maze },
        activePuzzle: null,
        activeHintPath: dp.fullPathCells,
        activeHintTargetLabel: remainingKeys.length > 0 ? 'DP Optimal Key & Exit Route' : 'Exit Route',
        statusMessage: 'Altar answered! Optimal escape path revealed on Minimap & Visualization (V).',
      };
    }),

  useEscapeHint: () =>
    set((s) => {
      if (!s.maze) return {};
      if (s.hintsRemaining === 0) {
        return { statusMessage: 'No escape hints remaining on this difficulty.' };
      }
      const remainingKeys = s.maze.keys.filter((k) => !s.collectedKeys.includes(k.keyIndex));
      const dp = optimizeKeyCollection(
        s.maze.cells,
        s.maze.rows,
        s.maze.cols,
        s.playerCell,
        s.maze.exitCell,
        remainingKeys,
        { doors: s.maze.doors, checkLockedDoors: true }
      );
      return {
        hintsRemaining: s.hintsRemaining > 0 ? s.hintsRemaining - 1 : -1,
        hintsUsed: s.hintsUsed + 1,
        activeHintPath: dp.fullPathCells,
        activeHintTargetLabel: `DP Optimal Route (${dp.optimalDistance} steps)`,
        statusMessage: `Bitmask DP Hint: Optimal remaining path is ${dp.optimalDistance} steps.`,
      };
    }),

  updateGhostHUD: (ghosts, dangerLevel) => set({ ghosts, dangerLevel }),

  incrementGhostEncounter: () => set((s) => ({ ghostEncounters: s.ghostEncounters + 1 })),

  applyPlayerDamage: (amount) => {
    const s = get();
    if (s.phase !== 'active' && s.screen !== 'demo') return;
    const nextHealth = Math.max(0, s.health - amount);
    if (nextHealth <= 0) {
      get().triggerGameOver();
    } else {
      set({
        health: nextHealth,
        distortion: Math.min(1, s.distortion + 0.65),
      });
    }
  },

  triggerHorrorEffect: (effect) =>
    set((s) => ({
      lightningFlash: effect.lightningFlash ?? s.lightningFlash,
      distortion: effect.distortion ?? s.distortion,
      silenceActive: effect.silenceActive ?? s.silenceActive,
      activeScareBanner: effect.banner !== undefined ? effect.banner : s.activeScareBanner,
    })),

  tickSecond: () =>
    set((s) => {
      if (s.phase !== 'active') return {};
      return {
        elapsedSeconds: s.elapsedSeconds + 1,
        lightningFlash: Math.max(0, s.lightningFlash - 0.35),
        distortion: Math.max(0, s.distortion - 0.25),
      };
    }),

  triggerVictory: () => {
    const s = get();
    if (!s.maze || s.phase === 'victory') return;
    const cfg = DIFFICULTY_CONFIGS[s.difficulty];
    const optimalWorldDist = Math.max(1, s.maze.optimalKeyOrderDistance * s.maze.cellSize);
    const actualDist = Math.max(optimalWorldDist, s.distanceTraveled);
    const efficiency = Math.min(100, Math.round((optimalWorldDist / actualDist) * 100));
    const timeBonus = Math.max(0, 1200 - s.elapsedSeconds * 2);
    const score = Math.round(
      (1000 + timeBonus + s.health * 5 + efficiency * 8 - s.hintsUsed * 100) * cfg.scoreMultiplier
    );

    const entry: LeaderboardEntry = {
      id: `${Date.now()}`,
      difficulty: s.difficulty,
      seed: s.maze.seed,
      completionTimeSec: s.elapsedSeconds,
      score: Math.max(100, score),
      efficiencyPercent: efficiency,
      hintsUsed: s.hintsUsed,
      dateIso: new Date().toISOString(),
    };

    const nextBoards = { ...s.leaderboards };
    nextBoards[s.difficulty] = [...(nextBoards[s.difficulty] || []), entry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    try {
      localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(nextBoards));
      localStorage.removeItem(SAVE_STORAGE_KEY);
      localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY);
    } catch {
      // ignore
    }

    set({
      phase: 'victory',
      minimapExpanded: false,
      finalScore: Math.max(100, score),
      routeEfficiencyPercent: efficiency,
      leaderboards: nextBoards,
      hasSavedGame: false,
    });
  },

  triggerGameOver: () => {
    const s = get();
    if (s.phase === 'gameover') return;
    const score = Math.round(
      s.collectedKeys.length * 250 + s.visitedCells.length * 10 + s.elapsedSeconds * 2
    );
    set({
      health: 0,
      phase: 'gameover',
      minimapExpanded: false,
      finalScore: score,
    });
  },

  setDemoStatus: (demoStepIndex, demoCaption, demoProgress) =>
    set({ demoStepIndex, demoCaption, demoProgress }),

  clearLeaderboards: () => {
    const empty: Record<DifficultyId, LeaderboardEntry[]> = {
      easy: [],
      normal: [],
      hard: [],
      nightmare: [],
    };
    try {
      localStorage.removeItem(LEADERBOARD_STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ leaderboards: empty });
  },
}));
