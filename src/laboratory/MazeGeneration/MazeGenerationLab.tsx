import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, SkipForward, RotateCcw, Dices } from 'lucide-react';
import { DisjointSet } from '../../algorithms/disjointSet';
import { generatePalaceMaze } from '../../algorithms/kruskal';
import { OPPOSITE_DIR } from '../../algorithms/gridGraph';

const COMPONENT_PALETTE = [
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#84cc16',
  '#f97316',
  '#14b8a6',
  '#6366f1',
];

export const MazeGenerationLab: React.FC = () => {
  const [size, setSize] = useState(15);
  const [seed, setSeed] = useState('RVCE-KRUSKAL-1');
  const [speed, setSpeed] = useState(6); // steps per frame
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const maze = useMemo(
    () =>
      generatePalaceMaze({
        rows: size,
        cols: size,
        seed,
        requiredKeys: 3,
        loopRatio: 0.08,
        recordSteps: true,
      }),
    [size, seed]
  );

  const steps = maze.kruskalSteps ?? [];

  useEffect(() => {
    setStepIdx(0);
    setPlaying(true);
  }, [maze]);

  useEffect(() => {
    if (!playing || stepIdx >= steps.length) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= steps.length) {
          setPlaying(false);
          return steps.length;
        }
        return Math.min(steps.length, prev + speed);
      });
    }, 35);
    return () => window.clearInterval(id);
  }, [playing, speed, stepIdx, steps.length]);

  // Replay DSU up to stepIdx to render true component colors & walls
  const currentState = useMemo(() => {
    const total = size * size;
    const dsu = new DisjointSet(total);
    const walls = Array.from({ length: total }, () => ({ N: true, S: true, E: true, W: true }));
    let accepted = 0;
    let rejected = 0;
    let loopCount = 0;

    for (let i = 0; i < stepIdx && i < steps.length; i++) {
      const st = steps[i];
      if (!st.isLoopEdge) {
        const res = dsu.union(st.edge.u, st.edge.v);
        if (res.merged) {
          accepted++;
          walls[st.edge.u][st.edge.directionFromU] = false;
          walls[st.edge.v][OPPOSITE_DIR[st.edge.directionFromU]] = false;
        } else {
          rejected++;
        }
      } else {
        loopCount++;
        walls[st.edge.u][st.edge.directionFromU] = false;
        walls[st.edge.v][OPPOSITE_DIR[st.edge.directionFromU]] = false;
      }
    }

    return {
      components: dsu.components,
      unionOps: dsu.unionOperations,
      findOps: dsu.findOperations,
      snapshot: dsu.getComponentSnapshot(),
      walls,
      accepted,
      rejected,
      loopCount,
      lastStep: stepIdx > 0 ? steps[stepIdx - 1] : null,
    };
  }, [size, steps, stepIdx]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const px = 520;
    const cellPx = px / size;
    ctx.fillStyle = '#08060b';
    ctx.fillRect(0, 0, px, px);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const x = c * cellPx;
        const y = r * cellPx;
        const rep = currentState.snapshot[idx];
        const color =
          currentState.components === 1
            ? 'rgba(212, 168, 83, 0.14)'
            : `${COMPONENT_PALETTE[rep % COMPONENT_PALETTE.length]}44`;

        ctx.fillStyle = color;
        ctx.fillRect(x + 1, y + 1, cellPx - 2, cellPx - 2);

        const w = currentState.walls[idx];
        ctx.strokeStyle = '#c9a362';
        ctx.lineWidth = Math.max(1, cellPx * 0.08);
        ctx.beginPath();
        if (w.N) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellPx, y);
        }
        if (w.S) {
          ctx.moveTo(x, y + cellPx);
          ctx.lineTo(x + cellPx, y + cellPx);
        }
        if (w.W) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + cellPx);
        }
        if (w.E) {
          ctx.moveTo(x + cellPx, y);
          ctx.lineTo(x + cellPx, y + cellPx);
        }
        ctx.stroke();
      }
    }

    // Highlight current candidate edge
    if (currentState.lastStep) {
      const e = currentState.lastStep.edge;
      const x1 = (e.uCoord.col + 0.5) * cellPx;
      const y1 = (e.uCoord.row + 0.5) * cellPx;
      const x2 = (e.vCoord.col + 0.5) * cellPx;
      const y2 = (e.vCoord.row + 0.5) * cellPx;
      ctx.strokeStyle = currentState.lastStep.accepted ? '#22c55e' : '#ef4444';
      ctx.lineWidth = Math.max(2.5, cellPx * 0.18);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }, [size, currentState]);

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 flex flex-col items-center bg-[#0d0a11] border border-white/10 rounded-2xl p-5">
        <canvas
          ref={canvasRef}
          width={520}
          height={520}
          className="w-full max-w-[500px] aspect-square rounded-xl border border-[#d4a853]/25"
        />
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#ebe2d0]/75">
          <span className="flex items-center gap-1.5">
            <i className="w-3 h-1 bg-emerald-500 inline-block" /> Accepted Edge (Union)
          </span>
          <span className="flex items-center gap-1.5">
            <i className="w-3 h-1 bg-red-500 inline-block" /> Rejected Cycle Edge
          </span>
          <span>Cell Tint = Connected Component Root</span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4 text-xs">
        <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-5 space-y-4">
          <h3 className="font-display text-lg text-[#f5cb5c]">
            Randomized Kruskal&apos;s + Disjoint Set Union
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[#ebe2d0]/60 block mb-1">Dimensions</label>
              <select
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="w-full rounded-lg bg-[#16111c] border border-white/15 px-3 py-2 text-[#ebe2d0]"
              >
                {[11, 15, 21, 31, 41].map((n) => (
                  <option key={n} value={n}>
                    {n} × {n} ({n * n} vertices)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[#ebe2d0]/60 block mb-1">Seed</label>
              <div className="flex gap-1">
                <input
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                  className="w-full rounded-lg bg-[#16111c] border border-white/15 px-2.5 py-2 font-mono text-[#f5cb5c]"
                />
                <button
                  onClick={() => setSeed(`LAB-${Math.floor(1000 + Math.random() * 9000)}`)}
                  className="px-2.5 rounded-lg bg-white/10 hover:bg-white/15"
                >
                  <Dices className="w-4 h-4 text-[#d4a853]" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[#ebe2d0]/70">
              <span>Animation Speed ({speed} steps/tick)</span>
              <span>
                Step {stepIdx} / {steps.length}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-full accent-[#d4a853]"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setPlaying(!playing)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#d4a853] text-[#100c12] font-bold"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? 'Pause' : 'Resume'}
            </button>
            <button
              onClick={() => {
                setPlaying(false);
                setStepIdx((s) => Math.min(steps.length, s + 1));
              }}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 flex items-center gap-1"
            >
              <SkipForward className="w-4 h-4" /> Step
            </button>
            <button
              onClick={() => {
                setStepIdx(0);
                setPlaying(true);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 flex items-center gap-1"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>
        </div>

        {/* Live Telemetry */}
        <div className="grid grid-cols-2 gap-2.5">
          {[
            ['Vertices (V)', maze.metrics.vertices],
            ['Candidate Edges (E)', maze.metrics.candidateEdges],
            ['Accepted Tree Edges', `${currentState.accepted} / ${maze.metrics.vertices - 1}`],
            ['Rejected (Cycle) Edges', currentState.rejected],
            ['Loop Passages Added', currentState.loopCount],
            ['Connected Components', currentState.components],
            ['DSU Union Ops', currentState.unionOps],
            ['DSU Find Ops', currentState.findOps],
            ['Full Gen Time', `${maze.metrics.generationTimeMs.toFixed(3)} ms`],
            ['Validated Solvable', maze.validationPassed ? 'YES (BFS Pass)' : 'NO'],
          ].map(([k, v]) => (
            <div key={String(k)} className="p-3 rounded-xl bg-[#0d0a11] border border-white/10">
              <div className="text-[10px] uppercase text-[#ebe2d0]/55">{k}</div>
              <div className="font-mono text-sm text-[#f5cb5c] mt-0.5">{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
