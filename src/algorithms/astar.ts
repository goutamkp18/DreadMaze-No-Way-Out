import { buildDoorLookup, getNeighbors, indexToCoord, manhattanDistance } from './gridGraph';
import { PriorityQueue } from './priorityQueue';
import { LockedDoorSpec, MazeCell, PathfindingMetrics } from './types';

export interface AStarOptions {
  doors?: LockedDoorSpec[];
  respectClosedDoors?: boolean;
  ownedKeysMask?: number;
  weighted?: boolean;
  recordFrontierHistory?: boolean;
}

interface AStarEntry {
  node: number;
  g: number;
  f: number;
}

/**
 * A* Pathfinding Algorithm implemented from scratch:
 *   f(n) = g(n) + h(n)
 * Uses Manhattan distance heuristic (admissible and consistent for 4-directional
 * unit-cost and cost >= 1 grid navigation) and a Binary Min-Heap open set.
 */
export function runAStar(
  cells: MazeCell[],
  rows: number,
  cols: number,
  startCell: number,
  goalCell: number,
  options: AStarOptions = {}
): PathfindingMetrics {
  const t0 = performance.now();
  const total = rows * cols;
  const weighted = options.weighted ?? false;
  const doorLookup = options.doors ? buildDoorLookup(options.doors) : undefined;
  const goalCoord = indexToCoord(goalCell, cols);

  const gScore = new Float64Array(total).fill(Infinity);
  const fScore = new Float64Array(total).fill(Infinity);
  const closedSet = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);

  const openHeap = new PriorityQueue<AStarEntry>((a, b) => {
    if (a.f !== b.f) return a.f - b.f;
    // Tie-break toward higher g (closer to goal) for faster convergence
    return b.g - a.g;
  });

  const h0 = manhattanDistance(indexToCoord(startCell, cols), goalCoord);
  gScore[startCell] = 0;
  fScore[startCell] = h0;
  openHeap.push({ node: startCell, g: 0, f: h0 });

  const exploredOrder: number[] = [];
  const frontierHistory: number[][] = [];
  let iterations = 0;
  let found = false;

  while (!openHeap.isEmpty()) {
    const current = openHeap.pop()!;
    if (closedSet[current.node]) continue;

    closedSet[current.node] = 1;
    iterations++;
    exploredOrder.push(current.node);

    if (current.node === goalCell) {
      found = true;
      break;
    }

    const neighbors = getNeighbors(cells, rows, cols, current.node, {
      doorLookup,
      respectClosedDoors: options.respectClosedDoors,
      ownedKeysMask: options.ownedKeysMask,
      weighted,
    });

    for (const next of neighbors) {
      if (closedSet[next.index]) continue;

      const tentativeG = gScore[current.node] + next.cost;
      if (tentativeG < gScore[next.index]) {
        parent[next.index] = current.node;
        gScore[next.index] = tentativeG;
        const h = manhattanDistance(indexToCoord(next.index, cols), goalCoord);
        const f = tentativeG + h;
        fScore[next.index] = f;
        openHeap.push({ node: next.index, g: tentativeG, f });
      }
    }

    if (options.recordFrontierHistory) {
      const frontier: number[] = [];
      for (const entry of openHeap.toArray()) {
        if (!closedSet[entry.node]) frontier.push(entry.node);
      }
      frontierHistory.push(frontier);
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

  const openSetSnapshot: number[] = [];
  for (const entry of openHeap.toArray()) {
    if (!closedSet[entry.node]) openSetSnapshot.push(entry.node);
  }

  const executionTimeMs = performance.now() - t0;

  return {
    algorithm: 'A*',
    found,
    path,
    pathCoords: path.map((idx) => indexToCoord(idx, cols)),
    pathLength: Math.max(0, path.length - 1),
    pathCost: found ? gScore[goalCell] : Infinity,
    nodesExplored: exploredOrder.length,
    iterations,
    peakFrontierSize: Math.max(1, openHeap.peakSize),
    executionTimeMs,
    memoryEstimateBytes:
      gScore.byteLength +
      fScore.byteLength +
      closedSet.byteLength +
      parent.byteLength +
      Math.max(1, openHeap.peakSize) * 24,
    exploredOrder,
    openSetSnapshot,
    closedSetSnapshot: exploredOrder,
    frontierHistory: options.recordFrontierHistory ? frontierHistory : undefined,
  };
}
