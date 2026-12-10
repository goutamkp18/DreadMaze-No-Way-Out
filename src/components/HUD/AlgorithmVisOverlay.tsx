import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, SkipForward, X, Cpu } from 'lucide-react';
import { runAStar } from '../../algorithms/astar';
import { runBFS } from '../../algorithms/bfs';
import { runDijkstra } from '../../algorithms/dijkstra';
import { PathfindingMetrics } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';

export const AlgorithmVisOverlay: React.FC = () => {
  const s = useGameStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [inspectMode, setInspectMode] = useState<'ghost_astar' | 'player_astar' | 'player_dijkstra' | 'player_bfs'>('ghost_astar');
  const [revealCount, setRevealCount] = useState(0);

  const activeMetrics: PathfindingMetrics | null = useMemo(() => {
    if (!s.maze) return null;
    if (inspectMode === 'ghost_astar') {
      const g = s.ghosts[0];
      if (g?.lastMetrics) return g.lastMetrics;
      const gCell = g?.cellIndex ?? s.maze.ghostSpawnCells[0] ?? 0;
      const tCell = g?.targetCell ?? s.playerCell;
      return runAStar(s.maze.cells, s.maze.rows, s.maze.cols, gCell, tCell, {
        doors: s.maze.doors,
        respectClosedDoors: true,
        recordFrontierHistory: true,
      });
    }
    if (inspectMode === 'player_astar') {
      return runAStar(s.maze.cells, s.maze.rows, s.maze.cols, s.playerCell, s.maze.exitCell, {
        doors: s.maze.doors,
        recordFrontierHistory: true,
      });
    }
    if (inspectMode === 'player_dijkstra') {
      return runDijkstra(s.maze.cells, s.maze.rows, s.maze.cols, s.playerCell, s.maze.exitCell, {
        doors: s.maze.doors,
        weighted: true,
        recordFrontierHistory: true,
      });
    }
    return runBFS(s.maze.cells, s.maze.rows, s.maze.cols, s.playerCell, s.maze.exitCell, {
      doors: s.maze.doors,
      recordFrontierHistory: true,
    });
  }, [s.maze, s.ghosts, s.playerCell, inspectMode, s.algoVisStepTick]);

  // Reset progressive playback when metrics update
  useEffect(() => {
    if (!activeMetrics) return;
    if (!s.algoVisPaused) {
      setRevealCount(activeMetrics.exploredOrder.length);
    } else {
      setRevealCount((prev) => Math.min(prev, activeMetrics.exploredOrder.length));
    }
  }, [activeMetrics, s.algoVisPaused]);

  // Step timer when animated playback is running or stepped
  useEffect(() => {
    if (!s.algoVisOpen || s.algoVisPaused || !activeMetrics) return;
    const id = window.setInterval(() => {
      setRevealCount((c) => {
        if (c >= activeMetrics.exploredOrder.length) return c;
        return Math.min(activeMetrics.exploredOrder.length, c + Math.max(1, Math.round(s.algoVisSpeed * 2)));
      });
    }, 55);
    return () => window.clearInterval(id);
  }, [s.algoVisOpen, s.algoVisPaused, s.algoVisSpeed, activeMetrics]);

  // Render Top-Down Semantic Graph Canvas
  useEffect(() => {
    if (!s.algoVisOpen || !s.maze) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const maze = s.maze;
    const size = 560;
    const cellPx = size / maze.cols;

    ctx.fillStyle = '#07050a';
    ctx.fillRect(0, 0, size, size);

    const exploredSlice = activeMetrics ? activeMetrics.exploredOrder.slice(0, revealCount) : [];
    const exploredSet = new Set(exploredSlice);
    const activeNode =
      exploredSlice.length > 0 ? exploredSlice[exploredSlice.length - 1] : -1;
    const frontierNodes = new Set(
      activeMetrics?.frontierHistory && revealCount > 0 && revealCount <= activeMetrics.frontierHistory.length
        ? activeMetrics.frontierHistory[revealCount - 1]
        : activeMetrics?.openSetSnapshot ?? []
    );
    const pathSet = new Set(activeMetrics?.path ?? []);

    // Draw cell semantics
    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        const idx = r * maze.cols + c;
        const x = c * cellPx;
        const y = r * cellPx;

        if (maze.cells[idx].isDangerZone) {
          ctx.fillStyle = 'rgba(155, 27, 38, 0.22)';
          ctx.fillRect(x, y, cellPx, cellPx);
        }

        // Semantic colors per prompt Section 13:
        // Cyan: explored, Purple: frontier, Orange: active, Bright White: final path
        if (exploredSet.has(idx)) {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.34)'; // Cyan
          ctx.fillRect(x + 1, y + 1, cellPx - 2, cellPx - 2);
        }
        if (frontierNodes.has(idx)) {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.55)'; // Purple frontier
          ctx.fillRect(x + 2, y + 2, cellPx - 4, cellPx - 4);
        }
        if (idx === activeNode) {
          ctx.fillStyle = '#fb923c'; // Orange active
          ctx.fillRect(x + 2, y + 2, cellPx - 4, cellPx - 4);
        }
        if (pathSet.has(idx) && revealCount >= (activeMetrics?.exploredOrder.length ?? 0)) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; // Bright white final path
          ctx.fillRect(x + cellPx * 0.22, y + cellPx * 0.22, cellPx * 0.56, cellPx * 0.56);
        }

        // Walls
        const cell = maze.cells[idx];
        ctx.strokeStyle = '#6f5539';
        ctx.lineWidth = Math.max(1, cellPx * 0.08);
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

    // Draw closed/locked doors
    for (const d of maze.doors) {
      if (d.isOpen) continue;
      const rA = Math.floor(d.cellA / maze.cols);
      const cA = d.cellA % maze.cols;
      const rB = Math.floor(d.cellB / maze.cols);
      const cB = d.cellB % maze.cols;
      const mx = ((cA + cB + 1) * 0.5) * cellPx;
      const my = ((rA + rB + 1) * 0.5) * cellPx;
      ctx.fillStyle = d.isLocked ? '#ef4444' : '#d97706';
      ctx.fillRect(mx - 3, my - 3, 6, 6);
    }

    // Exit (Yellow)
    {
      const er = Math.floor(maze.exitCell / maze.cols);
      const ec = maze.exitCell % maze.cols;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc((ec + 0.5) * cellPx, (er + 0.5) * cellPx, Math.max(4, cellPx * 0.34), 0, Math.PI * 2);
      ctx.fill();
    }

    // Player (Green)
    {
      const pr = Math.floor(s.playerCell / maze.cols);
      const pc = s.playerCell % maze.cols;
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc((pc + 0.5) * cellPx, (pr + 0.5) * cellPx, Math.max(4, cellPx * 0.34), 0, Math.PI * 2);
      ctx.fill();
    }

    // Ghosts (Red) + Ghost Targets
    for (const g of s.ghosts) {
      const gr = Math.floor(g.cellIndex / maze.cols);
      const gc = g.cellIndex % maze.cols;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc((gc + 0.5) * cellPx, (gr + 0.5) * cellPx, Math.max(4, cellPx * 0.36), 0, Math.PI * 2);
      ctx.fill();

      const tr = Math.floor(g.targetCell / maze.cols);
      const tc = g.targetCell % maze.cols;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tc * cellPx + 2, tr * cellPx + 2, cellPx - 4, cellPx - 4);
    }
  }, [s.algoVisOpen, s.maze, s.playerCell, s.ghosts, activeMetrics, revealCount]);

  if (!s.algoVisOpen || !s.maze) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
      <div className="w-full max-w-5xl rounded-2xl border border-cyan-400/35 bg-[#0a0c12] p-5 shadow-2xl grid lg:grid-cols-12 gap-5 max-h-[92vh] overflow-y-auto">
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-cyan-400" />
              <h2 className="font-display text-lg text-[#ebe2d0]">
                LIVE ALGORITHM VISUALIZATION MODE [V]
              </h2>
            </div>
            <button
              onClick={() => s.toggleAlgoVis()}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <canvas
            ref={canvasRef}
            width={560}
            height={560}
            className="w-full max-w-[540px] aspect-square rounded-xl border border-white/10"
          />
          {/* Color Legend */}
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[#ebe2d0]/80">
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> Player</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Ghost</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" /> Exit</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 bg-cyan-400 inline-block" /> Explored</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 bg-orange-400 inline-block" /> Active</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 bg-purple-500 inline-block" /> Frontier</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 bg-white inline-block" /> Final Path</span>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between space-y-4 text-xs">
          <div className="space-y-4">
            {/* Algorithm Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
                Inspect Active Search
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['ghost_astar', 'Ghost A* Pursuit'],
                    ['player_astar', 'Player → Exit A*'],
                    ['player_dijkstra', 'Player Weighted Dijkstra'],
                    ['player_bfs', 'Player Unweighted BFS'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      setInspectMode(id);
                      setRevealCount(0);
                    }}
                    className={`px-3 py-2 rounded-lg border text-left transition ${
                      inspectMode === id
                        ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200 font-semibold'
                        : 'border-white/10 bg-white/5 text-[#ebe2d0]/70'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Playback Controls */}
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => s.setAlgoVisPaused(!s.algoVisPaused)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-semibold"
                >
                  {s.algoVisPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {s.algoVisPaused ? 'Resume' : 'Pause'}
                </button>
                <button
                  onClick={() => {
                    s.setAlgoVisPaused(true);
                    setRevealCount((c) =>
                      Math.min(activeMetrics?.exploredOrder.length ?? 0, c + 1)
                    );
                  }}
                  className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 flex items-center gap-1"
                >
                  <SkipForward className="w-3.5 h-3.5" /> Step
                </button>
                <button
                  onClick={() => setRevealCount(0)}
                  className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15"
                >
                  Replay
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#ebe2d0]/70">Playback Speed: {s.algoVisSpeed}×</span>
                <div className="flex gap-1">
                  {[0.5, 1, 2, 4].map((sp) => (
                    <button
                      key={sp}
                      onClick={() => s.setAlgoVisSpeed(sp)}
                      className={`px-2 py-0.5 rounded ${
                        s.algoVisSpeed === sp ? 'bg-cyan-400 text-black font-bold' : 'bg-white/10'
                      }`}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Real Execution Metrics */}
            {activeMetrics && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['Algorithm', activeMetrics.algorithm],
                  ['Execution Time', `${activeMetrics.executionTimeMs.toFixed(4)} ms`],
                  ['Nodes Explored', `${activeMetrics.nodesExplored}`],
                  ['Search Iterations', `${activeMetrics.iterations}`],
                  ['Path Length', `${activeMetrics.pathLength} steps`],
                  ['Total Path Cost', `${activeMetrics.pathCost.toFixed(1)}`],
                  ['Peak Frontier', `${activeMetrics.peakFrontierSize} nodes`],
                  [
                    'Memory Estimate',
                    `${(activeMetrics.memoryEstimateBytes / 1024).toFixed(2)} KB`,
                  ],
                ].map(([label, val]) => (
                  <div key={label} className="p-2.5 rounded-lg bg-white/5 border border-white/10">
                    <div className="text-[#ebe2d0]/55 text-[10px] uppercase">{label}</div>
                    <div className="font-mono text-sm text-cyan-200 mt-0.5">{val}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Live Ghost FSM Status */}
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[#d4a853]">
                Active Palace Spirits
              </div>
              {s.ghosts.map((g) => (
                <div key={g.id} className="flex justify-between font-mono text-[11px]">
                  <span>{g.name}</span>
                  <span className="text-red-400">
                    {g.state} (Cell #{g.cellIndex} → #{g.targetCell})
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => s.toggleAlgoVis()}
            className="w-full py-2.5 rounded-xl bg-[#d4a853] text-[#100c12] font-bold hover:bg-[#e7bd66] transition"
          >
            Return to 3D Palace [V]
          </button>
        </div>
      </div>
    </div>
  );
};
