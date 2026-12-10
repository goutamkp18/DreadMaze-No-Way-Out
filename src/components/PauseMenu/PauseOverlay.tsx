import React, { useState } from 'react';
import {
  Play,
  Save,
  Settings,
  LogOut,
  FlaskConical,
  Backpack,
  BatteryCharging,
  Compass,
} from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { SettingsModal } from '../Settings/SettingsModal';
import { soundEngine } from '../../game/audio/soundEngine';

export const PauseOverlay: React.FC = () => {
  const s = useGameStore();
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (s.phase !== 'paused') return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#B89B65]/35 bg-[#151518]/95 p-6 space-y-4 text-center shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-[0.35em] text-[#B89B65]">
            DREADMAZE – NO WAY OUT
          </div>
          <h2 className="font-display text-3xl text-[#E5DFD3]">PAUSED</h2>
        </div>

        <div className="space-y-2 text-sm">
          <button
            onClick={() => s.resumeGame()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#B89B65] text-[#080809] font-bold hover:brightness-110 transition"
          >
            <Play className="w-4 h-4" /> Resume Survival
          </button>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              onClick={() => {
                s.resumeGame();
                s.toggleInventory();
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-[#E5DFD3] hover:bg-white/10 transition"
            >
              <Backpack className="w-4 h-4 text-[#B89B65]" /> Bag &amp; Notes
            </button>

            <button
              onClick={() => {
                s.reloadBattery();
                soundEngine.playFlashlightClick();
                s.resumeGame();
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-white/15 bg-white/5 text-[#E5DFD3] hover:bg-white/10 transition"
            >
              <BatteryCharging className="w-4 h-4 text-emerald-400" /> Cell ({s.batteriesCount})
            </button>
          </div>

          <button
            onClick={() => {
              s.useEscapeHint();
              s.resumeGame();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#B89B65]/30 bg-[#B89B65]/10 text-[#E5DFD3] hover:bg-[#B89B65]/20 transition text-xs"
          >
            <Compass className="w-4 h-4 text-[#B89B65]" /> Use DP Escape Hint (
            {s.hintsRemaining < 0 ? '∞' : s.hintsRemaining})
          </button>

          <button
            onClick={() => s.saveCurrentGame()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/15 bg-white/5 text-[#E5DFD3] hover:bg-white/10 transition"
          >
            <Save className="w-4 h-4 text-[#B89B65]" /> Save Progress Locally
          </button>

          <button
            onClick={() => {
              s.toggleAlgoVis();
              s.resumeGame();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-cyan-400/35 bg-cyan-950/30 text-cyan-200 hover:bg-cyan-950/50 transition"
          >
            <FlaskConical className="w-4 h-4" /> Open Live Algorithm View (V)
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/15 bg-white/5 text-[#E5DFD3] hover:bg-white/10 transition"
          >
            <Settings className="w-4 h-4 text-[#B89B65]" /> Settings &amp; Mobile Controls
          </button>

          <button
            onClick={() => s.returnToMenu()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#A11220]/50 bg-[#650810]/30 text-[#ff858d] hover:bg-[#A11220]/40 transition"
          >
            <LogOut className="w-4 h-4" /> Return to Main Menu
          </button>
        </div>
      </div>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
};
