import React from 'react';
import { motion } from 'framer-motion';
import {
  BatteryCharging,
  BatteryWarning,
  Heart,
  KeyRound,
  Pause,
  Zap,
  EyeOff,
} from 'lucide-react';
import { DIFFICULTY_CONFIGS } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';
import { Minimap } from '../Minimap/Minimap';
import { liveRuntime } from '../../game/liveState';
import { useIsMobileInput } from '../../game/mobile/useIsMobileInput';

export const GameHUD: React.FC = () => {
  const s = useGameStore();
  const isMobile = useIsMobileInput();
  if (!s.maze) return null;

  const totalKeys = s.maze.keys.length;
  const collectedCount = s.collectedKeys.length;
  const cfg = DIFFICULTY_CONFIGS[s.difficulty];
  const lowBattery = !cfg.flashlightUnlimited && s.battery > 0 && s.battery < 20;

  const objectiveTitle =
    collectedCount < totalKeys ? 'FIND THE ANCIENT KEYS' : 'UNLOCK THE SINGH DWAR EXIT';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Subtle Danger Crimson Vignette Pulse */}
      {s.dangerLevel > 0.15 && (
        <div
          className="fixed inset-0 transition-opacity duration-200"
          style={{
            opacity: s.dangerLevel * 0.65,
            boxShadow: 'inset 0 0 110px 36px rgba(161, 18, 32, 0.85)',
          }}
        />
      )}

      {/* Intro Narration Modal */}
      {s.phase === 'intro_narration' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#080809]/92 backdrop-blur-md p-6">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-xl text-center space-y-5 border border-[#B89B65]/35 bg-[#151518]/95 p-7 shadow-2xl"
          >
            <div className="text-[11px] uppercase tracking-[0.4em] text-[#B89B65]">
              DREADMAZE – NO WAY OUT
            </div>
            <p className="font-display text-base sm:text-lg leading-relaxed text-[#E5DFD3] italic">
              &ldquo;You should never have entered this palace. Its corridors remember every soul
              that has walked through them. Find the keys, follow the whispers, and whatever
              happens... do not look behind you.&rdquo;
            </p>
            <div className="text-xs text-[#77777D]">
              {isMobile
                ? 'Use the left joystick to move and drag the right side to look around.'
                : 'Click the viewport to lock your cursor. Press [V] anytime for Algorithm Visualization.'}
            </div>
            <button
              onClick={() => s.beginActivePlay()}
              className="px-8 py-3 bg-gradient-to-r from-[#650810] via-[#A11220] to-[#650810] font-display text-sm font-bold tracking-[0.25em] text-[#E5DFD3] hover:brightness-110 transition shadow-lg"
            >
              WAKE UP IN THE PALACE
            </button>
          </motion.div>
        </div>
      )}

      {/* Top Row (Respects Safe-Area Insets) */}
      <div
        style={{
          paddingTop: 'max(10px, env(safe-area-inset-top))',
          paddingLeft: 'max(12px, env(safe-area-inset-left))',
          paddingRight: 'max(12px, env(safe-area-inset-right))',
        }}
        className="flex items-start justify-between gap-3"
      >
        {/* Top-Left: Compact Objective & Keys + Optional Minimap */}
        {s.hudVisible ? (
          <div className="flex flex-col items-start gap-2">
            <div className="rounded-lg border border-[#B89B65]/35 bg-[#080809]/70 px-3 py-1.5 backdrop-blur-sm shadow-lg">
              <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] text-[#B89B65] uppercase">
                <KeyRound className="w-3 h-3 text-[#B89B65]" />
                <span>{objectiveTitle}</span>
              </div>
              <div className="text-xs font-mono text-[#E5DFD3] mt-0.5">
                Keys: <span className="text-[#B89B65] font-bold">{collectedCount}</span> /{' '}
                {totalKeys}
              </div>
            </div>
            <Minimap />
          </div>
        ) : (
          <div />
        )}

        {/* Top-Right: Compact Health, Stamina, Battery + Pause Button */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2.5 sm:gap-3 rounded-lg border border-[#B89B65]/30 bg-[#080809]/70 px-2.5 py-1.5 backdrop-blur-sm shadow-lg">
            {s.hudVisible && (
              <>
                {/* Health */}
                <div className="flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#A11220] fill-[#A11220]/75" />
                  <div className="flex flex-col">
                    <span className="font-mono text-[10px] leading-none text-[#E5DFD3]">
                      {Math.round(s.health)}%
                    </span>
                    <div className="w-10 sm:w-14 h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
                      <div
                        className="h-full bg-[#A11220] transition-all duration-150"
                        style={{ width: `${s.health}%` }}
                      />
                    </div>
                  </div>
                </div>

                <span className="h-4 w-[1px] bg-white/10" />

                {/* Stamina */}
                <div className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#B89B65]" />
                  <div className="flex flex-col">
                    <span className="font-mono text-[10px] leading-none text-[#E5DFD3]/90">
                      {Math.round(s.stamina)}%
                    </span>
                    <div className="w-10 sm:w-14 h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
                      <div
                        className="h-full bg-[#B89B65] transition-all duration-100"
                        style={{ width: `${s.stamina}%` }}
                      />
                    </div>
                  </div>
                </div>

                <span className="h-4 w-[1px] bg-white/10" />

                {/* Battery */}
                <div
                  className={`flex items-center gap-1 font-mono text-[11px] ${
                    lowBattery ? 'text-red-400 animate-pulse' : 'text-[#E5DFD3]/90'
                  }`}
                >
                  {lowBattery ? (
                    <BatteryWarning className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{cfg.flashlightUnlimited ? '∞' : `${Math.round(s.battery)}%`}</span>
                </div>
              </>
            )}

            {/* Pause Button (Always Accessible on Mobile & Desktop) */}
            <button
              type="button"
              aria-label="Pause Game"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                if (document.pointerLockElement) document.exitPointerLock();
                s.pauseGame();
              }}
              className="pointer-events-auto ml-0.5 w-7 h-7 rounded-full border border-[#B89B65]/55 bg-[#151518]/90 flex items-center justify-center text-[#E5DFD3] hover:border-[#A11220] transition"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>

          {s.showFps && (
            <div className="rounded border border-white/10 bg-[#080809]/75 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
              {liveRuntime.fps} FPS · {liveRuntime.frameTimeMs.toFixed(1)} ms
            </div>
          )}
        </div>
      </div>

      {/* Center Unobstructed Aiming Dot & Desktop-Only Interaction Prompt */}
      {s.phase === 'active' && !s.algoVisOpen && !s.inventoryOpen && !s.activePuzzle && (
        <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="w-1 h-1 rounded-full bg-[#E5DFD3]/85 shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
          {!isMobile && s.interactPrompt && (
            <div className="mt-5 rounded border border-[#B89B65]/50 bg-[#080809]/85 px-3.5 py-1 text-xs font-medium text-[#E5DFD3] backdrop-blur-sm">
              {s.interactPrompt}
            </div>
          )}
          {s.isHiding && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded border border-[#B89B65]/40 bg-[#080809]/80 px-3 py-1 text-[11px] text-[#E5DFD3]/90">
              <EyeOff className="w-3.5 h-3.5 text-[#B89B65]" /> Hidden inside wardrobe
            </div>
          )}
        </div>
      )}

      {/* Brief Status / Atmospheric Event Banner */}
      {(s.statusMessage || s.activeScareBanner) && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 rounded-lg border border-[#B89B65]/35 bg-[#080809]/85 px-4 py-1.5 text-[11px] text-[#E5DFD3] backdrop-blur-sm shadow-xl text-center max-w-sm">
          {s.activeScareBanner || s.statusMessage}
        </div>
      )}

      {/* Subtle Desktop Shortcut Strip (Hidden on Mobile so Joystick & Action Buttons stay unobstructed) */}
      {!isMobile && s.hudVisible && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-2 rounded-lg border border-white/10 bg-[#080809]/65 px-3.5 py-1.5 text-[11px] text-[#E5DFD3]/70 backdrop-blur-sm">
          <span><b className="text-[#B89B65]">[E]</b> Use</span>
          <span>·</span>
          <span><b className="text-[#B89B65]">[F]</b> Light</span>
          <span>·</span>
          <span><b className="text-[#B89B65]">[R]</b> Battery ({s.batteriesCount})</span>
          <span>·</span>
          <span><b className="text-[#B89B65]">[Tab]</b> Bag</span>
          <span>·</span>
          <span><b className="text-[#B89B65]">[H]</b> DP Hint ({s.hintsRemaining < 0 ? '∞' : s.hintsRemaining})</span>
          <span>·</span>
          <span><b className="text-cyan-300">[V]</b> Algo View</span>
        </div>
      )}
    </div>
  );
};
