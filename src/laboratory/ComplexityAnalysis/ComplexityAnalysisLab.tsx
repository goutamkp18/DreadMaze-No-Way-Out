import React, { useEffect, useState } from 'react';
import { Play, Loader2 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { BenchmarkSuiteResult } from '../../algorithms/benchmark';
import { runBenchmarkInWorker } from '../../workers/runLabWorker';

const THEORETICAL_ROWS = [
  {
    algo: 'Randomized Kruskal + Optimized DSU',
    time: 'O(E α(V))',
    space: 'O(V + E)',
    notes: 'Union by Rank + Path Compression across shuffled grid edges',
  },
  {
    algo: 'Breadth-First Search (BFS)',
    time: 'O(V + E)',
    space: 'O(V)',
    notes: 'Optimal minimum-step shortest path in unweighted maze graph',
  },
  {
    algo: 'Dijkstra (Binary Min-Heap)',
    time: 'O((V + E) log V)',
    space: 'O(V)',
    notes: 'Nonnegative weighted routing avoiding danger zones',
  },
  {
    algo: 'A* (Consistent Manhattan Heuristic)',
    time: 'O((V + E) log V) worst',
    space: 'O(V)',
    notes: 'f(n) = g(n) + h(n) prunes search space toward target',
  },
  {
    algo: 'Bitmask Dynamic Programming (K keys)',
    time: 'O(K² · 2ᴷ)',
    space: 'O(K · 2ᴷ)',
    notes: 'Exact minimum-distance key tour excluding distance preprocessing',
  },
];

export const ComplexityAnalysisLab: React.FC = () => {
  const [suite, setSuite] = useState<BenchmarkSuiteResult | null>(null);
  const [loading, setLoading] = useState(false);

  const executeBenchmarks = async () => {
    setLoading(true);
    try {
      const res = await runBenchmarkInWorker([15, 21, 31, 41], [104729, 224737, 350377]);
      setSuite(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    executeBenchmarks();
  }, []);

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d0a11] p-4">
        <div>
          <h3 className="font-display text-base text-[#f5cb5c]">
            THEORETICAL COMPLEXITY VS EMPIRICAL WEB WORKER BENCHMARKS
          </h3>
          <p className="text-[#ebe2d0]/65 mt-0.5">
            Pure algorithm execution time measured via <code>performance.now()</code> across 3
            seeds per maze size, separated from 3D rendering.
          </p>
        </div>
        <button
          onClick={executeBenchmarks}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a853] text-[#100c12] font-bold disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Re-run Benchmarks (Web Worker)
        </button>
      </div>

      {/* Theoretical Complexity Table */}
      <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-white/10 text-[#d4a853] uppercase text-[11px]">
              <th className="p-2.5">Algorithm</th>
              <th className="p-2.5">Time Complexity</th>
              <th className="p-2.5">Space Complexity</th>
              <th className="p-2.5">Implementation Notes</th>
            </tr>
          </thead>
          <tbody>
            {THEORETICAL_ROWS.map((r) => (
              <tr key={r.algo} className="border-b border-white/5 text-[#ebe2d0]/85">
                <td className="p-2.5 font-semibold">{r.algo}</td>
                <td className="p-2.5 font-mono text-cyan-300">{r.time}</td>
                <td className="p-2.5 font-mono text-purple-300">{r.space}</td>
                <td className="p-2.5 text-[#ebe2d0]/65">{r.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {suite && (
        <>
          <div className="grid lg:grid-cols-2 gap-5">
            {/* Execution Time Chart */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 h-72">
              <div className="font-display text-xs text-[#f5cb5c] mb-2">
                AVERAGE EXECUTION TIME (ms) VS GRID SIZE
              </div>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={suite.rows}>
                  <XAxis dataKey="label" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip contentStyle={{ backgroundColor: '#120d17', border: '1px solid #d4a853' }} />
                  <Legend />
                  <Line type="monotone" dataKey="kruskalMs" stroke="#f5cb5c" name="Kruskal (ms)" strokeWidth={2} />
                  <Line type="monotone" dataKey="bfsMs" stroke="#38bdf8" name="BFS (ms)" strokeWidth={2} />
                  <Line type="monotone" dataKey="dijkstraMs" stroke="#c084fc" name="Dijkstra (ms)" strokeWidth={2} />
                  <Line type="monotone" dataKey="astarMs" stroke="#22c55e" name="A* (ms)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Nodes Explored Chart */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 h-72">
              <div className="font-display text-xs text-cyan-300 mb-2">
                AVERAGE NODES EXPLORED VS GRID SIZE
              </div>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart data={suite.rows}>
                  <XAxis dataKey="label" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip contentStyle={{ backgroundColor: '#120d17', border: '1px solid #d4a853' }} />
                  <Legend />
                  <Bar dataKey="bfsNodes" fill="#38bdf8" name="BFS Nodes" />
                  <Bar dataKey="dijkstraNodes" fill="#c084fc" name="Dijkstra Nodes" />
                  <Bar dataKey="astarNodes" fill="#22c55e" name="A* Nodes" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Empirical Data Table */}
          <div className="rounded-2xl border border-white/10 bg-[#0d0a11] p-4 overflow-x-auto">
            <div className="font-display text-xs text-[#d4a853] mb-2">
              MEASURED BENCHMARK RESULTS (MEAN OVER SEEDS {suite.seedsTested.join(', ')})
            </div>
            <table className="w-full font-mono text-[11px] text-right">
              <thead>
                <tr className="border-b border-white/10 text-[#ebe2d0]/60">
                  <th className="p-2 text-left">Grid</th>
                  <th className="p-2">V</th>
                  <th className="p-2">E</th>
                  <th className="p-2">Kruskal ms</th>
                  <th className="p-2">BFS ms</th>
                  <th className="p-2">Dijkstra ms</th>
                  <th className="p-2">A* ms</th>
                  <th className="p-2">DP ms</th>
                  <th className="p-2">A* Nodes</th>
                  <th className="p-2">BFS Nodes</th>
                </tr>
              </thead>
              <tbody>
                {suite.rows.map((r) => (
                  <tr key={r.label} className="border-b border-white/5">
                    <td className="p-2 text-left text-[#f5cb5c]">{r.label}</td>
                    <td className="p-2">{r.vertices}</td>
                    <td className="p-2">{r.edges}</td>
                    <td className="p-2">{r.kruskalMs.toFixed(4)}</td>
                    <td className="p-2">{r.bfsMs.toFixed(4)}</td>
                    <td className="p-2">{r.dijkstraMs.toFixed(4)}</td>
                    <td className="p-2">{r.astarMs.toFixed(4)}</td>
                    <td className="p-2">{r.dpMs.toFixed(4)}</td>
                    <td className="p-2 text-emerald-400">{r.astarNodes}</td>
                    <td className="p-2 text-cyan-300">{r.bfsNodes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
