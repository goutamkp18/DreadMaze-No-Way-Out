import React, { useEffect, useRef } from 'react';
import { DIFFICULTY_CONFIGS } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';

export const Minimap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maze = useGameStore((s) => s.maze);
  const difficulty = useGameStore((s) => s.difficulty);
  const minimapVisible = useGameStore((s) => s.minimapVisible);
  const playerCell = useGameStore((s) => s.playerCell);
  const visitedCells = useGameStore((s) => s.visitedCells);
  const collectedKeys = useGameStore((s) => s.collectedKeys);
  const activeHintPath = useGameStore((s) => s.activeHintPath);
  const ghosts = useGameStore((s) => s.ghosts);

  const cfg = DIFFICULTY_CONFIGS[difficulty];

  useEffect(() => {
    if (!maze || !minimapVisible || cfg.minimapMode === 'disabled') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 168;
    const cellPx = size / maze.cols;
    const visitedSet = new Set(visitedCells);
    const hintSet = new Set(activeHintPath);

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(10, 7, 12, 0.9)';
    ctx.fillRect(0, 0, size, size);

    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        const idx = r * maze.cols + c;
        const isVisited = visitedSet.has(idx);
        const visible = cfg.minimapMode === 'full' || isVisited;
        if (!visible) continue;

        const x = c * cellPx;
        const y = r * cellPx;

        if (hintSet.has(idx)) {
          ctx.fillStyle = 'rgba(245, 203, 92, 0.32)';
          ctx.fillRect(x, y, cellPx, cellPx);
        } else if (isVisited) {
          ctx.fillStyle = 'rgba(212, 168, 83, 0.1)';
          ctx.fillRect(x, y, cellPx, cellPx);
        }

        const cell = maze.cells[idx];
        ctx.strokeStyle = 'rgba(212, 168, 83, 0.55)';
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

    // Exit marker
    const er = Math.floor(maze.exitCell / maze.cols);
    const ec = maze.exitCell % maze.cols;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc((ec + 0.5) * cellPx, (er + 0.5) * cellPx, Math.max(2.5, cellPx * 0.28), 0, Math.PI * 2);
    ctx.fill();

    // Uncollected keys (if full minimap or cell visited)
    for (const k of maze.keys) {
      if (collectedKeys.includes(k.keyIndex)) continue;
      if (cfg.minimapMode === 'partial' && !visitedSet.has(k.cellIndex)) continue;
      ctx.fillStyle = k.color;
      ctx.fillRect(
        (k.coord.col + 0.3) * cellPx,
        (k.coord.row + 0.3) * cellPx,
        Math.max(3, cellPx * 0.4),
        Math.max(3, cellPx * 0.4)
      );
    }

    // Ghosts (only on Easy full minimap or when very close)
    if (cfg.minimapMode === 'full') {
      for (const g of ghosts) {
        const gr = Math.floor(g.cellIndex / maze.cols);
        const gc = g.cellIndex % maze.cols;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc((gc + 0.5) * cellPx, (gr + 0.5) * cellPx, Math.max(2.5, cellPx * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player marker
    const pr = Math.floor(playerCell / maze.cols);
    const pc = playerCell % maze.cols;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc((pc + 0.5) * cellPx, (pr + 0.5) * cellPx, Math.max(3, cellPx * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }, [maze, minimapVisible, cfg.minimapMode, playerCell, visitedCells, collectedKeys, activeHintPath, ghosts]);

  if (!maze || !minimapVisible || cfg.minimapMode === 'disabled') return null;

  return (
    <div className="rounded-xl border border-[#d4a853]/35 bg-[#0d090f]/80 p-2 backdrop-blur-md shadow-xl">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-[#d4a853] mb-1 px-1">
        <span>Palace Map ({cfg.minimapMode})</span>
        <span>[M]</span>
      </div>
      <canvas ref={canvasRef} width={168} height={168} className="rounded-lg block" />
    </div>
  );
};
