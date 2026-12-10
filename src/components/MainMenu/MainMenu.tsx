import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, VolumeX, X } from 'lucide-react';
import { DifficultyId } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';
import { MenuBackground3D } from './MenuBackground3D';
import { DreadmazeLogo } from './DreadmazeLogo';
import { DifficultyScreen } from './DifficultyScreen';
import { MultiplayerPreviewScreen } from './MultiplayerPreviewScreen';
import { SettingsModal } from '../Settings/SettingsModal';
import { soundEngine } from '../../game/audio/soundEngine';
import { requestMobileFullscreenLandscape } from '../../game/mobile/FullscreenAndOrientation';

type ActiveModal = null | 'difficulty' | 'multiplayer' | 'leaderboard' | 'howto' | 'settings' | 'about';

interface NavItemProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  badge?: string;
  delay?: number;
}

const MenuNavButton: React.FC<NavItemProps> = ({
  label,
  onClick,
  disabled = false,
  primary = false,
  badge,
  delay = 0,
}) => {
  if (primary) {
    return (
      <motion.button
        initial={{ opacity: 0, x: -14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.55, delay }}
        onMouseEnter={() => soundEngine.playUiHover()}
        onClick={() => {
          soundEngine.playUiConfirm();
          onClick();
        }}
        className="group relative flex items-center gap-4 w-full max-w-xs px-5 py-3.5 bg-gradient-to-r from-[#650810] via-[#A11220]/90 to-[#151518]/85 border-l-2 border-[#B89B65] text-left transition-all duration-200 hover:translate-x-1.5 hover:brightness-110 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65] shadow-lg shadow-[#650810]/25"
      >
        <span className="h-2 w-2 rotate-45 bg-[#B89B65] transition-transform duration-200 group-hover:scale-125" />
        <span className="font-display text-sm sm:text-base font-bold tracking-[0.26em] text-[#E5DFD3] uppercase">
          {label}
        </span>
      </motion.button>
    );
  }

  return (
    <motion.button
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay }}
      disabled={disabled}
      onMouseEnter={() => {
        if (!disabled) soundEngine.playUiHover();
      }}
      onClick={() => {
        if (disabled) return;
        soundEngine.playUiConfirm();
        onClick();
      }}
      className={`group relative flex items-center gap-3 w-full max-w-xs py-2 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65] ${
        disabled
          ? 'cursor-not-allowed text-[#77777D]/35'
          : 'text-[#E5DFD3]/75 hover:text-[#E5DFD3] hover:translate-x-2'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-3.5 w-[2px] transition-all duration-200 ${
          disabled
            ? 'bg-transparent'
            : 'bg-[#A11220] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100'
        }`}
      />
      <span className="text-xs sm:text-sm font-medium tracking-[0.24em] uppercase">{label}</span>
      {badge && (
        <span className="ml-1.5 inline-flex items-center px-2 py-0.5 text-[9px] font-bold tracking-[0.2em] uppercase bg-[#A11220]/25 border border-[#A11220]/70 text-[#E5DFD3] animate-pulse">
          {badge}
        </span>
      )}
    </motion.button>
  );
};

export const MainMenu: React.FC = () => {
  const s = useGameStore();
  const [modal, setModal] = useState<ActiveModal>(null);
  const [boardDiff, setBoardDiff] = useState<DifficultyId>(s.difficulty);
  const [fadingToBlack, setFadingToBlack] = useState(false);

  // Unlock atmospheric audio seamlessly on first menu pointer/key interaction
  useEffect(() => {
    const unlock = () => soundEngine.ensureUnlocked();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Close overlays with Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modal) {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal]);

  const launchWithFade = (action: () => void) => {
    soundEngine.ensureUnlocked();
    requestMobileFullscreenLandscape();
    setFadingToBlack(true);
    window.setTimeout(() => {
      action();
    }, 420);
  };

  const handleNewGame = (diffOverride?: DifficultyId) => {
    launchWithFade(() => s.startNewGame(diffOverride ?? s.difficulty, s.seedInput));
  };

  const handleContinue = () => {
    launchWithFade(() => s.continueSavedGame());
  };

  const handleStartDemo = () => {
    soundEngine.playUiConfirm();
    launchWithFade(() => s.setScreen('demo'));
  };

  const toggleMute = () => {
    soundEngine.ensureUnlocked();
    s.updateSettings({ muted: !s.muted });
    soundEngine.syncVolumes();
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden select-none bg-[#080809] text-[#E5DFD3]">
      <MenuBackground3D />

      {/* Main Layout: Left Title & Minimalist Navigation, Right Open Palace Showcase */}
      <div className="relative z-10 flex min-h-screen flex-col justify-between px-6 py-7 sm:px-12 lg:px-20 lg:py-10">
        {/* Top-Right Secondary Academic Demo & Audio Control */}
        <div className="flex items-center justify-end gap-4">
          <button
            onClick={toggleMute}
            aria-label={s.muted ? 'Unmute Audio' : 'Mute Audio'}
            title={s.muted ? 'Unmute Audio' : 'Mute Audio'}
            className="p-2 text-[#77777D] hover:text-[#E5DFD3] transition focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65]"
          >
            {s.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div className="group relative">
            <button
              onMouseEnter={() => soundEngine.playUiHover()}
              onClick={handleStartDemo}
              className="text-[11px] font-medium tracking-[0.26em] uppercase text-[#B89B65]/85 hover:text-[#E5DFD3] border-b border-[#B89B65]/30 hover:border-[#A11220] pb-1 transition focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#B89B65]"
            >
              EL DEMONSTRATION
            </button>
            <div className="pointer-events-none absolute right-0 top-full mt-2 w-64 bg-[#151518]/95 border border-[#4A3B30]/50 px-3 py-2 text-[11px] text-[#E5DFD3]/85 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 shadow-xl">
              Advanced Algorithms — 3–4 Minute Academic Showcase
            </div>
          </div>
        </div>

        {/* Left Column: Title Logo + Minimalist Vertical Menu */}
        <div className="my-auto py-8 max-w-xl space-y-10">
          <DreadmazeLogo showTagline />

          <nav aria-label="Main Menu" className="flex flex-col items-start space-y-1.5">
            <MenuNavButton label="NEW GAME" primary delay={0.35} onClick={() => handleNewGame()} />
            <MenuNavButton
              label="CONTINUE"
              disabled={!s.hasSavedGame}
              delay={0.42}
              onClick={handleContinue}
            />
            <MenuNavButton
              label="MULTIPLAYER"
              badge="COMING SOON"
              delay={0.45}
              onClick={() => setModal('multiplayer')}
            />
            <MenuNavButton
              label="SELECT DIFFICULTY"
              delay={0.48}
              onClick={() => setModal('difficulty')}
            />
            <MenuNavButton label="SETTINGS" delay={0.54} onClick={() => setModal('settings')} />
            <MenuNavButton label="HOW TO PLAY" delay={0.6} onClick={() => setModal('howto')} />
            <MenuNavButton
              label="LEADERBOARD"
              delay={0.66}
              onClick={() => setModal('leaderboard')}
            />

            {/* Subtle Divider between Gameplay and Academic Features */}
            <div className="w-44 h-[1px] bg-gradient-to-r from-[#4A3B30]/75 via-[#77777D]/30 to-transparent my-3" />

            <MenuNavButton
              label="ALGORITHM LABORATORY"
              delay={0.72}
              onClick={() => {
                soundEngine.ensureUnlocked();
                s.setScreen('laboratory');
              }}
            />
            <MenuNavButton
              label="ABOUT PROJECT"
              delay={0.78}
              onClick={() => setModal('about')}
            />
          </nav>
        </div>

        {/* Subtle Institutional Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] tracking-wider text-[#77777D]/80">
          <span>RV College of Engineering · Department of ISE · Advanced Algorithms</span>
          <span className="hidden sm:inline text-[#77777D]/60">
            Press [V] in-game for Live Algorithm Visualization
          </span>
        </footer>
      </div>

      {/* Cinematic Fade-to-Black Curtain on Game Start */}
      <AnimatePresence>
        {fadingToBlack && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            className="fixed inset-0 z-50 bg-[#080809] pointer-events-auto"
          />
        )}
      </AnimatePresence>

      {/* Full-Screen Difficulty Selection Screen */}
      <AnimatePresence>
        {modal === 'difficulty' && (
          <DifficultyScreen
            onBack={() => setModal(null)}
            onStartSurvival={(chosenDiff) => {
              setModal(null);
              handleNewGame(chosenDiff);
            }}
          />
        )}
      </AnimatePresence>

      {/* Full-Screen Multiplayer Coming Soon Preview Screen */}
      <AnimatePresence>
        {modal === 'multiplayer' && (
          <MultiplayerPreviewScreen onBack={() => setModal(null)} />
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} />}

      {/* Leaderboard Modal */}
      {modal === 'leaderboard' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080809]/85 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl border border-[#4A3B30]/60 bg-[#151518] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl text-[#E5DFD3] tracking-wider">
                SURVIVOR LEADERBOARD
              </h2>
              <button
                onClick={() => setModal(null)}
                className="p-1.5 text-[#77777D] hover:text-[#E5DFD3] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-2">
              {(['easy', 'normal', 'hard', 'nightmare'] as DifficultyId[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setBoardDiff(d)}
                  className={`px-3.5 py-1.5 text-xs uppercase tracking-widest transition ${
                    boardDiff === d
                      ? 'bg-[#A11220] text-[#E5DFD3] font-semibold'
                      : 'bg-[#080809] text-[#77777D] hover:text-[#E5DFD3]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {(s.leaderboards[boardDiff] || []).length === 0 ? (
                <p className="text-sm text-[#77777D] py-8 text-center">
                  No escapes recorded on {boardDiff} difficulty yet.
                </p>
              ) : (
                s.leaderboards[boardDiff].map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between p-3 bg-[#080809]/80 border-l-2 border-[#B89B65]/60 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-display text-base text-[#B89B65]">#{idx + 1}</span>
                      <div>
                        <div className="font-semibold text-[#E5DFD3]">Score: {entry.score}</div>
                        <div className="text-[#77777D] font-mono">Seed: {entry.seed}</div>
                      </div>
                    </div>
                    <div className="text-right text-[#E5DFD3]/80">
                      <div>
                        {entry.completionTimeSec}s · {entry.efficiencyPercent}% eff.
                      </div>
                      <div className="text-[#77777D]">Hints: {entry.hintsUsed}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* How to Play Modal */}
      {modal === 'howto' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080809]/85 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl border border-[#4A3B30]/60 bg-[#151518] p-6 space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl text-[#E5DFD3] tracking-wider">
                HOW TO SURVIVE
              </h2>
              <button
                onClick={() => setModal(null)}
                className="p-1.5 text-[#77777D] hover:text-[#E5DFD3] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              {[
                ['W A S D', 'Move through palace corridors'],
                ['Mouse (Click Viewport)', 'Look around (Pointer Lock)'],
                ['Shift', 'Sprint (consumes stamina, louder footsteps)'],
                ['Ctrl / C', 'Crouch (quieter movement)'],
                ['Space', 'Jump'],
                ['E', 'Collect keys/items, open/close doors, hide in wardrobes, solve altars'],
                ['F', 'Toggle Flashlight'],
                ['R', 'Replace Flashlight Battery'],
                ['Tab', 'Open Inventory & Lore Notes'],
                ['M', 'Expand / Minimize Map (Easy & Normal)'],
                ['H', 'Use Bitmask DP Escape Hint'],
                ['V', 'Live Algorithm Visualization Mode'],
                ['Esc', 'Pause & Save'],
              ].map(([k, desc]) => (
                <div key={k} className="p-2.5 bg-[#080809]/70 border-l-2 border-[#B89B65]/40">
                  <span className="font-mono text-[#B89B65] font-semibold">{k}</span>
                  <div className="text-[#E5DFD3]/75 mt-0.5">{desc}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#77777D] leading-relaxed">
              <strong className="text-[#E5DFD3]">Survival Tip:</strong> Rajkumari Chhaya hears
              sprinting and door interactions, and navigates using real A* pathfinding. Closing
              wooden doors behind you forces her to recompute a longer route, while hiding inside
              teak wardrobes breaks line of sight.
            </p>
          </div>
        </div>
      )}

      {/* About Project Modal (Academic details + Algorithms under the hood) */}
      {modal === 'about' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080809]/85 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl border border-[#4A3B30]/60 bg-[#151518] p-6 space-y-4 max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl text-[#E5DFD3] tracking-wider">
                ABOUT PROJECT
              </h2>
              <button
                onClick={() => setModal(null)}
                className="p-1.5 text-[#77777D] hover:text-[#E5DFD3] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4 text-sm text-[#E5DFD3]/85 leading-relaxed">
              <div className="p-4 bg-[#080809]/80 border-l-2 border-[#A11220]">
                <div className="text-[11px] uppercase tracking-widest text-[#B89B65]">
                  Official Academic Title
                </div>
                <div className="font-display text-base font-semibold mt-1 text-[#E5DFD3]">
                  DREADMAZE – Procedural Maze Generation and Intelligent Adversarial Pathfinding in a
                  3D Horror Survival Game Using Advanced Graph Algorithms.
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-[#080809]/70 border border-white/5">
                  <div className="text-[#77777D]">Institution</div>
                  <div className="font-semibold text-[#E5DFD3]">RV College of Engineering</div>
                </div>
                <div className="p-3 bg-[#080809]/70 border border-white/5">
                  <div className="text-[#77777D]">Department</div>
                  <div className="font-semibold text-[#E5DFD3]">
                    Information Science and Engineering
                  </div>
                </div>
                <div className="p-3 bg-[#080809]/70 border border-white/5">
                  <div className="text-[#77777D]">Course &amp; Project Type</div>
                  <div className="font-semibold text-[#E5DFD3]">
                    Advanced Algorithms (CS355TBB) · Experiential Learning
                  </div>
                </div>
                <div className="p-3 bg-[#080809]/70 border border-white/5">
                  <div className="text-[#77777D]">Faculty Guide</div>
                  <div className="font-semibold text-[#B89B65]">Prof. Kavitha S N</div>
                </div>
              </div>

              <div className="p-3.5 bg-[#080809]/70 border border-white/5 text-xs">
                <div className="text-[#B89B65] uppercase tracking-wider font-semibold mb-2">
                  Team Members
                </div>
                <ul className="grid sm:grid-cols-3 gap-2 font-mono text-[#E5DFD3]">
                  <li className="p-2 bg-[#151518] border border-white/5">Gangadhar – 1RV25IS401</li>
                  <li className="p-2 bg-[#151518] border border-white/5">Nithish S – 1RV25IS406</li>
                  <li className="p-2 bg-[#151518] border border-white/5">
                    Nandan Poojari – 1RV25IS405
                  </li>
                </ul>
              </div>

              <div className="space-y-2 text-xs">
                <div className="text-[#B89B65] uppercase tracking-wider font-semibold">
                  Real-Time Algorithms Under the Hood
                </div>
                <div className="p-3 bg-[#080809]/70 border-l-2 border-[#B89B65]/50">
                  <div className="font-semibold text-[#E5DFD3]">
                    1. Randomized Kruskal&apos;s + Disjoint Set Union
                  </div>
                  <p className="text-[#77777D] mt-0.5">
                    Union by Rank &amp; Path Compression generate a guaranteed-connected royal
                    palace graph validated via State-Space BFS for locked-door solvability.
                  </p>
                </div>
                <div className="p-3 bg-[#080809]/70 border-l-2 border-[#A11220]/70">
                  <div className="font-semibold text-[#E5DFD3]">2. Intelligent A* Ghost AI</div>
                  <p className="text-[#77777D] mt-0.5">
                    Grid line-of-sight raycasting, acoustic noise investigation, and dynamic
                    binary-heap A* path recalculation around wooden doors.
                  </p>
                </div>
                <div className="p-3 bg-[#080809]/70 border-l-2 border-[#77777D]/60">
                  <div className="font-semibold text-[#E5DFD3]">
                    3. Weighted Dijkstra, BFS &amp; Bitmask DP
                  </div>
                  <p className="text-[#77777D] mt-0.5">
                    Weighted hazard routing, unweighted reachability validation, and O(K²·2ᴷ) optimal
                    key collection tour planning vs. Nearest-Key Greedy.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
