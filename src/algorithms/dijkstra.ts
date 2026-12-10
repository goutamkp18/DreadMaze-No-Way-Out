import { buildDoorLookup, getNeighbors, indexToCoord } from './gridGraph';
import { PriorityQueue } from './priorityQueue';
import { LockedDoorSpec, MazeCell, PathfindingMetrics } from './types';

export interface DijkstraOptions {
  doors?: LockedDoorSpec[];
  respectClosedDoors?: boolean;
  ownedKeysMask?: number;
  weighted?: boolean;
  recordFrontierHistory?: boolean;
}

interface HeapEntry {
  node: number;
  dist: number;
}

/**
 * Dijkstra's Shortest-Path Algorithm implemented from scratch using a Binary Min-Heap.
 * Time Complexity: O((V + E) log V), Space Complexity: O(V).
 * Handles nonnegative corridor distances and danger/traversal penalties.
 */
export function runDijkstra(
  cells: MazeCell[],
  rows: number,
  cols: number,
  startCell: number,
  goalCell: number,
  options: DijkstraOptions = {}
): PathfindingMetrics {
  const t0 = performance.now();
  const total = rows * cols;
  const weighted = options.weighted ?? true;
  const doorLookup = options.doors ? buildDoorLookup(options.doors) : undefined;

  const dist = new Float64Array(total).fill(Infinity);
  const visited = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const pq = new PriorityQueue<HeapEntry>((a, b) => a.dist - b.dist);

  dist[startCell] = 0;
  pq.push({ node: startCell, dist: 0 });

  const exploredOrder: number[] = [];
  const frontierHistory: number[][] = [];
  let iterations = 0;
  let found = false;

  while (!pq.isEmpty()) {
    const current = pq.pop()!;
    if (visited[current.node]) continue;

    visited[current.node] = 1;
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
      if (visited[next.index]) continue;
      const alt = current.dist + next.cost;
      if (alt < dist[next.index]) {
        dist[next.index] = alt;
        parent[next.index] = current.node;
        pq.push({ node: next.index, dist: alt });
      }
    }

    if (options.recordFrontierHistory) {
      const openNodes: number[] = [];
      for (const entry of pq.toArray()) {
        if (!visited[entry.node]) openNodes.push(entry.node);
      }
      frontierHistory.push(openNodes);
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
  for (const entry of pq.toArray()) {
    if (!visited[entry.node]) openSetSnapshot.push(entry.node);
  }

  const executionTimeMs = performance.now() - t0;

  return {
    algorithm: 'Dijkstra',
    found,
    path,
    pathCoords: path.map((idx) => indexToCoord(idx, cols)),
    pathLength: Math.max(0, path.length - 1),
    pathCost: found ? dist[goalCell] : Infinity,
    nodesExplored: exploredOrder.length,
    iterations,
    peakFrontierSize: Math.max(1, pq.peakSize),
    executionTimeMs,
    memoryEstimateBytes:
      dist.byteLength + visited.byteLength + parent.byteLength + Math.max(1, pq.peakSize) * 16,
    exploredOrder,
    openSetSnapshot,
    closedSetSnapshot: exploredOrder,
    frontierHistory: options.recordFrontierHistory ? frontierHistory : undefined,
  };
}
