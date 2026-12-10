import React, { useState } from 'react';
import { X, KeyRound, BatteryCharging, ScrollText, Sparkles } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

export const PuzzleAndInventoryModals: React.FC = () => {
  const s = useGameStore();
  const [attempt, setAttempt] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (s.activePuzzle) {
    const pz = s.activePuzzle;
    const handleSelect = (idx: number) => {
      if (attempt.includes(idx)) return;
      const next = [...attempt, idx];
      setAttempt(next);
      setErrorMsg(null);

      if (next.length === pz.solution.length) {
        const match = next.every((val, i) => val === pz.solution[i]);
        if (match) {
          setAttempt([]);
          s.solvePuzzle(pz.id);
        } else {
          setErrorMsg('The ancient mechanism rejects that sequence. Try again.');
          setAttempt([]);
        }
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
        <div className="w-full max-w-lg rounded-2xl border border-[#d4a853]/40 bg-[#110c13] p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#e07a2f]" />
              <h2 className="font-display text-xl text-[#ebe2d0]">{pz.title}</h2>
            </div>
            <button
              onClick={() => {
                setAttempt([]);
                s.closePuzzle();
              }}
              className="p-1.5 rounded-lg hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-[#ebe2d0]/85">{pz.prompt}</p>
          <div className="text-xs text-[#d4a853]">
            Selected sequence:{' '}
            {attempt.length === 0 ? 'None' : attempt.map((i) => pz.symbols[i]).join(' → ')}
          </div>
          {errorMsg && <div className="text-xs text-red-400">{errorMsg}</div>}
          <div className="grid grid-cols-2 gap-3">
            {pz.symbols.map((sym, idx) => (
              <button
                key={sym}
                onClick={() => handleSelect(idx)}
                className={`py-3.5 px-4 rounded-xl border text-sm font-medium transition ${
                  attempt.includes(idx)
                    ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#f5cb5c]'
                    : 'border-white/15 bg-white/5 hover:bg-white/10 text-[#ebe2d0]'
                }`}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (s.inventoryOpen && s.maze) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
        <div className="w-full max-w-2xl rounded-2xl border border-[#d4a853]/35 bg-[#100c12] p-6 space-y-5 max-h-[85vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl text-[#ebe2d0]">ROYAL INVENTORY &amp; LORE</h2>
            <button onClick={() => s.toggleInventory()} className="p-1.5 rounded-lg hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#d4a853]">
                <KeyRound className="w-4 h-4" /> Collected Keys ({s.collectedKeys.length}/
                {s.maze.keys.length})
              </div>
              {s.collectedKeys.length === 0 ? (
                <p className="text-xs text-[#ebe2d0]/55">No royal keys recovered yet.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {s.collectedKeys.map((kIdx) => {
                    const keyObj = s.maze!.keys.find((k) => k.keyIndex === kIdx);
                    return (
                      <li key={kIdx} className="flex items-center gap-2 text-[#f5cb5c]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ background: keyObj?.color ?? '#d4a853' }}
                        />
                        {keyObj?.name}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#d4a853]">
                <BatteryCharging className="w-4 h-4" /> Supplies &amp; Hints
              </div>
              <div className="text-xs space-y-1 text-[#ebe2d0]/80">
                <div>Spare Lantern Cells: {s.batteriesCount} (Press R to reload)</div>
                <div>
                  Escape Hints: {s.hintsRemaining < 0 ? 'Unlimited' : s.hintsRemaining} (Press H)
                </div>
                <div>Rooms Explored: {s.visitedCells.length} / {s.maze.cells.length}</div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#d4a853]">
              <ScrollText className="w-4 h-4" /> Discovered Royal Notes ({s.notesCollected.length})
            </div>
            {s.notesCollected.length === 0 ? (
              <p className="text-xs text-[#ebe2d0]/55">
                Explore royal bedchambers and corridors to uncover parchment diaries.
              </p>
            ) : (
              s.notesCollected.map((note) => (
                <div key={note.id} className="p-3.5 rounded-xl bg-[#1a131b] border border-[#d4a853]/20">
                  <div className="font-semibold text-xs text-[#f5cb5c]">{note.title}</div>
                  <p className="text-xs text-[#ebe2d0]/80 mt-1 italic">{note.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
