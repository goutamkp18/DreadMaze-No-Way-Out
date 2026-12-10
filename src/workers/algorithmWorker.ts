import { runEmpiricalBenchmarks } from '../algorithms/benchmark';
import { generatePalaceMaze } from '../algorithms/kruskal';
import { runBFS } from '../algorithms/bfs';
import { runDijkstra } from '../algorithms/dijkstra';
import { runAStar } from '../algorithms/astar';
import { optimizeKeyCollection } from '../algorithms/keyOptimization';

export type LabWorkerRequest =
  | {
      id: string;
      type: 'BENCHMARK';
      sizes: number[];
      seeds: number[];
    }
  | {
      id: string;
      type: 'COMPARE_PATHFINDING';
      rows: number;
      cols: number;
      seed: string | number;
      weighted: boolean;
    }
  | {
      id: string;
      type: 'OPTIMIZE_KEYS';
      rows: number;
      cols: number;
      seed: string | number;
      keyCount: number;
    };

self.onmessage = (event: MessageEvent<LabWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === 'BENCHMARK') {
      const result = runEmpiricalBenchmarks(req.sizes, req.seeds);
      self.postMessage({ id: req.id, ok: true, result });
    } else if (req.type === 'COMPARE_PATHFINDING') {
      const maze = generatePalaceMaze({
        rows: req.rows,
        cols: req.cols,
        seed: req.seed,
        requiredKeys: 3,
        loopRatio: 0.1,
      });
      const bfs = req.weighted
        ? null
        : runBFS(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
            recordFrontierHistory: false,
          });
      const dijkstra = runDijkstra(
        maze.cells,
        maze.rows,
        maze.cols,
        maze.startCell,
        maze.exitCell,
        { weighted: req.weighted }
      );
      const astar = runAStar(maze.cells, maze.rows, maze.cols, maze.startCell, maze.exitCell, {
        weighted: req.weighted,
      });
      self.postMessage({ id: req.id, ok: true, result: { maze, bfs, dijkstra, astar } });
    } else if (req.type === 'OPTIMIZE_KEYS') {
      const maze = generatePalaceMaze({
        rows: req.rows,
        cols: req.cols,
        seed: req.seed,
        requiredKeys: req.keyCount,
        loopRatio: 0.1,
      });
      const dp = optimizeKeyCollection(
        maze.cells,
        maze.rows,
        maze.cols,
        maze.startCell,
        maze.exitCell,
        maze.keys
      );
      self.postMessage({ id: req.id, ok: true, result: { maze, dp } });
    }
  } catch (err) {
    self.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
