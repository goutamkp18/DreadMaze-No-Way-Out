import React, { useEffect, useMemo, useState } from 'react';
import { SkipForward, Pause, Play, LogOut, Sparkles } from 'lucide-react';
import { runAStar } from '../../algorithms/astar';
import { runBFS } from '../../algorithms/bfs';
import { runDijkstra } from '../../algorithms/dijkstra';
import { optimizeKeyCollection } from '../../algorithms/keyOptimization';
import { runEmpiricalBenchmarks, BenchmarkSuiteResult } from '../../algorithms/benchmark';
import { useGameStore } from '../../stores/useGameStore';
import { cellToWorld } from '../../utilities/worldCoords';
import { liveRuntime } from '../liveState';
import { GameScene } from '../GameScene';
import { soundEngine } from '../audio/soundEngine';

interface DemoChapter {
  title: string;
  durationSec: number;
  caption: string;
}

const DEMO_CHAPTERS: DemoChapter[] = [
  {
    title: '1. Cinematic Introduction',
    durationSec: 16,
    caption:
      'Welcome to DREADMAZE – NO WAY OUT. An abandoned Rajasthani palace generated deterministically with seed "RVCE-EL-2026".',
  },
  {
    title: '2. Procedural Maze Generation (Kruskal + DSU)',
    durationSec: 24,
    caption:
      'Randomized Kruskal’s Algorithm with Union by Rank and Path Compression builds a connected spanning tree, adds tactical loops, and validates locked doors via State-Space BFS.',
  },
  {
    title: '3. First-Person 3D Palace Exploration',
    durationSec: 28,
    caption:
      'Navigating carved sandstone corridors, flickering diya oil lamps, and royal chambers along the DP-computed key collection tour.',
  },
  {
    title: '4. Intelligent Ghost AI & A* Pathfinding',
    durationSec: 28,
    caption:
      'Rajkumari Chhaya uses grid line-of-sight raycasting and a manual Binary-Heap A* solver f(n) = g(n) + h(n) to pursue intruders.',
  },
  {
    title: '5. Dynamic Path Recalculation (Door State Change)',
    durationSec: 26,
    caption:
      'Closing a wooden door dynamically modifies the walkable graph—forcing A* to immediately recompute an optimal detour.',
  },
  {
    title: '6. BFS vs Dijkstra vs A* & Bitmask DP Optimization',
    durationSec: 32,
    caption:
      'Executing real-time BFS, Weighted Dijkstra, A*, and O(K²·2ᴷ) Bitmask DP key collection optimization on the active palace graph.',
  },
  {
    title: '7. Empirical Complexity & Grand Exit Escape',
    durationSec: 30,
    caption:
      'Reviewing empirical multi-seed benchmarks across 15×15 to 41×41 mazes before unlocking the Singh Dwar Exit.',
  },
];

const TOTAL_DEMO_SEC = DEMO_CHAPTERS.reduce((acc, c) => acc + c.durationSec, 0);

export const AutoDemoDirector: React.FC = () => {
  const s = useGameStore();
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [benchSuite, setBenchSuite] = useState<BenchmarkSuiteResult | null>(null);

  // Initialize fixed demonstration seed game immediately
  useEffect(() => {
    s.startNewGame('normal', 'RVCE-EL-2026', true);
    s.setScreen('demo');
    liveRuntime.demoCameraOverride.active = true;
    return () => {
      liveRuntime.demoCameraOverride.active = false;
    };
  }, []);

  // Compute real live metrics for demonstration overlays
  const demoAnalytics = useMemo(() => {
    if (!s.maze) return null;
    const bfs = runBFS(s.maze.cells, s.maze.rows, s.maze.cols, s.maze.startCell, s.maze.exitCell);
    const dijkstra = runDijkstra(
      s.maze.cells,
      s.maze.rows,
      s.maze.cols,
      s.maze.startCell,
      s.maze.exitCell,
      { weighted: true }
    );
    const astar = runAStar(s.maze.cells, s.maze.rows, s.maze.cols, s.maze.startCell, s.maze.exitCell);
    const dp = optimizeKeyCollection(
      s.maze.cells,
      s.maze.rows,
      s.maze.cols,
      s.maze.startCell,
      s.maze.exitCell,
      s.maze.keys
    );
    return { bfs, dijkstra, astar, dp };
  }, [s.maze]);

  // Run real empirical benchmarks once when entering chapter 7
  useEffect(() => {
    if (!benchSuite) {
      setBenchSuite(runEmpiricalBenchmarks([15, 21, 31, 41], [104729, 224737]));
    }
  }, [benchSuite]);

  // Advance timer & scripted camera flight
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        const next = Math.min(TOTAL_DEMO_SEC, prev + 0.1);
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [paused]);

  // Compute active chapter & scripted camera coordinates
  const { chapterIndex, chapterProgress } = useMemo(() => {
    let acc = 0;
    for (let i = 0; i < DEMO_CHAPTERS.length; i++) {
      const dur = DEMO_CHAPTERS[i].durationSec;
      if (elapsed <= acc + dur || i === DEMO_CHAPTERS.length - 1) {
        return {
          chapterIndex: i,
          chapterProgress: Math.min(1, Math.max(0, (elapsed - acc) / dur)),
        };
      }
      acc += dur;
    }
    return { chapterIndex: 0, chapterProgress: 0 };
  }, [elapsed]);

  // Update 3D camera + triggered gameplay events per chapter
  useEffect(() => {
    if (!s.maze || !demoAnalytics) return;
    const m = s.maze;
    const path = demoAnalytics.dp.fullPathCells;
    liveRuntime.demoCameraOverride.active = true;

    if (chapterIndex === 0 || chapterIndex === 1) {
      const wp = cellToWorld(m.startCell, m.cols, m.cellSize, 2.2);
      const look = cellToWorld(path[Math.min(4, path.length - 1)] ?? m.exitCell, m.cols, m.cellSize, 1.5);
      liveRuntime.demoCameraOverride.pos = [
        wp[0] + Math.sin(elapsed * 0.4) * 1.1,
        1.85,
        wp[2] + Math.cos(elapsed * 0.4) * 1.1,
      ];
      liveRuntime.demoCameraOverride.lookAt = look;
    } else if (chapterIndex === 2) {
      // Smooth glide along DP key tour
      const idxFloat = chapterProgress * Math.max(1, Math.floor(path.length * 0.45));
      const idxA = Math.min(path.length - 1, Math.floor(idxFloat));
      const idxB = Math.min(path.length - 1, idxA + 1);
      const frac = idxFloat - idxA;
      const wpA = cellToWorld(path[idxA], m.cols, m.cellSize, 1.68);
      const wpB = cellToWorld(path[idxB], m.cols, m.cellSize, 1.68);
      const lookWp = cellToWorld(path[Math.min(path.length - 1, idxB + 2)], m.cols, m.cellSize, 1.55);

      const cx = wpA[0] + (wpB[0] - wpA[0]) * frac;
      const cz = wpA[2] + (wpB[2] - wpA[2]) * frac;
      liveRuntime.demoCameraOverride.pos = [cx, 1.68, cz];
      liveRuntime.demoCameraOverride.lookAt = lookWp;
      liveRuntime.playerPos = [cx, 1.68, cz];
      liveRuntime.playerCell = path[idxA];

      if (chapterProgress > 0.65 && m.keys[0] && !s.collectedKeys.includes(0)) {
        s.collectKey(0, m.keys[0].name);
        soundEngine.playKeyPickup();
      }
    } else if (chapterIndex === 3 || chapterIndex === 4) {
      // Focus near first ghost & demonstrate dynamic door toggle in Chapter 4
      const ghostRuntime = liveRuntime.ghostPositions['ghost-0'];
      const gPos = ghostRuntime?.pos ?? cellToWorld(m.ghostSpawnCells[0], m.cols, m.cellSize, 0);
      liveRuntime.demoCameraOverride.pos = [gPos[0] + 2.4, 2.3, gPos[2] + 2.4];
      liveRuntime.demoCameraOverride.lookAt = [gPos[0], 1.35, gPos[2]];

      if (chapterIndex === 4 && chapterProgress > 0.35 && chapterProgress < 0.4 && m.doors[0]) {
        if (m.doors[0].isOpen) {
          m.doors[0].isOpen = false;
          soundEngine.playDoorCreak(false);
        }
      }
    } else if (chapterIndex === 5 || chapterIndex === 6) {
      // Glide toward Singh Dwar Exit
      const exitWp = cellToWorld(m.exitCell, m.cols, m.cellSize, 1.8);
      liveRuntime.demoCameraOverride.pos = [
        exitWp[0] - 2.2 * (1 - chapterProgress * 0.7),
        1.75,
        exitWp[2] - 2.2 * (1 - chapterProgress * 0.7),
      ];
      liveRuntime.demoCameraOverride.lookAt = [exitWp[0], 1.65, exitWp[2]];

      if (chapterIndex === 6 && chapterProgress > 0.7) {
        m.keys.forEach((k) => {
          if (!s.collectedKeys.includes(k.keyIndex)) {
            s.collectKey(k.keyIndex, k.name);
          }
        });
      }
    }
  }, [chapterIndex, chapterProgress, elapsed, s.maze, demoAnalytics]);

  const jumpToNextChapter = () => {
    let acc = 0;
    for (let i = 0; i < DEMO_CHAPTERS.length; i++) {
      acc += DEMO_CHAPTERS[i].durationSec;
      if (i === chapterIndex) {
        setElapsed(Math.min(TOTAL_DEMO_SEC, acc + 0.1));
        break;
      }
    }
  };

  const chapter = DEMO_CHAPTERS[chapterIndex];

  return (
    <div className="relative w-full h-screen overflow-hidden">
      <GameScene />

      {/* Top Presenter Header */}
      <div className="fixed top-4 left-4 right-4 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d4a853]/40 bg-[#0d090f]/85 px-5 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-[#f5cb5c]" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.3em] text-[#B89B65]">
              DREADMAZE · RVCE CS355TBB EL Auto-Demonstration (Seed: RVCE-EL-2026)
            </div>
            <div className="font-display text-base font-bold text-[#ebe2d0]">{chapter.title}</div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[#ebe2d0]/70 mr-2">
            {Math.floor(elapsed)}s / {TOTAL_DEMO_SEC}s
          </span>
          <button
            onClick={() => setPaused(!paused)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#d4a853] text-[#100c12] font-bold"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            onClick={jumpToNextChapter}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20"
          >
            <SkipForward className="w-3.5 h-3.5" /> Next Chapter
          </button>
          <button
            onClick={() => s.returnToMenu()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#9b1b26]/70 hover:bg-[#c81d25] text-white"
          >
            <LogOut className="w-3.5 h-3.5" /> Exit Demo
          </button>
        </div>
      </div>

      {/* Live Academic Telemetry Panel per Chapter */}
      {s.maze && demoAnalytics && (
        <div className="fixed right-4 top-24 z-30 w-full max-w-md rounded-2xl border border-cyan-400/35 bg-[#0a0d14]/88 p-4 backdrop-blur-md text-xs space-y-3 shadow-2xl">
          {chapterIndex === 1 && (
            <>
              <div className="font-display text-sm text-[#f5cb5c]">
                KRUSKAL&apos;S + DSU LIVE METRICS
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono">
                <div className="p-2 rounded bg-white/5">Vertices: {s.maze.metrics.vertices}</div>
                <div className="p-2 rounded bg-white/5">Edges: {s.maze.metrics.candidateEdges}</div>
                <div className="p-2 rounded bg-white/5">
                  Tree Edges: {s.maze.metrics.spanningTreeEdges}
                </div>
                <div className="p-2 rounded bg-white/5">
                  Loops Added: {s.maze.metrics.loopEdgesAdded}
                </div>
                <div className="p-2 rounded bg-white/5">
                  DSU Unions: {s.maze.metrics.unionOperations}
                </div>
                <div className="p-2 rounded bg-white/5">
                  Gen Time: {s.maze.metrics.generationTimeMs.toFixed(3)} ms
                </div>
              </div>
            </>
          )}

          {(chapterIndex === 3 || chapterIndex === 4) && (
            <>
              <div className="font-display text-sm text-red-400">
                GHOST A* REAL-TIME SOLVER TELEMETRY
              </div>
              {s.ghosts.map((g) => (
                <div key={g.id} className="space-y-1.5 font-mono">
                  <div className="flex justify-between">
                    <span>{g.name}</span>
                    <span className="text-red-300">State: {g.state}</span>
                  </div>
                  {g.lastMetrics && (
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="p-1.5 rounded bg-white/5">
                        A* Explored: {g.lastMetrics.nodesExplored}
                      </div>
                      <div className="p-1.5 rounded bg-white/5">
                        Path Steps: {g.lastMetrics.pathLength}
                      </div>
                      <div className="p-1.5 rounded bg-white/5">
                        Solve Time: {g.lastMetrics.executionTimeMs.toFixed(3)} ms
                      </div>
                      <div className="p-1.5 rounded bg-white/5">
                        Peak Heap: {g.lastMetrics.peakFrontierSize}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}

          {chapterIndex === 5 && (
            <>
              <div className="font-display text-sm text-cyan-300">
                BFS vs DIJKSTRA vs A* &amp; BITMASK DP
              </div>
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="p-2 rounded bg-white/5 flex justify-between">
                  <span>BFS (Unweighted)</span>
                  <span>
                    {demoAnalytics.bfs.nodesExplored} nodes ·{' '}
                    {demoAnalytics.bfs.executionTimeMs.toFixed(3)} ms
                  </span>
                </div>
                <div className="p-2 rounded bg-white/5 flex justify-between">
                  <span>Dijkstra (Weighted)</span>
                  <span>
                    {demoAnalytics.dijkstra.nodesExplored} nodes · cost{' '}
                    {demoAnalytics.dijkstra.pathCost.toFixed(0)}
                  </span>
                </div>
                <div className="p-2 rounded bg-white/5 flex justify-between">
                  <span>A* (Manhattan)</span>
                  <span className="text-emerald-400">
                    {demoAnalytics.astar.nodesExplored} nodes ·{' '}
                    {demoAnalytics.astar.executionTimeMs.toFixed(3)} ms
                  </span>
                </div>
                <div className="p-2 rounded bg-[#d4a853]/15 border border-[#d4a853]/30">
                  Bitmask DP Optimal Tour: {demoAnalytics.dp.optimalDistance} steps vs Greedy{' '}
                  {demoAnalytics.dp.greedyDistance} steps (Saved {demoAnalytics.dp.distanceSavings}{' '}
                  steps)
                </div>
              </div>
            </>
          )}

          {chapterIndex === 6 && benchSuite && (
            <>
              <div className="font-display text-sm text-[#f5cb5c]">
                EMPIRICAL SCALING RESULTS (15×15 → 41×41)
              </div>
              <div className="space-y-1 font-mono text-[11px]">
                {benchSuite.rows.map((r) => (
                  <div key={r.label} className="flex justify-between p-1.5 rounded bg-white/5">
                    <span>{r.label}</span>
                    <span>
                      K:{r.kruskalMs.toFixed(2)}ms · A*:{r.astarNodes}n · BFS:{r.bfsNodes}n
                    </span>
                  </div>
                ))}
              </div>
              {chapterProgress > 0.8 && (
                <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold text-center">
                  Singh Dwar Unlocked — Escape Complete!
                </div>
              )}
            </>
          )}

          {(chapterIndex === 0 || chapterIndex === 2) && (
            <div className="space-y-1.5 text-[#ebe2d0]/80">
              <div className="font-display text-sm text-[#f5cb5c]">PALACE GRAPH OVERVIEW</div>
              <div>Grid: {s.maze.rows} × {s.maze.cols} ({s.maze.metrics.vertices} cells)</div>
              <div>DP Optimal Key Tour: {demoAnalytics.dp.optimalDistance} steps</div>
              <div>Keys Required: {s.maze.keys.length} · Validation: PASSED</div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Narration Subtitle & Progress Bar */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-3xl rounded-2xl border border-[#d4a853]/35 bg-[#0d090f]/90 p-4 backdrop-blur-md space-y-2.5">
        <p className="text-sm text-center text-[#ebe2d0]">{chapter.caption}</p>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#d4a853] to-cyan-400 transition-all duration-100"
            style={{ width: `${(elapsed / TOTAL_DEMO_SEC) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
};
