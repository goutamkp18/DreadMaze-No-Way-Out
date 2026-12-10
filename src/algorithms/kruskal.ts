import { bfsDistanceMap, validateLockedDoorProgression } from './bfs';
import { DisjointSet } from './disjointSet';
import { edgeKey, indexToCoord, OPPOSITE_DIR } from './gridGraph';
import { optimizeKeyCollection } from './keyOptimization';
import { hashSeed, SeededRNG } from './prng';
import {
  Direction,
  GeneratedMaze,
  HidingSpotSpec,
  KeyItemSpec,
  KruskalStep,
  LockedDoorSpec,
  MazeCell,
  MazeEdge,
  PickupSpec,
  PuzzleSpec,
  RoomType,
} from './types';

export interface GenerateMazeOptions {
  rows: number;
  cols: number;
  seed: number | string;
  requiredKeys?: number;
  ghostCount?: number;
  loopRatio?: number;
  cellSize?: number;
  recordSteps?: boolean;
}

const KEY_NAMES = [
  'Surya Brass Key',
  'Chandra Silver Key',
  'Mandir Copper Key',
  'Rani Emerald Key',
  'Maharaja Gold Key',
];

const KEY_COLORS = ['#e09f3e', '#d9e3f0', '#d97757', '#3fb984', '#f5cb5c'];

const LORE_NOTES: Array<{ title: string; content: string }> = [
  {
    title: 'Royal Chronicler — Entry I',
    content:
      'Maharaja Virendra sealed the sandstone wings at midnight. The architect swore the corridors shift when the lamps die.',
  },
  {
    title: 'Maidservant’s Torn Diary',
    content:
      'Rajkumari Chhaya still walks the Darbar wing with her anklet bells. Never sprint near the red carpets; she hears every step.',
  },
  {
    title: 'Temple Priest’s Warning',
    content:
      'The teak wardrobes in the side chambers are blessed with sandalwood ash. Step inside and hold your breath if the heartbeat rises.',
  },
  {
    title: 'Architect’s Blueprint Margin',
    content:
      'Only the ancient royal keys unlock the great Singh Dwar exit. Closing wooden doors behind you forces the spirit to seek a longer path.',
  },
  {
    title: 'Queen’s Final Letter',
    content:
      'Do not trust the antique mirrors in the underground passages. What moves in the glass is not your reflection.',
  },
];

const PUZZLE_DATA: Array<{
  title: string;
  prompt: string;
  symbols: string[];
  solution: number[];
  rewardType: 'hint_reveal' | 'ghost_stun';
}> = [
  {
    title: 'Navagraha Sandstone Altar',
    prompt: 'Align the royal crest sequence etched on the palace pillars: Sun → Crescent → Lotus.',
    symbols: ['☀ Sun', '☽ Crescent', '❀ Lotus', '⚔ Sword'],
    solution: [0, 1, 2],
    rewardType: 'hint_reveal',
  },
  {
    title: 'Garbhagriha Bell Seal',
    prompt: 'Strike the sacred temple motifs in ascending order: Flame → Trident → Crown.',
    symbols: ['🔱 Trident', '🔥 Flame', '👑 Crown', '🐍 Serpent'],
    solution: [1, 0, 2],
    rewardType: 'ghost_stun',
  },
];

function createEmptyCell(index: number, row: number, col: number): MazeCell {
  return {
    index,
    row,
    col,
    walls: { N: true, S: true, E: true, W: true },
    roomType: 'corridor',
    traversalCost: 1,
    isDangerZone: false,
    hasLamp: false,
    hasPortrait: false,
    hasMirror: false,
    hasStatue: false,
    hasCurtain: false,
    hasChandelier: false,
    hasFurniture: false,
  };
}

/**
 * Generates a complete, validated palace maze using Randomized Kruskal's Algorithm
 * with Union by Rank and Path Compression.
 */
export function generatePalaceMaze(options: GenerateMazeOptions): GeneratedMaze {
  const rows = Math.max(5, options.rows);
  const cols = Math.max(5, options.cols);
  const numericSeed = hashSeed(options.seed);
  const rng = new SeededRNG(numericSeed);
  const cellSize = options.cellSize ?? 4.0;
  const loopRatio = options.loopRatio ?? 0.08;
  const requiredKeys = options.requiredKeys ?? 3;
  const ghostCount = options.ghostCount ?? 1;

  const t0 = performance.now();
  const totalVertices = rows * cols;
  const cells: MazeCell[] = new Array(totalVertices);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      cells[idx] = createEmptyCell(idx, r, c);
    }
  }

  // Generate all candidate edges (grid adjacency)
  const candidateEdges: MazeEdge[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = r * cols + c;
      if (r + 1 < rows) {
        const v = (r + 1) * cols + c;
        candidateEdges.push({
          u,
          v,
          uCoord: { row: r, col: c },
          vCoord: { row: r + 1, col: c },
          directionFromU: 'S',
        });
      }
      if (c + 1 < cols) {
        const v = r * cols + (c + 1);
        candidateEdges.push({
          u,
          v,
          uCoord: { row: r, col: c },
          vCoord: { row: r, col: c + 1 },
          directionFromU: 'E',
        });
      }
    }
  }

  rng.shuffle(candidateEdges);

  const dsu = new DisjointSet(totalVertices);
  const kruskalSteps: KruskalStep[] | undefined = options.recordSteps ? [] : undefined;
  const rejectedEdges: MazeEdge[] = [];
  const carvedEdges: MazeEdge[] = [];

  let spanningTreeEdges = 0;
  let edgesRejected = 0;
  let stepCounter = 0;

  const openWall = (edge: MazeEdge) => {
    const dirU = edge.directionFromU;
    const dirV = OPPOSITE_DIR[dirU];
    cells[edge.u].walls[dirU] = false;
    cells[edge.v].walls[dirV] = false;
    carvedEdges.push(edge);
  };

  // Phase 1: Spanning tree via Kruskal's Algorithm
  for (const edge of candidateEdges) {
    const { merged, rootA, rootB } = dsu.union(edge.u, edge.v);
    if (merged) {
      openWall(edge);
      spanningTreeEdges++;
    } else {
      edgesRejected++;
      rejectedEdges.push(edge);
    }

    if (kruskalSteps) {
      kruskalSteps.push({
        stepIndex: stepCounter++,
        edge,
        accepted: merged,
        isLoopEdge: false,
        rootU: rootA,
        rootV: rootB,
        componentsAfter: dsu.components,
        unionOperations: dsu.unionOperations,
        findOperations: dsu.findOperations,
      });
    }

    if (dsu.components === 1) {
      // Remaining edges can still be added to rejectedEdges for loop selection
      break;
    }
  }

  // Collect remaining unvisited candidate edges into rejectedEdges pool
  const processedCount = spanningTreeEdges + edgesRejected;
  for (let i = processedCount; i < candidateEdges.length; i++) {
    rejectedEdges.push(candidateEdges[i]);
  }

  // Phase 2: Controlled loop edges for cat-and-mouse stealth routes
  let loopEdgesAdded = 0;
  if (loopRatio > 0 && rejectedEdges.length > 0) {
    const targetLoops = Math.min(
      rejectedEdges.length,
      Math.max(1, Math.floor(rejectedEdges.length * loopRatio))
    );
    rng.shuffle(rejectedEdges);
    for (let i = 0; i < targetLoops; i++) {
      const loopEdge = rejectedEdges[i];
      openWall(loopEdge);
      loopEdgesAdded++;
      if (kruskalSteps) {
        kruskalSteps.push({
          stepIndex: stepCounter++,
          edge: loopEdge,
          accepted: true,
          isLoopEdge: true,
          rootU: 0,
          rootV: 0,
          componentsAfter: dsu.components,
          unionOperations: dsu.unionOperations,
          findOperations: dsu.findOperations,
        });
      }
    }
  }

  const generationTimeMs = performance.now() - t0;

  // Start at top-left Entrance Hall, Exit at BFS-furthest cell
  const startCell = 0;
  const baseBfs = bfsDistanceMap(cells, rows, cols, startCell);
  const exitCell = baseBfs.furthestCell;

  // Assign royal room types and architectural props
  const specialRoomTypes: RoomType[] = [
    'darbar',
    'bedchamber',
    'temple',
    'courtyard',
    'vault',
    'underground',
  ];

  for (let i = 0; i < totalVertices; i++) {
    const cell = cells[i];
    if (i === startCell) {
      cell.roomType = 'entrance';
      cell.hasLamp = true;
      cell.hasPortrait = true;
      continue;
    }
    if (i === exitCell) {
      cell.roomType = 'exit_hall';
      cell.hasChandelier = true;
      cell.hasLamp = true;
      continue;
    }

    const openCount = (['N', 'S', 'E', 'W'] as Direction[]).filter((d) => !cell.walls[d]).length;
    if (openCount >= 3 && rng.next() < 0.45) {
      cell.roomType = rng.pick(specialRoomTypes);
      cell.hasChandelier = rng.next() < 0.65;
      cell.hasStatue = cell.roomType === 'temple' || cell.roomType === 'courtyard';
      cell.hasFurniture = cell.roomType === 'bedchamber' || cell.roomType === 'darbar';
    } else if (openCount === 1 && rng.next() < 0.55) {
      cell.roomType = rng.pick(['bedchamber', 'vault', 'underground']);
      cell.hasMirror = rng.next() < 0.45;
      cell.hasPortrait = rng.next() < 0.5;
    }

    cell.hasLamp = rng.next() < 0.24;
    cell.hasCurtain = rng.next() < 0.22;
    if (!cell.hasPortrait && rng.next() < 0.16) cell.hasPortrait = true;
    if (!cell.hasFurniture && rng.next() < 0.14) cell.hasFurniture = true;

    // Danger zones (cursed/blood-stained corridors with higher Dijkstra traversal cost)
    const distFromStart = baseBfs.distances[i];
    if (distFromStart > 3 && i !== exitCell && rng.next() < 0.16) {
      cell.isDangerZone = true;
      cell.traversalCost = rng.nextInt(3, 6);
    }
  }

  // Spread key placements across distinct cells away from start and exit
  const candidateKeyCells: number[] = [];
  for (let i = 0; i < totalVertices; i++) {
    if (i === startCell || i === exitCell) continue;
    if (baseBfs.distances[i] >= Math.max(3, Math.floor(baseBfs.maxDistance * 0.2))) {
      candidateKeyCells.push(i);
    }
  }
  rng.shuffle(candidateKeyCells);

  const selectedKeyCells: number[] = [];
  const minSeparation = Math.max(3, Math.floor((rows + cols) / (requiredKeys + 2)));
  for (const cand of candidateKeyCells) {
    if (selectedKeyCells.length >= requiredKeys) break;
    const candCoord = indexToCoord(cand, cols);
    const farEnough = selectedKeyCells.every((chosen) => {
      const cCoord = indexToCoord(chosen, cols);
      return Math.abs(cCoord.row - candCoord.row) + Math.abs(cCoord.col - candCoord.col) >= minSeparation;
    });
    if (farEnough) {
      selectedKeyCells.push(cand);
    }
  }
  // Fallback if grid is compact
  for (const cand of candidateKeyCells) {
    if (selectedKeyCells.length >= requiredKeys) break;
    if (!selectedKeyCells.includes(cand)) selectedKeyCells.push(cand);
  }

  const keys: KeyItemSpec[] = selectedKeyCells.map((cellIndex, kIdx) => ({
    id: `key-${kIdx}`,
    keyIndex: kIdx,
    name: KEY_NAMES[kIdx % KEY_NAMES.length],
    cellIndex,
    coord: indexToCoord(cellIndex, cols),
    color: KEY_COLORS[kIdx % KEY_COLORS.length],
  }));

  // Place interactive wooden doors (some unlocked, 1-2 locked on safe edges)
  const doors: LockedDoorSpec[] = [];
  const occupiedDoorEdges = new Set<string>();
  const shuffledEdges = rng.shuffle(carvedEdges.slice());

  const desiredUnlockedDoors = Math.min(Math.max(4, Math.floor(rows * 0.45)), shuffledEdges.length);
  for (const edge of shuffledEdges) {
    if (doors.length >= desiredUnlockedDoors) break;
    if (edge.u === startCell || edge.v === startCell || edge.u === exitCell || edge.v === exitCell) {
      continue;
    }
    const ek = edgeKey(edge.u, edge.v);
    if (occupiedDoorEdges.has(ek)) continue;
    occupiedDoorEdges.add(ek);
    doors.push({
      id: `door-${doors.length}`,
      cellA: edge.u,
      cellB: edge.v,
      directionFromA: edge.directionFromU,
      requiredKeyIndex: -1,
      isLocked: false,
      isOpen: false,
      label: 'Carved Teak Door',
    });
  }

  // Safely attempt to lock up to 2 doors using earlier keys, validating with State-Space BFS
  let lockedCount = 0;
  const maxLocked = Math.min(2, Math.max(0, keys.length - 1));
  for (const door of doors) {
    if (lockedCount >= maxLocked) break;
    const reqKey = lockedCount; // requires Key 0 or Key 1
    door.isLocked = true;
    door.requiredKeyIndex = reqKey;
    door.label = `Locked ${KEY_NAMES[reqKey]} Door`;

    const check = validateLockedDoorProgression(
      cells,
      rows,
      cols,
      startCell,
      exitCell,
      keys,
      doors
    );
    if (check.solvable) {
      lockedCount++;
    } else {
      // Revert to unlocked door if locking this edge creates a deadlock
      door.isLocked = false;
      door.requiredKeyIndex = -1;
      door.label = 'Carved Teak Door';
    }
  }

  // Place Ghost spawn cells far from startCell
  const minGhostDist = Math.max(5, Math.floor(baseBfs.maxDistance * 0.55));
  const ghostCandidates: number[] = [];
  for (let i = 0; i < totalVertices; i++) {
    if (i === startCell || i === exitCell) continue;
    if (baseBfs.distances[i] >= minGhostDist) {
      ghostCandidates.push(i);
    }
  }
  rng.shuffle(ghostCandidates);
  const ghostSpawnCells: number[] = [];
  for (let g = 0; g < ghostCount; g++) {
    ghostSpawnCells.push(ghostCandidates[g % Math.max(1, ghostCandidates.length)] ?? exitCell);
  }

  // Place Hiding Spots (wardrobes), Pickups (batteries, health, lore notes), and Puzzles
  const reservedCells = new Set<number>([startCell, exitCell, ...selectedKeyCells]);
  const hidingSpots: HidingSpotSpec[] = [];
  const pickups: PickupSpec[] = [];
  const puzzles: PuzzleSpec[] = [];

  const availableCells: number[] = [];
  for (let i = 0; i < totalVertices; i++) {
    if (!reservedCells.has(i)) availableCells.push(i);
  }
  rng.shuffle(availableCells);

  const targetHiding = Math.max(3, Math.floor((rows * cols) / 65));
  const targetBatteries = Math.max(3, Math.floor((rows * cols) / 55));
  const targetHealth = Math.max(2, Math.floor((rows * cols) / 90));
  const targetNotes = Math.min(LORE_NOTES.length, Math.max(3, Math.floor(rows / 5)));

  let cursor = 0;
  for (let i = 0; i < targetHiding && cursor < availableCells.length; i++, cursor++) {
    const cellIdx = availableCells[cursor];
    const cell = cells[cellIdx];
    const closedDir = (['N', 'S', 'E', 'W'] as Direction[]).find((d) => cell.walls[d]) ?? 'N';
    hidingSpots.push({
      id: `wardrobe-${i}`,
      cellIndex: cellIdx,
      coord: indexToCoord(cellIdx, cols),
      facing: OPPOSITE_DIR[closedDir],
    });
  }

  for (let i = 0; i < targetBatteries && cursor < availableCells.length; i++, cursor++) {
    const cellIdx = availableCells[cursor];
    pickups.push({
      id: `battery-${i}`,
      type: 'battery',
      cellIndex: cellIdx,
      coord: indexToCoord(cellIdx, cols),
      title: 'Brass Lantern Cell',
    });
  }

  for (let i = 0; i < targetHealth && cursor < availableCells.length; i++, cursor++) {
    const cellIdx = availableCells[cursor];
    pickups.push({
      id: `health-${i}`,
      type: 'health',
      cellIndex: cellIdx,
      coord: indexToCoord(cellIdx, cols),
      title: 'Ayurvedic Healing Elixir',
    });
  }

  for (let i = 0; i < targetNotes && cursor < availableCells.length; i++, cursor++) {
    const cellIdx = availableCells[cursor];
    const note = LORE_NOTES[i % LORE_NOTES.length];
    pickups.push({
      id: `note-${i}`,
      type: 'note',
      cellIndex: cellIdx,
      coord: indexToCoord(cellIdx, cols),
      title: note.title,
      content: note.content,
    });
  }

  for (let i = 0; i < PUZZLE_DATA.length && cursor < availableCells.length; i++, cursor++) {
    const cellIdx = availableCells[cursor];
    const p = PUZZLE_DATA[i];
    puzzles.push({
      id: `puzzle-${i}`,
      cellIndex: cellIdx,
      coord: indexToCoord(cellIdx, cols),
      title: p.title,
      prompt: p.prompt,
      symbols: p.symbols,
      solution: p.solution,
      rewardType: p.rewardType,
      solved: false,
    });
  }

  // Final validation & DP key order computation
  const finalValidation = validateLockedDoorProgression(
    cells,
    rows,
    cols,
    startCell,
    exitCell,
    keys,
    doors
  );

  const dpResult = optimizeKeyCollection(cells, rows, cols, startCell, exitCell, keys, {
    doors,
    checkLockedDoors: true,
  });

  const validationPassed = baseBfs.reachableCount === totalVertices && finalValidation.solvable;

  return {
    seed: numericSeed,
    rows,
    cols,
    cellSize,
    cells,
    startCell,
    exitCell,
    ghostSpawnCells,
    keys,
    doors,
    pickups,
    hidingSpots,
    puzzles,
    metrics: {
      seed: numericSeed,
      rows,
      cols,
      vertices: totalVertices,
      candidateEdges: candidateEdges.length,
      edgesAccepted: spanningTreeEdges + loopEdgesAdded,
      spanningTreeEdges,
      loopEdgesAdded,
      edgesRejected: candidateEdges.length - spanningTreeEdges,
      unionOperations: dsu.unionOperations,
      findOperations: dsu.findOperations,
      generationTimeMs,
      connectedComponents: dsu.components,
      finalPassageCount: carvedEdges.length,
    },
    kruskalSteps,
    validationPassed,
    optimalKeyOrderDistance: dpResult.optimalDistance,
    optimalKeyOrder: dpResult.keyOrder,
  };
}
