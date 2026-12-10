import { buildDoorLookup, getNeighbors, indexToCoord } from './gridGraph';
import { KeyItemSpec, LockedDoorSpec, MazeCell, PathfindingMetrics } from './types';

export interface BFSOptions {
  doors?: LockedDoorSpec[];
  respectClosedDoors?: boolean;
  ownedKeysMask?: number;
  recordFrontierHistory?: boolean;
}

/**
 * Breadth-First Search (BFS) implemented from scratch.
 * Time Complexity: O(V + E), Space Complexity: O(V).
 * Guarantees minimum-step shortest path in unweighted graphs.
 */
export function runBFS(
  cells: MazeCell[],
  rows: number,
  cols: number,
  startCell: number,
  goalCell: number,
  options: BFSOptions = {}
): PathfindingMetrics {
  const t0 = performance.now();
  const total = rows * cols;
  const doorLookup = options.doors ? buildDoorLookup(options.doors) : undefined;

  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue: number[] = [];
  let head = 0;

  const exploredOrder: number[] = [];
  const frontierHistory: number[][] = [];
  let peakFrontierSize = 1;
  let iterations = 0;
  let found = false;

  visited[startCell] = 1;
  queue.push(startCell);

  while (head < queue.length) {
    const current = queue[head++];
    iterations++;
    exploredOrder.push(current);

    if (current === goalCell) {
      found = true;
      break;
    }

    const neighbors = getNeighbors(cells, rows, cols, current, {
      doorLookup,
      respectClosedDoors: options.respectClosedDoors,
      ownedKeysMask: options.ownedKeysMask,
      weighted: false,
    });

    for (const next of neighbors) {
      if (!visited[next.index]) {
        visited[next.index] = 1;
        parent[next.index] = current;
        queue.push(next.index);
      }
    }

    const remainingFrontier = queue.length - head;
    if (remainingFrontier > peakFrontierSize) {
      peakFrontierSize = remainingFrontier;
    }
    if (options.recordFrontierHistory) {
      frontierHistory.push(queue.slice(head));
    }
  }

  const path: number[] = [];
  if (found) {
    let curr = goalCell;
    while (curr !== -1) {
      path.push(curr);
      curr = parent[curr];
    }
    path.reverse();
  }

  const executionTimeMs = performance.now() - t0;
  const openSetSnapshot = queue.slice(head);
  const pathLength = Math.max(0, path.length - 1);

  return {
    algorithm: 'BFS',
    found,
    path,
    pathCoords: path.map((idx) => indexToCoord(idx, cols)),
    pathLength,
    pathCost: pathLength,
    nodesExplored: exploredOrder.length,
    iterations,
    peakFrontierSize,
    executionTimeMs,
    memoryEstimateBytes: visited.byteLength + parent.byteLength + peakFrontierSize * 8,
    exploredOrder,
    openSetSnapshot,
    closedSetSnapshot: exploredOrder,
    frontierHistory: options.recordFrontierHistory ? frontierHistory : undefined,
  };
}

/**
 * Computes reachability distances from `startCell` to all cells via BFS.
 * Used for connectivity validation and furthest-room placement.
 */
export function bfsDistanceMap(
  cells: MazeCell[],
  rows: number,
  cols: number,
  startCell: number,
  doors?: LockedDoorSpec[],
  ownedKeysMask?: number
): { distances: Int32Array; reachableCount: number; furthestCell: number; maxDistance: number } {
  const total = rows * cols;
  const distances = new Int32Array(total).fill(-1);
  const doorLookup = doors ? buildDoorLookup(doors) : undefined;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  distances[startCell] = 0;
  queue[tail++] = startCell;

  let reachableCount = 0;
  let furthestCell = startCell;
  let maxDistance = 0;

  while (head < tail) {
    const curr = queue[head++];
    reachableCount++;
    const d = distances[curr];
    if (d > maxDistance) {
      maxDistance = d;
      furthestCell = curr;
    }

    const neighbors = getNeighbors(cells, rows, cols, curr, {
      doorLookup,
      ownedKeysMask,
      weighted: false,
    });
    for (const next of neighbors) {
      if (distances[next.index] === -1) {
        distances[next.index] = d + 1;
        queue[tail++] = next.index;
      }
    }
  }

  return { distances, reachableCount, furthestCell, maxDistance };
}

/**
 * State-Space BFS incorporating collected key bitmask (cell, keysMask).
 * Validates that every required key can be collected and the exit can be unlocked
 * even when locked doors exist in the maze.
 */
export function validateLockedDoorProgression(
  cells: MazeCell[],
  rows: number,
  cols: number,
  startCell: number,
  exitCell: number,
  keys: KeyItemSpec[],
  doors: LockedDoorSpec[]
): {
  solvable: boolean;
  reachableKeys: number[];
  minStepsToExit: number;
  shortestEscapeSequence: number[];
} {
  const kCount = keys.length;
  const fullMask = (1 << kCount) - 1;
  const totalCells = rows * cols;
  const keyAtCell = new Map<number, number>();
  for (const key of keys) {
    keyAtCell.set(key.cellIndex, key.keyIndex);
  }

  const doorLookup = buildDoorLookup(doors);
  const numMasks = 1 << kCount;
  const visited = new Uint8Array(totalCells * numMasks);
  const parentState = new Int32Array(totalCells * numMasks).fill(-1);
  const queue: number[] = [];
  let head = 0;

  const encode = (cell: number, mask: number) => mask * totalCells + cell;
  let initialMask = 0;
  const startKey = keyAtCell.get(startCell);
  if (startKey !== undefined) {
    initialMask |= 1 << startKey;
  }

  const startState = encode(startCell, initialMask);
  visited[startState] = 1;
  queue.push(startState);

  const reachableKeysSet = new Set<number>();
  if (startKey !== undefined) reachableKeysSet.add(startKey);

  let exitStateFound = -1;
  let stepsToExit = -1;

  // Track depth lazily with separate array for exact step count
  const dist = new Int32Array(totalCells * numMasks).fill(-1);
  dist[startState] = 0;

  while (head < queue.length) {
    const state = queue[head++];
    const mask = Math.floor(state / totalCells);
    const cell = state % totalCells;
    const d = dist[state];

    if (cell === exitCell && mask === fullMask) {
      exitStateFound = state;
      stepsToExit = d;
      break;
    }

    const neighbors = getNeighbors(cells, rows, cols, cell, {
      doorLookup,
      ownedKeysMask: mask,
      weighted: false,
    });

    for (const next of neighbors) {
      let nextMask = mask;
      const foundKey = keyAtCell.get(next.index);
      if (foundKey !== undefined) {
        nextMask |= 1 << foundKey;
        reachableKeysSet.add(foundKey);
      }

      const nextState = encode(next.index, nextMask);
      if (!visited[nextState]) {
        visited[nextState] = 1;
        dist[nextState] = d + 1;
        parentState[nextState] = state;
        queue.push(nextState);
      }
    }
  }

  const shortestEscapeSequence: number[] = [];
  if (exitStateFound !== -1) {
    let curr = exitStateFound;
    while (curr !== -1) {
      shortestEscapeSequence.push(curr % totalCells);
      curr = parentState[curr];
    }
    shortestEscapeSequence.reverse();
  }

  return {
    solvable: exitStateFound !== -1 && reachableKeysSet.size === kCount,
    reachableKeys: Array.from(reachableKeysSet).sort((a, b) => a - b),
    minStepsToExit: stepsToExit,
    shortestEscapeSequence,
  };
}
