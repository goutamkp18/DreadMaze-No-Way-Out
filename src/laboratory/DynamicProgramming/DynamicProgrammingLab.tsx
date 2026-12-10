import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { generatePalaceMaze } from '../../algorithms/kruskal';
import { optimizeKeyCollection } from '../../algorithms/keyOptimization';

export const DynamicProgrammingLab: React.FC = () => {
  const [size, setSize] = useState(21);
  const [keyCount, setKeyCount] = useState(4);
  const [seed, setSeed] = useState('RVCE-DP-2026');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { maze, dp } = useMemo(() => {
    const m = generatePalaceMaze({
      rows: size,
      cols: size,
      seed,
      requiredKeys: keyCount,
      loopRatio: 0.12,
    });
    const res = optimizeKeyCollection(
      m.cells,
      m.rows,
      m.cols,
      m.startCell,
      m.exitCell,
      m.keys
    );
    return { maze: m, dp: res };
  }, [size, keyCount, seed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const px = 440;
    const cellPx = px / maze.cols;
    ctx.fillStyle = '#07050a';
    ctx.fillRect(0, 0, px, px);

    // Draw optimal full path cells
    const pathSet = new Set(dp.fullPathCells);
    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        const idx = r * maze.cols + c;
        const x = c * cellPx;
        const y = r * cellPx;
        if (pathSet.has(idx)) {
          ctx.fillStyle = 'rgba(245, 203, 92, 0.28)';
          ctx.fillRect(x + 1, y + 1, cellPx - 2, cellPx - 2);
        }
        const cell = maze.cells[idx];
        ctx.strokeStyle = '#5e4933';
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

    // Draw sequence lines between Start -> Ordered Keys -> Exit
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    dp.keyCellSequence.forEach((cellIdx, i) => {
      const r = Math.floor(cellIdx / maze.cols);
      const c = cellIdx % maze.cols;
      const cx = (c + 0.5) * cellPx;
      const cy = (r + 0.5) * cellPx;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Start
    const sr = Math.floor(maze.startCell / maze.cols);
    const sc = maze.startCell % maze.cols;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc((sc + 0.5) * cellPx, (sr + 0.5) * cellPx, 6, 0, Math.PI * 2);
    ctx.fill();

    // Exit
    const er = Math.floor(maze.exitCell / maze.cols);
    const ec = maze.exitCell % maze.cols;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc((ec + 0.5) * cellPx, (er + 0.5) * cellPx, 6, 0, Math.PI * 2);
    ctx.fill();

    // Numbered keys in DP order
    dp.keyOrder.forEach((keyIdx, orderPos) => {
      const k = maze.keys[keyIdx];
      const cx = (k.coord.col + 0.5) * cellPx;
      const cy = (k.coord.row + 0.5) * cellPx;
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050307';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(orderPos + 1), cx, cy);
    });
  }, [maze, dp]);

  const labels = ['Start', ...maze.keys.map((_, i) => `K${i + 1}`), 'Exit'];
  const compareChart = [
    { strategy: 'Bitmask DP (Optimal)', Distance: dp.optimalDistance },
    { strategy: 'Nearest-Key Greedy', Distance: dp.greedyDistance },
  ];

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d0a11] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="rounded-lg bg-[#16111c] border border-white/15 px-3 py-2"
          >
            {[15, 21, 31].map((n) => (
              <option key={n} value={n}>
                {n} × {n} Palace
              </option>
            ))}
          </select>

          <select
            value={keyCount}
            onChange={(e) => setKeyCount(Number(e.target.value))}
            className="rounded-lg bg-[#16111c] border border-white/15 px-3 py-2"
          >
            {[2, 3, 4, 5].map((k) => (
              <option key={k} value={k}>
                K = {k} Keys ({1 << k} bitmasks)
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <input
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              className="rounded-lg bg-[#16111c] border border-white/15 px-3 py-2 font-mono text-[#f5cb5c]"
            />
            <button
              onClick={() => setSeed(`DP-${Math.floor(1000 + Math.random() * 9000)}`)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/15"
            >
              <Dices className="w-4 h-4 text-[#d4a853]" />
            </button>
          </div>
        </div>

        <div className="font-mono text-cyan-300">
          States Evaluated: {dp.statesEvaluated} · Time: {dp.executionTimeMs.toFixed(3)} ms
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0d0a11] p-4 flex flex-col items-center">
          <div className="w-full text-left font-display text-sm text-[#f5cb5c] mb-2">
            OPTIMAL KEY COLLECTION TOUR (1 → {keyCount} → EXIT)
          </div>
          <canvas ref={canvasRef} width={440} height={440} className="w-full max-w-[420px] rounded-xl" />
          <div className="mt-3 text-center text-[#ebe2d0]/80">
            DP Sequence:{' '}
            <span className="font-mono text-[#f5cb5c]">
              Start → {dp.keyOrder.map((k) => `K${k + 1}`).join(' → ')} → Exit
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {/* Summary Comparison */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#0d0a11] border border-emerald-500/30">
              <div className="text-[#ebe2d0]/55 text-[10px] uppercase">Bitmask DP Optimal</div>
              <div className="font-mono text-xl text-emerald-400 mt-0.5">
                {dp.optimalDistance} steps
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0d0a11] border border-red-500/30">
              <div className="text-[#ebe2d0]/55 text-[10px] uppercase">Nearest-Key Greedy</div>
              <div className="font-mono text-xl text-red-400 mt-0.5">
                {dp.greedyDistance} steps
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0d0a11] border border-[#d4a853]/30">
              <div className="text-[#ebe2d0]/55 text-[10px] uppercase">DP Distance Saved</div>
              <div className="font-mono text-xl text-[#f5cb5c] mt-0.5">
                {dp.distanceSavings} ({dp.savingsPercent.toFixed(1)}%)
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareChart} layout="vertical">
                <XAxis type="number" stroke="#9ca3af" />
                <YAxis type="category" dataKey="strategy" width={140} stroke="#9ca3af" />
                <Tooltip contentStyle={{ backgroundColor: '#120d17', border: '1px solid #d4a853' }} />
                <Bar dataKey="Distance" fill="#d4a853" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Pairwise Distance Matrix */}
          <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 overflow-x-auto">
            <div className="font-display text-xs text-[#d4a853] mb-2">
              PAIRWISE SHORTEST-PATH DISTANCE MATRIX
            </div>
            <table className="w-full font-mono text-[11px] text-center">
              <thead>
                <tr className="text-[#ebe2d0]/60">
                  <th className="p-1.5 text-left">Node</th>
                  {labels.map((l) => (
                    <th key={l} className="p-1.5">
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dp.distanceMatrix.map((row, rIdx) => (
                  <tr key={rIdx} className="border-t border-white/5">
                    <td className="p-1.5 text-left text-[#f5cb5c]">{labels[rIdx]}</td>
                    {row.map((val, cIdx) => (
                      <td key={cIdx} className="p-1.5 text-[#ebe2d0]/85">
                        {Number.isFinite(val) ? val : '∞'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bitmask DP Table Preview */}
          <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 overflow-x-auto max-h-56 overflow-y-auto">
            <div className="font-display text-xs text-cyan-300 mb-2">
              DP[visitedKeysMask][currentKey] STATE TABLE
            </div>
            <table className="w-full font-mono text-[11px] text-center">
              <thead>
                <tr className="text-[#ebe2d0]/60">
                  <th className="p-1 text-left">Mask</th>
                  {maze.keys.map((_, kIdx) => (
                    <th key={kIdx} className="p-1">
                      End @ K{kIdx + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dp.dpTable.slice(1).map((row, idx) => {
                  const mask = idx + 1;
                  return (
                    <tr key={mask} className="border-t border-white/5">
                      <td className="p-1 text-left text-cyan-300">
                        {mask.toString(2).padStart(keyCount, '0')}
                      </td>
                      {row.map((val, kIdx) => (
                        <td key={kIdx} className="p-1">
                          {Number.isFinite(val) ? val : '—'}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
