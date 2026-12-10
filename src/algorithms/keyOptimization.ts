import { bfsDistanceMap, runBFS, validateLockedDoorProgression } from './bfs';
import { runDijkstra } from './dijkstra';
import { KeyItemSpec, KeyOptimizationResult, LockedDoorSpec, MazeCell } from './types';

export interface KeyOptimizationOptions {
  doors?: LockedDoorSpec[];
  weighted?: boolean;
  /** If true, always evaluate if locked doors affect reachability and use state-space fallback if needed. */
  checkLockedDoors?: boolean;
}

/**
 * Bitmask Dynamic Programming for Optimal Key Collection:
 *   DP[visitedKeysMask][currentKey] = min traversal distance to collect keys in `visitedKeysMask`
 *   ending at `currentKey` (0 .. K-1).
 *
 * Time Complexity: O(K^2 * 2^K) excluding pairwise shortest-path preprocessing.
 * Also computes a Nearest-Key Greedy baseline for empirical comparison in Lab 3.
 */
export function optimizeKeyCollection(
  cells: MazeCell[],
  rows: number,
  cols: number,
  startCell: number,
  exitCell: number,
  keys: KeyItemSpec[],
  options: KeyOptimizationOptions = {}
): KeyOptimizationResult {
  const t0 = performance.now();
  const K = keys.length;
  const weighted = options.weighted ?? false;
  const doors = options.doors ?? [];

  if (K === 0) {
    const direct = weighted
      ? runDijkstra(cells, rows, cols, startCell, exitCell, { doors, weighted: true })
      : runBFS(cells, rows, cols, startCell, exitCell, { doors });
    return {
      keyCount: 0,
      keyOrder: [],
      keyCellSequence: [startCell, exitCell],
      optimalDistance: direct.found ? direct.pathCost : Infinity,
      greedyOrder: [],
      greedyDistance: direct.found ? direct.pathCost : Infinity,
      distanceSavings: 0,
      savingsPercent: 0,
      distanceMatrix: [[0, direct.pathCost], [direct.pathCost, 0]],
      dpTable: [],
      parentTable: [],
      statesEvaluated: 0,
      executionTimeMs: performance.now() - t0,
      usedStateSpaceFallback: false,
      fullPathCells: direct.path,
    };
  }

  // Nodes: 0 = start, 1..K = keys, K+1 = exit
  const totalNodes = K + 2;
  const nodeCells = [startCell, ...keys.map((k) => k.cellIndex), exitCell];
  const distanceMatrix: number[][] = Array.from({ length: totalNodes }, () =>
    new Array<number>(totalNodes).fill(Infinity)
  );

  // Pairwise shortest paths (ignoring locked doors first to test static graph reachability)
  let anyUnreachableWithoutDoors = false;
  for (let i = 0; i < totalNodes; i++) {
    distanceMatrix[i][i] = 0;
    if (!weighted) {
      const { distances } = bfsDistanceMap(
        cells,
        rows,
        cols,
        nodeCells[i],
        options.checkLockedDoors ? doors : undefined,
        0
      );
      for (let j = 0; j < totalNodes; j++) {
        const d = distances[nodeCells[j]];
        if (d >= 0) {
          distanceMatrix[i][j] = d;
        } else if (i !== j) {
          anyUnreachableWithoutDoors = true;
        }
      }
    } else {
      for (let j = i + 1; j < totalNodes; j++) {
        const res = runDijkstra(cells, rows, cols, nodeCells[i], nodeCells[j], {
          doors: options.checkLockedDoors ? doors : undefined,
          ownedKeysMask: 0,
          weighted: true,
        });
        if (res.found) {
          distanceMatrix[i][j] = res.pathCost;
          distanceMatrix[j][i] = res.pathCost;
        } else {
          anyUnreachableWithoutDoors = true;
        }
      }
    }
  }

  // If locked doors block static reachability, evaluate full static matrix (unlocked graph) for DP table
  // and also run state-space (cell, keysMask) BFS for exact locked-door feasibility
  let usedStateSpaceFallback = false;
  let stateSpaceEscapePath: number[] | null = null;
  let stateSpaceSteps = Infinity;

  if (options.checkLockedDoors && doors.some((d) => d.isLocked) && anyUnreachableWithoutDoors) {
    const ss = validateLockedDoorProgression(cells, rows, cols, startCell, exitCell, keys, doors);
    if (ss.solvable) {
      usedStateSpaceFallback = true;
      stateSpaceEscapePath = ss.shortestEscapeSequence;
      stateSpaceSteps = ss.minStepsToExit;
    }
    // Recompute static unweighted distances (assuming unlocked doors) so DP table remains meaningful
    for (let i = 0; i < totalNodes; i++) {
      const { distances } = bfsDistanceMap(cells, rows, cols, nodeCells[i]);
      for (let j = 0; j < totalNodes; j++) {
        const d = distances[nodeCells[j]];
        distanceMatrix[i][j] = d >= 0 ? d : Infinity;
      }
    }
  }

  const numMasks = 1 << K;
  const dpTable: number[][] = Array.from({ length: numMasks }, () =>
    new Array<number>(K).fill(Infinity)
  );
  const parentTable: number[][] = Array.from({ length: numMasks }, () =>
    new Array<number>(K).fill(-1)
  );

  let statesEvaluated = 0;

  // Base cases: start (node 0) -> key i (node i + 1)
  for (let i = 0; i < K; i++) {
    const mask = 1 << i;
    dpTable[mask][i] = distanceMatrix[0][i + 1];
    statesEvaluated++;
  }

  // Transitions: DP[nextMask][nextKey] = min(DP[mask][lastKey] + dist(lastKey, nextKey))
  for (let mask = 1; mask < numMasks; mask++) {
    for (let lastKey = 0; lastKey < K; lastKey++) {
      if ((mask & (1 << lastKey)) === 0) continue;
      const currentCost = dpTable[mask][lastKey];
      if (!Number.isFinite(currentCost)) continue;

      for (let nextKey = 0; nextKey < K; nextKey++) {
        if ((mask & (1 << nextKey)) !== 0) continue;
        const nextMask = mask | (1 << nextKey);
        const cand = currentCost + distanceMatrix[lastKey + 1][nextKey + 1];
        statesEvaluated++;
        if (cand < dpTable[nextMask][nextKey]) {
          dpTable[nextMask][nextKey] = cand;
          parentTable[nextMask][nextKey] = lastKey;
        }
      }
    }
  }

  // Finish at exit (node K + 1)
  const fullMask = numMasks - 1;
  let bestLastKey = -1;
  let optimalDistance = Infinity;
  for (let lastKey = 0; lastKey < K; lastKey++) {
    const totalCost = dpTable[fullMask][lastKey] + distanceMatrix[lastKey + 1][K + 1];
    if (totalCost < optimalDistance) {
      optimalDistance = totalCost;
      bestLastKey = lastKey;
    }
  }

  const keyOrder: number[] = [];
  if (bestLastKey !== -1) {
    let currMask = fullMask;
    let currKey = bestLastKey;
    while (currKey !== -1) {
      keyOrder.push(currKey);
      const prevKey = parentTable[currMask][currKey];
      currMask ^= 1 << currKey;
      currKey = prevKey;
    }
    keyOrder.reverse();
  }

  // Nearest-Key Greedy comparison
  const greedyOrder: number[] = [];
  let greedyDistance = 0;
  let greedyCurrentNode = 0;
  let greedyVisitedMask = 0;
  for (let step = 0; step < K; step++) {
    let nearestKey = -1;
    let nearestDist = Infinity;
    for (let candidate = 0; candidate < K; candidate++) {
      if ((greedyVisitedMask & (1 << candidate)) !== 0) continue;
      const d = distanceMatrix[greedyCurrentNode][candidate + 1];
      if (d < nearestDist) {
        nearestDist = d;
        nearestKey = candidate;
      }
    }
    if (nearestKey === -1) {
      greedyDistance = Infinity;
      break;
    }
    greedyDistance += nearestDist;
    greedyOrder.push(nearestKey);
    greedyVisitedMask |= 1 << nearestKey;
    greedyCurrentNode = nearestKey + 1;
  }
  if (Number.isFinite(greedyDistance)) {
    greedyDistance += distanceMatrix[greedyCurrentNode][K + 1];
  }

  // Build full cell-by-cell path sequence
  const keyCellSequence = [startCell, ...keyOrder.map((idx) => keys[idx].cellIndex), exitCell];
  let fullPathCells: number[] = [];

  if (usedStateSpaceFallback && stateSpaceEscapePath) {
    fullPathCells = stateSpaceEscapePath;
    optimalDistance = stateSpaceSteps;
  } else if (keyOrder.length === K) {
    for (let s = 0; s < keyCellSequence.length - 1; s++) {
      const seg = weighted
        ? runDijkstra(cells, rows, cols, keyCellSequence[s], keyCellSequence[s + 1], { weighted: true })
        : runBFS(cells, rows, cols, keyCellSequence[s], keyCellSequence[s + 1]);
      if (s === 0) {
        fullPathCells.push(...seg.path);
      } else {
        fullPathCells.push(...seg.path.slice(1));
      }
    }
  }

  const distanceSavings =
    Number.isFinite(greedyDistance) && Number.isFinite(optimalDistance)
      ? Math.max(0, greedyDistance - optimalDistance)
      : 0;
  const savingsPercent =
    Number.isFinite(greedyDistance) && greedyDistance > 0
      ? (distanceSavings / greedyDistance) * 100
      : 0;

  return {
    keyCount: K,
    keyOrder,
    keyCellSequence,
    optimalDistance,
    greedyOrder,
    greedyDistance,
    distanceSavings,
    savingsPercent,
    distanceMatrix,
    dpTable,
    parentTable,
    statesEvaluated,
    executionTimeMs: performance.now() - t0,
    usedStateSpaceFallback,
    fullPathCells,
  };
}
