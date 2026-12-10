import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Dices, Play } from 'lucide-react';
import { DIFFICULTY_CONFIGS, DifficultyId } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';
import { soundEngine } from '../../game/audio/soundEngine';

interface DifficultyScreenProps {
  onBack: () => void;
  onStartSurvival: (difficulty: DifficultyId) => void;
}

const DIFF_LORE: Record<DifficultyId, string> = {
  easy: 'Balanced exploration. Full palace map and an eternal lantern.',
  normal: 'The intended horror experience. Limited lantern cells and partial map memory.',
  hard: 'Two spirits prowl larger wings. No map. Scarcity defines every corridor.',
  nightmare: 'Three relentless spirits across a sprawling 41×41 labyrinth. Zero hints.',
};

export const DifficultyScreen: React.FC<DifficultyScreenProps> = ({
  onBack,
  onStartSurvival,
}) => {
  const difficulty = useGameStore((s) => s.difficulty);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const seedInput = useGameStore((s) => s.seedInput);
  const setSeedInput = useGameStore((s) => s.setSeedInput);

  const randomizeSeed = () => {
    soundEngine.playUiHover();
    const words = ['CHHAYA', 'DARBAR', 'SINGHDWAR', 'SURYA', 'RAJAS', 'MANDIR'];
    const word = words[Math.floor(Math.random() * words.length)];
    const num = 1000 + Math.floor(Math.random() * 9000);
    setSeedInput(`${word}-${num}`);
  };

  const selectedCfg = DIFFICULTY_CONFIGS[difficulty];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-40 flex flex-col justify-between bg-[#080809]/92 backdrop-blur-md px-6 py-8 sm:px-12 lg:px-20 overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-[#4A3B30]/40 pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.35em] text-[#B89B65]">
            Choose Your Fate
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-[#E5DFD3] mt-1">
            SELECT DIFFICULTY
          </h2>
        </div>

        <button
          onClick={() => {
            soundEngine.playUiConfirm();
            onBack();
          }}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#77777D] hover:text-[#E5DFD3] transition focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65] px-2 py-1"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </div>

      {/* Difficulty Options Grid */}
      <div className="my-auto py-6 grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 grid sm:grid-cols-2 gap-3.5">
          {(Object.keys(DIFFICULTY_CONFIGS) as DifficultyId[]).map((id) => {
            const cfg = DIFFICULTY_CONFIGS[id];
            const isSelected = difficulty === id;
            return (
              <button
                key={id}
                onMouseEnter={() => soundEngine.playUiHover()}
                onClick={() => {
                  soundEngine.playUiConfirm();
                  setDifficulty(id);
                }}
                className={`group relative p-5 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65] ${
                  isSelected
                    ? 'bg-[#151518] border-l-2 border-[#A11220] shadow-lg'
                    : 'bg-[#151518]/55 border-l-2 border-transparent hover:bg-[#151518]/90 hover:border-[#B89B65]/60'
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span
                    className={`font-display text-xl font-bold tracking-wider ${
                      isSelected ? 'text-[#E5DFD3]' : 'text-[#E5DFD3]/75 group-hover:text-[#E5DFD3]'
                    }`}
                  >
                    {cfg.label}
                  </span>
                  <span className="font-mono text-xs text-[#B89B65]">
                    {cfg.mazeSize}×{cfg.mazeSize}
                  </span>
                </div>

                <p className="mt-2 text-xs text-[#77777D] leading-relaxed">{DIFF_LORE[id]}</p>

                <div className="mt-4 grid grid-cols-2 gap-y-1.5 text-[11px] text-[#E5DFD3]/75 border-t border-white/5 pt-3">
                  <span>
                    Ghosts: <strong className="text-[#E5DFD3]">{cfg.ghostCount}</strong>
                  </span>
                  <span>
                    Keys: <strong className="text-[#B89B65]">{cfg.requiredKeys}</strong>
                  </span>
                  <span>
                    Flashlight:{' '}
                    <strong className="text-[#E5DFD3]">
                      {cfg.flashlightUnlimited ? 'Unlimited' : 'Limited'}
                    </strong>
                  </span>
                  <span>
                    Minimap:{' '}
                    <strong className="text-[#E5DFD3] capitalize">{cfg.minimapMode}</strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Detail & Seed Configuration */}
        <div className="lg:col-span-5 bg-[#151518]/80 p-6 space-y-6 border-l border-[#4A3B30]/40">
          <div>
            <div className="text-[11px] uppercase tracking-[0.3em] text-[#A11220] font-semibold">
              Selected Profile
            </div>
            <h3 className="font-display text-2xl font-bold text-[#E5DFD3] mt-1">
              {selectedCfg.label} Mode
            </h3>
            <p className="text-xs text-[#77777D] mt-1">{DIFF_LORE[difficulty]}</p>
          </div>

          <div className="space-y-2 text-xs text-[#E5DFD3]/80">
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-[#77777D]">Palace Dimensions</span>
              <span className="font-mono">{selectedCfg.mazeSize} × {selectedCfg.mazeSize} cells</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-[#77777D]">Hostile Spirits</span>
              <span className="font-mono">
                {selectedCfg.ghostCount} ({selectedCfg.ghostSpeed} m/s)
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-[#77777D]">Required Ancient Keys</span>
              <span className="font-mono text-[#B89B65]">{selectedCfg.requiredKeys}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-[#77777D]">Flashlight Battery</span>
              <span className="font-mono">
                {selectedCfg.flashlightUnlimited ? 'Unlimited' : 'Consumes on use'}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-[#77777D]">Escape Hints</span>
              <span className="font-mono">
                {selectedCfg.maxHints < 0 ? 'Unlimited' : selectedCfg.maxHints}
              </span>
            </div>
          </div>

          {/* Maze Seed Configuration */}
          <div className="space-y-2 pt-1">
            <label
              htmlFor="dreadmaze-seed-input"
              className="block text-[11px] uppercase tracking-widest text-[#B89B65]"
            >
              Palace Generation Seed
            </label>
            <div className="flex items-center gap-2">
              <input
                id="dreadmaze-seed-input"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                placeholder="RVCE-EL-2026"
                className="flex-1 bg-[#080809] border border-[#4A3B30]/60 px-3.5 py-2.5 font-mono text-xs text-[#E5DFD3] focus:outline-none focus:border-[#B89B65]"
              />
              <button
                onClick={randomizeSeed}
                title="Randomize Seed"
                className="px-3 py-2.5 bg-[#080809] border border-[#4A3B30]/60 text-[#B89B65] hover:text-[#E5DFD3] hover:border-[#B89B65] transition"
              >
                <Dices className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            onMouseEnter={() => soundEngine.playUiHover()}
            onClick={() => onStartSurvival(difficulty)}
            className="w-full flex items-center justify-center gap-3 py-4 px-6 bg-gradient-to-r from-[#650810] via-[#A11220] to-[#650810] text-[#E5DFD3] font-display text-base font-bold tracking-[0.22em] uppercase hover:brightness-110 transition shadow-xl shadow-[#650810]/30 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65]"
          >
            <Play className="w-4 h-4 fill-current" />
            BEGIN SURVIVAL
          </button>
        </div>
      </div>

      <div className="text-[11px] text-[#77777D] flex justify-between pt-2">
        <span>Randomized Kruskal&apos;s Algorithm guarantees 100% solvable progression.</span>
        <span className="hidden sm:inline">Press Esc or Back to return</span>
      </div>
    </motion.div>
  );
};
