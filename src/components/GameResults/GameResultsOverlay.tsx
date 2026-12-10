import React from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Home, Trophy, Skull } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

export const GameResultsOverlay: React.FC = () => {
  const s = useGameStore();

  if (s.phase !== 'victory' && s.phase !== 'gameover') return null;

  const isVictory = s.phase === 'victory';
  const totalKeys = s.maze?.keys.length ?? 0;
  const optimalDist = s.maze ? Math.round(s.maze.optimalKeyOrderDistance * s.maze.cellSize) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-lg p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`w-full max-w-xl rounded-2xl border p-8 space-y-6 text-center shadow-2xl ${
          isVictory
            ? 'border-[#d4a853]/50 bg-[#120e10]'
            : 'border-[#c81d25]/55 bg-[#13080b]'
        }`}
      >
        <div className="flex justify-center">
          {isVictory ? (
            <Trophy className="w-14 h-14 text-[#f5cb5c]" />
          ) : (
            <Skull className="w-14 h-14 text-[#ef4444]" />
          )}
        </div>

        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-[0.4em] text-[#77777D]">
            DREADMAZE – NO WAY OUT
          </div>
          <div
            className={`text-xs uppercase tracking-[0.35em] ${
              isVictory ? 'text-[#B89B65]' : 'text-[#A11220]'
            }`}
          >
            {isVictory ? 'Escape Complete' : 'Captured by the Spirit'}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#ebe2d0]">
            {isVictory
              ? 'YOU ESCAPED... BUT THE PALACE REMEMBERS.'
              : 'THE PALACE CLAIMED ANOTHER SOUL.'}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left text-xs">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[#ebe2d0]/55">{isVictory ? 'Completion Time' : 'Survival Time'}</div>
            <div className="font-mono text-base text-[#ebe2d0] mt-0.5">{s.elapsedSeconds}s</div>
          </div>
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[#ebe2d0]/55">Keys Collected</div>
            <div className="font-mono text-base text-[#f5cb5c] mt-0.5">
              {s.collectedKeys.length} / {totalKeys}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[#ebe2d0]/55">Distance Traveled</div>
            <div className="font-mono text-base text-[#ebe2d0] mt-0.5">
              {Math.round(s.distanceTraveled)} m
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[#ebe2d0]/55">Rooms Explored</div>
            <div className="font-mono text-base text-[#ebe2d0] mt-0.5">{s.visitedCells.length}</div>
          </div>
          {isVictory ? (
            <>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[#ebe2d0]/55">DP Optimal Dist.</div>
                <div className="font-mono text-base text-cyan-300 mt-0.5">{optimalDist} m</div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[#ebe2d0]/55">Route Efficiency</div>
                <div className="font-mono text-base text-emerald-400 mt-0.5">
                  {s.routeEfficiencyPercent}%
                </div>
              </div>
            </>
          ) : (
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[#ebe2d0]/55">Ghost Encounters</div>
              <div className="font-mono text-base text-[#ff6b6b] mt-0.5">{s.ghostEncounters}</div>
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-white/5 border border-[#d4a853]/30">
          <div className="text-xs uppercase tracking-widest text-[#d4a853]">Final Score</div>
          <div className="font-display text-4xl font-bold text-[#f5cb5c] mt-1">{s.finalScore}</div>
        </div>

        <div className="flex flex-wrap gap-3 justify-center">
          <button
            onClick={() => s.startNewGame(s.difficulty, s.seedInput, true)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#d4a853] text-[#100c12] font-bold hover:bg-[#e6bc65] transition"
          >
            <RotateCcw className="w-4 h-4" /> Retry Same Seed
          </button>
          <button
            onClick={() => s.returnToMenu()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/15 bg-white/5 text-[#ebe2d0] hover:bg-white/10 transition"
          >
            <Home className="w-4 h-4" /> Main Menu
          </button>
        </div>
      </motion.div>
    </div>
  );
};
