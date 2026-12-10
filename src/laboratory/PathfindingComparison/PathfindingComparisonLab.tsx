import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, Dices } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { generatePalaceMaze } from '../../algorithms/kruskal';
import { runBFS } from '../../algorithms/bfs';
import { runDijkstra } from '../../algorithms/dijkstra';
import { runAStar } from '../../algorithms/astar';
import { GeneratedMaze, PathfindingMetrics } from '../../algorithms/types';

const MiniAlgoCanvas: React.FC<{
  title: string;
  maze: GeneratedMaze;
  metrics: PathfindingMetrics | null;
  progress: number;
  accent: string;
  disabledNote?: string;
}> = ({ title, maze, metrics, progress, accent, disabledNote }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const px = 280;
    const cellPx = px / maze.cols;
    ctx.fillStyle = '#07050a';
    ctx.fillRect(0, 0, px, px);

    if (disabledNote || !metrics) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(disabledNote || 'N/A', px / 2, px / 2);
      return;
    }

    const revealCount = Math.floor(progress * metrics.exploredOrder.length);
    const exploredSet = new Set(metrics.exploredOrder.slice(0, revealCount));
    const pathSet = new Set(progress >= 0.99 ? metrics.path : []);

    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        const idx = r * maze.cols + c;
        const x = c * cellPx;
        const y = r * cellPx;

        if (maze.cells[idx].isDangerZone) {
          ctx.fillStyle = 'rgba(155, 27, 38, 0.25)';
          ctx.fillRect(x, y, cellPx, cellPx);
        }
        if (exploredSet.has(idx)) {
          ctx.fillStyle = `${accent}44`;
          ctx.fillRect(x + 1, y + 1, cellPx - 2, cellPx - 2);
        }
        if (pathSet.has(idx)) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + cellPx * 0.25, y + cellPx * 0.25, cellPx * 0.5, cellPx * 0.5);
        }

        const cell = maze.cells[idx];
        ctx.strokeStyle = '#6b533b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (cell.walls.N) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellPx, y);
        }
        if (cell.walls.S) {
          ctx.moveTo(x, y + cellPx);
          ctx.lineTo(x + cellPx, y + cellPx);
        }
        if (cell.walls.W) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + cellPx);
        }
        if (cell.walls.E) {
          ctx.moveTo(x + cellPx, y);
          ctx.lineTo(x + cellPx, y + cellPx);
        }
        ctx.stroke();
      }
    }

    // Start (Green) & Goal (Yellow)
    const sr = Math.floor(maze.startCell / maze.cols);
    const sc = maze.startCell % maze.cols;
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(sc * cellPx + 2, sr * cellPx + 2, cellPx - 4, cellPx - 4);

    const er = Math.floor(maze.exitCell / maze.cols);
    const ec = maze.exitCell % maze.cols;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ec * cellPx + 2, er * cellPx + 2, cellPx - 4, cellPx - 4);
  }, [maze, metrics, progress, accent, disabledNote]);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 flex flex-col items-center space-y-2.5">
      <div className="w-full flex items-center justify-between text-xs">
        <span className="font-display font-bold" style={{ color: accent }}>
          {title}
        </span>
        {metrics && (
          <span className="font-mono text-[#ebe2d0]/70">{metrics.executionTimeMs.toFixed(3)} ms</span>
        )}
      </div>
      <canvas ref={canvasRef} width={280} height={280} className="w-full max-w-[260px] rounded-lg" />
      {metrics && (
        <div className="w-full grid grid-cols-2 gap-1.5 text-[11px] font-mono">
          <div className="p-1.5 rounded bg-white/5">Visited: {metrics.nodesExplored}</div>
          <div className="p-1.5 rounded bg-white/5">Cost: {metrics.pathCost.toFixed(0)}</div>
          <div className="p-1.5 rounded bg-white/5">Steps: {metrics.pathLength}</div>
          <div className="p-1.5 rounded bg-white/5">Peak Q: {metrics.peakFrontierSize}</div>
        </div>
      )}
    </div>
  );
};

export const PathfindingComparisonLab: React.FC = () => {
  const [size, setSize] = useState(21);
  const [seed, setSeed] = useState('RVCE-PATH-99');
  const [weightedMode, setWeightedMode] = useState(false);
  const [progress, setProgress] = useState(1);

  const { maze, bfs, dijkstra, astar } = useMemo(() => {
    const m = generatePalaceMaze({
      rows: size,
      cols: size,
      seed,
      requiredKeys: 3,
      loopRatio: 0.14,
    });
    const bfsRes = weightedMode
      ? null
      : runBFS(m.cells, m.rows, m.cols, m.startCell, m.exitCell);
    const dijkstraRes = runDijkstra(m.cells, m.rows, m.cols, m.startCell, m.exitCell, {
      weighted: weightedMode,
    });
    const astarRes = runAStar(m.cells, m.rows, m.cols, m.startCell, m.exitCell, {
      weighted: weightedMode,
    });
    return { maze: m, bfs: bfsRes, dijkstra: dijkstraRes, astar: astarRes };
  }, [size, seed, weightedMode]);

  useEffect(() => {
    setProgress(0);
  }, [maze, weightedMode]);

  useEffect(() => {
    if (progress >= 1) return;
    const id = window.setInterval(() => {
      setProgress((p) => Math.min(1, p + 0.035));
    }, 35);
    return () => window.clearInterval(id);
  }, [progress]);

  const chartData = [
    ...(bfs
      ? [
          {
            name: 'BFS',
            NodesVisited: bfs.nodesExplored,
            PeakFrontier: bfs.peakFrontierSize,
            PathCost: bfs.pathCost,
          },
        ]
      : []),
    {
      name: 'Dijkstra',
      NodesVisited: dijkstra.nodesExplored,
      PeakFrontier: dijkstra.peakFrontierSize,
      PathCost: dijkstra.pathCost,
    },
    {
      name: 'A*',
      NodesVisited: astar.nodesExplored,
      PeakFrontier: astar.peakFrontierSize,
      PathCost: astar.pathCost,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d0a11] p-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="rounded-lg bg-[#16111c] border border-white/15 px-3 py-2"
          >
            {[15, 21, 31, 41].map((n) => (
              <option key={n} value={n}>
                {n} × {n} Grid
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <input
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              className="rounded-lg bg-[#16111c] border border-white/15 px-3 py-2 font-mono text-[#f5cb5c] w-36"
            />
            <button
              onClick={() => setSeed(`PATH-${Math.floor(1000 + Math.random() * 9000)}`)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/15"
            >
              <Dices className="w-4 h-4 text-[#d4a853]" />
            </button>
          </div>

          <div className="flex rounded-lg overflow-hidden border border-white/15">
            <button
              onClick={() => setWeightedMode(false)}
              className={`px-3 py-2 ${!weightedMode ? 'bg-cyan-500 text-black font-bold' : 'bg-white/5'}`}
            >
              Shared Unweighted (BFS / Dijkstra / A*)
            </button>
            <button
              onClick={() => setWeightedMode(true)}
              className={`px-3 py-2 ${weightedMode ? 'bg-[#d4a853] text-black font-bold' : 'bg-white/5'}`}
            >
              Weighted Danger Graph (Dijkstra vs A*)
            </button>
          </div>
        </div>

        <button
          onClick={() => setProgress(0)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a853] text-[#100c12] font-bold"
        >
          {progress < 1 ? <Play className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
          Replay Side-by-Side
        </button>
      </div>

      {/* Side-by-side Canvases */}
      <div className="grid md:grid-cols-3 gap-4">
        <MiniAlgoCanvas
          title="BFS (Unweighted)"
          maze={maze}
          metrics={bfs}
          progress={progress}
          accent="#38bdf8"
          disabledNote={weightedMode ? 'Switch to Unweighted for BFS' : undefined}
        />
        <MiniAlgoCanvas
          title="Dijkstra (Binary Min-Heap)"
          maze={maze}
          metrics={dijkstra}
          progress={progress}
          accent="#c084fc"
        />
        <MiniAlgoCanvas
          title="A* (Manhattan f = g + h)"
          maze={maze}
          metrics={astar}
          progress={progress}
          accent="#22c55e"
        />
      </div>

      {/* Recharts Comparison */}
      <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-5">
        <h4 className="font-display text-sm text-[#f5cb5c] mb-3">
          EMPIRICAL SEARCH EFFICIENCY COMPARISON
        </h4>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#120d17',
                  border: '1px solid rgba(212,168,83,0.35)',
                }}
              />
              <Legend />
              <Bar dataKey="NodesVisited" fill="#22d3ee" name="Nodes Visited" />
              <Bar dataKey="PeakFrontier" fill="#a855f7" name="Peak Frontier Size" />
              <Bar dataKey="PathCost" fill="#f5cb5c" name="Total Path Cost" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
