import { describe, expect, it } from 'vitest';
import { runAStar } from '../algorithms/astar';
import { bfsDistanceMap, runBFS, validateLockedDoorProgression } from '../algorithms/bfs';
import { runDijkstra } from '../algorithms/dijkstra';
import { DisjointSet } from '../algorithms/disjointSet';
import { hasGridLineOfSight } from '../algorithms/gridGraph';
import { optimizeKeyCollection } from '../algorithms/keyOptimization';
import { generatePalaceMaze } from '../algorithms/kruskal';
import { PriorityQueue } from '../algorithms/priorityQueue';
import { runEmpiricalBenchmarks } from '../algorithms/benchmark';
import { DIFFICULTY_CONFIGS } from '../algorithms/types';

describe('Core Data Structures', () => {
  it('DisjointSet performs union by rank and path compression accurately', () => {
    const dsu = new DisjointSet(6);
    expect(dsu.components).toBe(6);
    expect(dsu.union(0, 1).merged).toBe(true);
    expect(dsu.union(1, 2).merged).toBe(true);
    expect(dsu.union(0, 2).merged).toBe(false);
    expect(dsu.components).toBe(4);
    expect(dsu.find(2)).toBe(dsu.find(0));
    expect(dsu.unionOperations).toBe(2);
  });

  it('PriorityQueue maintains min-heap ordering', () => {
    const pq = new PriorityQueue<number>((a, b) => a - b);
    [42, 7, 19, 3, 25, 1].forEach((n) => pq.push(n));
    const popped: number[] = [];
    while (!pq.isEmpty()) popped.push(pq.pop()!);
    expect(popped).toEqual([1, 3, 7, 19, 25, 42]);
    expect(pq.peakSize).toBe(6);
  });
});

describe('Randomized Kruskal Maze Generation & Validation', () => {
  it('produces exact spanning tree edge count before loops and 100% connectivity across seeds', () => {
    const seeds = ['RVCE-EL-2026', 'BHOOL-1', 99991, 424242, 'NIGHTMARE'];
    for (const seed of seeds) {
      const maze = generatePalaceMaze({
        rows: 15,
        cols: 15,
        seed,
        requiredKeys: 3,
        ghostCount: 1,
        loopRatio: 0.08,
      });

      expect(maze.metrics.vertices).toBe(225);
      expect(maze.metrics.spanningTreeEdges).toBe(224); // V - 1
      expect(maze.metrics.connectedComponents).toBe(1);
      expect(maze.validationPassed).toBe(true);

      const bfsMap = bfsDistanceMap(maze.cells, maze.rows, maze.cols, maze.startCell);
      expect(bfsMap.reachableCount).toBe(maze.metrics.vertices);

      const lockedCheck = validateLockedDoorProgression(
        maze.cells,
        maze.rows,
        maze.cols,
        maze.startCell,
        maze.exitCell,
        maze.keys,
        maze.doors
      );
      expect(lockedCheck.solvable).toBe(true);
      expect(lockedCheck.reachableKeys.length).toBe(maze.keys.length);
    }
  });

  it('supports all difficulty grid sizes cleanly', () => {
    for (const cfg of Object.values(DIFFICULTY_CONFIGS)) {
      const maze = generatePalaceMaze({
        rows: cfg.mazeSize,
        cols: cfg.mazeSize,
        seed: 12345,
        requiredKeys: cfg.requiredKeys,
        ghostCount: cfg.ghostCount,
      });
      expect(maze.cells.length).toBe(cfg.mazeSize * cfg.mazeSize);
      expect(maze.keys.length).toBe(cfg.requiredKeys);
      expect(maze.ghostSpawnCells.length).toBe(cfg.ghostCount);
      expect(maze.validationPassed).toBe(true);
    }
  });
});

describe('Pathfinding Algorithms (BFS, Dijkstra, A*)', () => {
  it('BFS, Dijkstra (unweighted), and A* (unweighted) all find identical optimal path length', () => {
    const maze = generatePalaceMaze({ rows: 21, cols: 21, seed: 77777, requiredKeys: 3 });

    const bfs = runBFS(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell);
    const dijkstra = runDijkstra(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
      weighted: false,
    });
    const astar = runAStar(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
      weighted: false,
    });

    expect(bfs.found).toBe(true);
    expect(dijkstra.found).toBe(true);
    expect(astar.found).toBe(true);

    expect(bfs.pathLength).toBe(dijkstra.pathLength);
    expect(astar.pathLength).toBe(bfs.pathLength);
    expect(astar.pathCost).toBe(dijkstra.pathCost);
    expect(astar.nodesExplored).toBeLessThanOrEqual(dijkstra.nodesExplored);
  });

  it('Dijkstra and A* find identical minimum cost on weighted danger graphs', () => {
    const maze = generatePalaceMaze({ rows: 21, cols: 21, seed: 88888, requiredKeys: 3 });
    const dijkstra = runDijkstra(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
      weighted: true,
    });
    const astar = runAStar(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
      weighted: true,
    });

    expect(dijkstra.found).toBe(true);
    expect(astar.found).toBe(true);
    expect(astar.pathCost).toBeCloseTo(dijkstra.pathCost, 6);
  });

  it('A* respects closed doors and dynamically reroutes when a door opens', () => {
    const maze = generatePalaceMaze({ rows: 15, cols: 15, seed: 54321, requiredKeys: 2 });
    const openDoorMaze = generatePalaceMaze({ rows: 15, cols: 15, seed: 54321, requiredKeys: 2 });
    openDoorMaze.doors.forEach((d) => {
      d.isOpen = true;
    });

    // Find a valid route ignoring doors vs respecting closed doors
    const openRes = runAStar(
      openDoorMaze.cells,
      openDoorMaze.rows,
      openDoorMaze.cols,
      openDoorMaze.startCell,
      openDoorMaze.exitCell,
      { doors: openDoorMaze.doors, respectClosedDoors: true }
    );
    const closedRes = runAStar(
      maze.cells,
      maze.rows,
      maze.cols,
      maze.startCell,
      maze.exitCell,
      { doors: maze.doors, respectClosedDoors: true }
    );

    expect(openRes.found).toBe(true);
    if (closedRes.found) {
      expect(closedRes.pathLength).toBeGreaterThanOrEqual(openRes.pathLength);
    }
  });

  it('Line of sight cannot pass through walls', () => {
    const maze = generatePalaceMaze({ rows: 15, cols: 15, seed: 10101, requiredKeys: 2 });
    const cell0 = maze.cells[0];
    // Find a direct neighbor separated by a wall
    if (cell0.walls.E) {
      expect(hasGridLineOfSight(maze.cells, maze.rows, maze.cols, 0, 1)).toBe(false);
    }
    if (cell0.walls.S) {
      expect(hasGridLineOfSight(maze.cells, maze.rows, maze.cols, 0, maze.cols)).toBe(false);
    }
  });
});

describe('Bitmask Dynamic Programming Key Optimization', () => {
  it('finds optimal key collection tour <= nearest-key greedy distance', () => {
    const maze = generatePalaceMaze({ rows: 21, cols: 21, seed: 314159, requiredKeys: 4 });
    const dpRes = optimizeKeyCollection(
      maze.cells,
      maze.rows,
      maze.cols,
      maze.startCell,
      maze.exitCell,
      maze.keys
    );

    expect(dpRes.keyOrder.length).toBe(4);
    expect(new Set(dpRes.keyOrder).size).toBe(4);
    expect(dpRes.optimalDistance).toBeLessThanOrEqual(dpRes.greedyDistance);
    expect(dpRes.fullPathCells[0]).toBe(maze.startCell);
    expect(dpRes.fullPathCells[dpRes.fullPathCells.length - 1]).toBe(maze.exitCell);
  });
});

describe('Empirical Benchmark Suite', () => {
  it('measures real execution metrics across 15x15 to 41x41 grids', () => {
    const suite = runEmpiricalBenchmarks([15, 21, 31, 41], [104729, 224737, 350377]);
    expect(suite.rows.length).toBe(4);
    console.log('EMPIRICAL_BENCHMARK_JSON=' + JSON.stringify(suite.rows));
    for (const row of suite.rows) {
      expect(row.astarNodes).toBeLessThanOrEqual(row.bfsNodes);
      expect(row.kruskalMs).toBeGreaterThanOrEqual(0);
    }
  });
});
