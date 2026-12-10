import { runAStar } from './astar';
import { runBFS } from './bfs';
import { runDijkstra } from './dijkstra';
import { optimizeKeyCollection } from './keyOptimization';
import { generatePalaceMaze } from './kruskal';

export interface BenchmarkRow {
  mazeSize: number;
  label: string;
  vertices: number;
  edges: number;
  kruskalMs: number;
  bfsMs: number;
  dijkstraMs: number;
  astarMs: number;
  dpMs: number;
  bfsNodes: number;
  dijkstraNodes: number;
  astarNodes: number;
  pathLength: number;
}

export interface BenchmarkSuiteResult {
  seedsTested: number[];
  rows: BenchmarkRow[];
  generatedAt: string;
}

/**
 * Runs genuine empirical benchmarks across multiple maze dimensions and seeds.
 * Measures pure algorithm execution time separated from rendering.
 */
export function runEmpiricalBenchmarks(
  sizes: number[] = [15, 21, 31, 41],
  seeds: number[] = [104729, 224737, 350377]
): BenchmarkSuiteResult {
  const rows: BenchmarkRow[] = [];

  for (const size of sizes) {
    let kruskalSum = 0;
    let bfsSum = 0;
    let dijkstraSum = 0;
    let astarSum = 0;
    let dpSum = 0;
    let bfsNodesSum = 0;
    let dijkstraNodesSum = 0;
    let astarNodesSum = 0;
    let pathLengthSum = 0;
    let edgesCount = 0;

    for (const seed of seeds) {
      const keyCount = size <= 15 ? 2 : size <= 21 ? 3 : size <= 31 ? 4 : 5;
      const maze = generatePalaceMaze({
        rows: size,
        cols: size,
        seed,
        requiredKeys: keyCount,
        loopRatio: 0.08,
      });

      kruskalSum += maze.metrics.generationTimeMs;
      edgesCount = maze.metrics.candidateEdges;

      const bfsRes = runBFS(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell);
      const dijkstraRes = runDijkstra(
        maze.cells,
        maze.rows,
        maze.cols,
        maze.startCell,
        maze.exitCell,
        { weighted: false }
      );
      const astarRes = runAStar(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
        weighted: false,
      });
      const dpRes = optimizeKeyCollection(
        maze.cells,
        maze.rows,
        maze.cols,
        maze.startCell,
        maze.exitCell,
        maze.keys
      );

      bfsSum += bfsRes.executionTimeMs;
      dijkstraSum += dijkstraRes.executionTimeMs;
      astarSum += astarRes.executionTimeMs;
      dpSum += dpRes.executionTimeMs;

      bfsNodesSum += bfsRes.nodesExplored;
      dijkstraNodesSum += dijkstraRes.nodesExplored;
      astarNodesSum += astarRes.nodesExplored;
      pathLengthSum += astarRes.pathLength;
    }

    const n = seeds.length;
    rows.push({
      mazeSize: size,
      label: `${size}×${size}`,
      vertices: size * size,
      edges: edgesCount,
      kruskalMs: Number((kruskalSum / n).toFixed(4)),
      bfsMs: Number((bfsSum / n).toFixed(4)),
      dijkstraMs: Number((dijkstraSum / n).toFixed(4)),
      astarMs: Number((astarSum / n).toFixed(4)),
      dpMs: Number((dpSum / n).toFixed(4)),
      bfsNodes: Math.round(bfsNodesSum / n),
      dijkstraNodes: Math.round(dijkstraNodesSum / n),
      astarNodes: Math.round(astarNodesSum / n),
      pathLength: Math.round(pathLengthSum / n),
    });
  }

  return {
    seedsTested: seeds,
    rows,
    generatedAt: new Date().toISOString(),
  };
}
