import React, { useState } from 'react';
import { ArrowLeft, GitBranch, Route, Layers, BarChart3 } from 'lucide-react';
import { useGameStore } from '../stores/useGameStore';
import { MazeGenerationLab } from './MazeGeneration/MazeGenerationLab';
import { PathfindingComparisonLab } from './PathfindingComparison/PathfindingComparisonLab';
import { DynamicProgrammingLab } from './DynamicProgramming/DynamicProgrammingLab';
import { ComplexityAnalysisLab } from './ComplexityAnalysis/ComplexityAnalysisLab';

type LabTab = 'maze' | 'pathfinding' | 'dp' | 'complexity';

export const AlgorithmLaboratory: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const [tab, setTab] = useState<LabTab>('maze');

  const tabs: Array<{ id: LabTab; label: string; icon: React.ReactNode }> = [
    { id: 'maze', label: 'Lab 1: Maze Generation (Kruskal + DSU)', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'pathfinding', label: 'Lab 2: Pathfinding (BFS vs Dijkstra vs A*)', icon: <Route className="w-4 h-4" /> },
    { id: 'dp', label: 'Lab 3: Bitmask DP Key Optimization', icon: <Layers className="w-4 h-4" /> },
    { id: 'complexity', label: 'Lab 4: Complexity & Benchmarks', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen w-full bg-[#070509] text-[#ebe2d0] overflow-y-auto p-4 sm:p-8">
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d4a853]/25 pb-4">
          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-[0.35em] text-[#B89B65]">
              RV College of Engineering · Advanced Algorithms (CS355TBB) · Experiential Learning
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#E5DFD3]">
              DREADMAZE — ALGORITHM LABORATORY
            </h1>
          </div>
          <button
            onClick={() => setScreen('menu')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4 text-[#d4a853]" /> Back to Main Menu
          </button>
        </header>

        <nav className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition ${
                tab === t.id
                  ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#f5cb5c]'
                  : 'border-white/10 bg-white/5 text-[#ebe2d0]/70 hover:bg-white/10'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>

        <main>
          {tab === 'maze' && <MazeGenerationLab />}
          {tab === 'pathfinding' && <PathfindingComparisonLab />}
          {tab === 'dp' && <DynamicProgrammingLab />}
          {tab === 'complexity' && <ComplexityAnalysisLab />}
        </main>
      </div>
    </div>
  );
};
