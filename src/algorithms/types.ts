export interface GridCoord {
  row: number;
  col: number;
}

export type Direction = 'N' | 'S' | 'E' | 'W';

export type RoomType =
  | 'corridor'
  | 'entrance'
  | 'darbar'
  | 'bedchamber'
  | 'temple'
  | 'courtyard'
  | 'vault'
  | 'underground'
  | 'exit_hall';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'nightmare';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  mazeSize: number;
  ghostCount: number;
  requiredKeys: number;
  ghostSpeed: number;
  ghostPatrolSpeed: number;
  flashlightUnlimited: boolean;
  batteryDrainRate: number; // % per second
  minimapMode: 'full' | 'partial' | 'disabled';
  maxHints: number; // -1 for unlimited
  staminaDrainRate: number;
  staminaRegenRate: number;
  scoreMultiplier: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    mazeSize: 15,
    ghostCount: 1,
    requiredKeys: 2,
    ghostSpeed: 2.9,
    ghostPatrolSpeed: 1.9,
    flashlightUnlimited: true,
    batteryDrainRate: 0,
    minimapMode: 'full',
    maxHints: -1,
    staminaDrainRate: 12,
    staminaRegenRate: 18,
    scoreMultiplier: 1.0,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    mazeSize: 21,
    ghostCount: 1,
    requiredKeys: 3,
    ghostSpeed: 3.7,
    ghostPatrolSpeed: 2.35,
    flashlightUnlimited: false,
    batteryDrainRate: 1.25,
    minimapMode: 'partial',
    maxHints: 3,
    staminaDrainRate: 18,
    staminaRegenRate: 14,
    scoreMultiplier: 1.5,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    mazeSize: 31,
    ghostCount: 2,
    requiredKeys: 4,
    ghostSpeed: 4.3,
    ghostPatrolSpeed: 2.75,
    flashlightUnlimited: false,
    batteryDrainRate: 1.8,
    minimapMode: 'disabled',
    maxHints: 1,
    staminaDrainRate: 24,
    staminaRegenRate: 11,
    scoreMultiplier: 2.2,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    mazeSize: 41,
    ghostCount: 3,
    requiredKeys: 5,
    ghostSpeed: 4.9,
    ghostPatrolSpeed: 3.1,
    flashlightUnlimited: false,
    batteryDrainRate: 2.6,
    minimapMode: 'disabled',
    maxHints: 0,
    staminaDrainRate: 30,
    staminaRegenRate: 8,
    scoreMultiplier: 3.2,
  },
};

export interface MazeEdge {
  u: number;
  v: number;
  uCoord: GridCoord;
  vCoord: GridCoord;
  directionFromU: Direction;
}

export interface MazeCell {
  index: number;
  row: number;
  col: number;
  walls: Record<Direction, boolean>;
  roomType: RoomType;
  traversalCost: number; // >= 1, used for Dijkstra weighted routing (danger/cursed tiles)
  isDangerZone: boolean;
  hasLamp: boolean;
  hasPortrait: boolean;
  hasMirror: boolean;
  hasStatue: boolean;
  hasCurtain: boolean;
  hasChandelier: boolean;
  hasFurniture: boolean;
}

export interface LockedDoorSpec {
  id: string;
  cellA: number;
  cellB: number;
  directionFromA: Direction;
  requiredKeyIndex: number; // 0..(K-1), or -1 for unlocked wooden door
  isLocked: boolean;
  isOpen: boolean;
  label: string;
}

export interface KeyItemSpec {
  id: string;
  keyIndex: number;
  name: string;
  cellIndex: number;
  coord: GridCoord;
  color: string;
}

export interface PickupSpec {
  id: string;
  type: 'battery' | 'health' | 'note' | 'relic';
  cellIndex: number;
  coord: GridCoord;
  title: string;
  content?: string;
}

export interface HidingSpotSpec {
  id: string;
  cellIndex: number;
  coord: GridCoord;
  facing: Direction;
}

export interface PuzzleSpec {
  id: string;
  cellIndex: number;
  coord: GridCoord;
  title: string;
  prompt: string;
  symbols: string[];
  solution: number[]; // indices of symbols
  rewardType: 'hint_reveal' | 'ghost_stun' | 'secret_door';
  solved: boolean;
}

export interface KruskalStep {
  stepIndex: number;
  edge: MazeEdge;
  accepted: boolean;
  isLoopEdge: boolean;
  rootU: number;
  rootV: number;
  componentsAfter: number;
  unionOperations: number;
  findOperations: number;
}

export interface KruskalMetrics {
  seed: number;
  rows: number;
  cols: number;
  vertices: number;
  candidateEdges: number;
  edgesAccepted: number;
  spanningTreeEdges: number;
  loopEdgesAdded: number;
  edgesRejected: number;
  unionOperations: number;
  findOperations: number;
  generationTimeMs: number;
  connectedComponents: number;
  finalPassageCount: number;
}

export interface GeneratedMaze {
  seed: number;
  rows: number;
  cols: number;
  cellSize: number; // world meters per cell
  cells: MazeCell[];
  startCell: number;
  exitCell: number;
  ghostSpawnCells: number[];
  keys: KeyItemSpec[];
  doors: LockedDoorSpec[];
  pickups: PickupSpec[];
  hidingSpots: HidingSpotSpec[];
  puzzles: PuzzleSpec[];
  metrics: KruskalMetrics;
  kruskalSteps?: KruskalStep[];
  validationPassed: boolean;
  optimalKeyOrderDistance: number;
  optimalKeyOrder: number[];
}

export interface PathfindingMetrics {
  algorithm: 'BFS' | 'Dijkstra' | 'A*';
  found: boolean;
  path: number[];
  pathCoords: GridCoord[];
  pathLength: number; // steps
  pathCost: number;
  nodesExplored: number;
  iterations: number;
  peakFrontierSize: number;
  executionTimeMs: number;
  memoryEstimateBytes: number;
  exploredOrder: number[];
  openSetSnapshot: number[];
  closedSetSnapshot: number[];
  frontierHistory?: number[][];
}

export interface KeyOptimizationResult {
  keyCount: number;
  keyOrder: number[]; // indices into keys array
  keyCellSequence: number[]; // [startCell, ...keyCells, exitCell]
  optimalDistance: number;
  greedyOrder: number[];
  greedyDistance: number;
  distanceSavings: number;
  savingsPercent: number;
  distanceMatrix: number[][]; // node 0 = start, 1..K = keys, K+1 = exit
  dpTable: number[][]; // [mask][lastKey]
  parentTable: number[][];
  statesEvaluated: number;
  executionTimeMs: number;
  usedStateSpaceFallback: boolean;
  fullPathCells: number[];
}
