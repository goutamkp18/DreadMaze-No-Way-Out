import React from 'react';
import { X, Volume2, Monitor, Eye, Sliders, Smartphone } from 'lucide-react';
import {
  GraphicsPreset,
  HoldToggleMode,
  InputMode,
  useGameStore,
} from '../../stores/useGameStore';
import { soundEngine } from '../../game/audio/soundEngine';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const s = useGameStore();

  const updateAudio = (partial: Partial<typeof s>) => {
    s.updateSettings(partial);
    soundEngine.syncVolumes();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-[#d4a853]/30 bg-[#100c12]/95 p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#d4a853]/20 pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#d4a853]" />
            <h2 className="font-display text-2xl text-[#ebe2d0] tracking-wider">PALACE SETTINGS</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#ebe2d0]/70 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 text-sm">
          {/* Graphics */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 font-semibold text-[#d4a853] uppercase tracking-widest text-xs">
              <Monitor className="w-4 h-4" /> Graphics &amp; Performance
            </h3>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((preset) => (
                <button
                  key={preset}
                  onClick={() => s.updateSettings({ graphicsPreset: preset })}
                  className={`py-2.5 px-3 rounded-lg border uppercase tracking-wider text-xs font-semibold transition ${
                    s.graphicsPreset === preset
                      ? 'border-[#d4a853] bg-[#d4a853]/20 text-[#f5cb5c]'
                      : 'border-white/10 bg-white/5 text-[#ebe2d0]/70 hover:bg-white/10'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
              <span>Show Live FPS &amp; Frame-Time Monitor</span>
              <input
                type="checkbox"
                checked={s.showFps}
                onChange={(e) => s.updateSettings({ showFps: e.target.checked })}
                className="accent-[#B89B65] w-4 h-4"
              />
            </label>

            {/* Brightness, Gamma & Contrast */}
            <div className="p-3.5 rounded-lg bg-white/5 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#B89B65]">
                  Display Calibration
                </span>
                <button
                  onClick={() => s.updateSettings({ brightness: 1.15, gamma: 1.0, contrast: 1.02 })}
                  className="text-[11px] text-[#E5DFD3]/70 hover:text-white underline"
                >
                  Reset Defaults
                </button>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/75">
                  <span>Brightness (Exposure)</span>
                  <span>{Math.round(s.brightness * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.7"
                  step="0.05"
                  value={s.brightness}
                  onChange={(e) => s.updateSettings({ brightness: parseFloat(e.target.value) })}
                  className="w-full accent-[#B89B65]"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/75">
                  <span>Gamma</span>
                  <span>{s.gamma.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.75"
                  max="1.4"
                  step="0.05"
                  value={s.gamma}
                  onChange={(e) => s.updateSettings({ gamma: parseFloat(e.target.value) })}
                  className="w-full accent-[#B89B65]"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/75">
                  <span>Contrast</span>
                  <span>{s.contrast.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.35"
                  step="0.02"
                  value={s.contrast}
                  onChange={(e) => s.updateSettings({ contrast: parseFloat(e.target.value) })}
                  className="w-full accent-[#B89B65]"
                />
              </div>
            </div>
          </section>

          {/* Controls */}
          <section className="space-y-3">
            <h3 className="font-semibold text-[#d4a853] uppercase tracking-widest text-xs">
              Camera Sensitivity ({s.mouseSensitivity.toFixed(1)}×)
            </h3>
            <input
              type="range"
              min="0.3"
              max="2.5"
              step="0.1"
              value={s.mouseSensitivity}
              onChange={(e) => s.updateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-[#d4a853]"
            />
          </section>

          {/* Audio */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold text-[#d4a853] uppercase tracking-widest text-xs">
                <Volume2 className="w-4 h-4" /> Spatial Audio
              </h3>
              <button
                onClick={() => updateAudio({ muted: !s.muted })}
                className={`px-3 py-1 rounded text-xs border ${
                  s.muted
                    ? 'border-[#c81d25] text-[#ff6b6b] bg-[#c81d25]/15'
                    : 'border-white/15 text-[#ebe2d0]/80'
                }`}
              >
                {s.muted ? 'Muted' : 'Sound Active'}
              </button>
            </div>
            {(
              [
                ['Master Volume', 'volumeMaster', s.volumeMaster],
                ['Music & Drone', 'volumeMusic', s.volumeMusic],
                ['Palace Ambience', 'volumeAmbience', s.volumeAmbience],
                ['Sound Effects', 'volumeSfx', s.volumeSfx],
              ] as const
            ).map(([label, key, val]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-xs text-[#ebe2d0]/75">
                  <span>{label}</span>
                  <span>{Math.round(val * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={val}
                  onChange={(e) => updateAudio({ [key]: parseFloat(e.target.value) })}
                  className="w-full accent-[#d4a853]"
                />
              </div>
            ))}
          </section>

          {/* Accessibility */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 font-semibold text-[#d4a853] uppercase tracking-widest text-xs">
              <Eye className="w-4 h-4" /> Horror Comfort &amp; Accessibility
            </h3>
            <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
              <span>Reduce Flashing &amp; Lightning Effects</span>
              <input
                type="checkbox"
                checked={s.reduceFlashing}
                onChange={(e) => s.updateSettings({ reduceFlashing: e.target.checked })}
                className="accent-[#d4a853] w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
              <span>Reduce Camera Head-Bob Shake</span>
              <input
                type="checkbox"
                checked={s.reduceShake}
                onChange={(e) => s.updateSettings({ reduceShake: e.target.checked })}
                className="accent-[#d4a853] w-4 h-4"
              />
            </label>
            <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
              <div className="flex justify-between text-xs text-[#ebe2d0]/80">
                <span>Jump-Scare Audio Intensity</span>
                <span>{Math.round(s.jumpScareIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={s.jumpScareIntensity}
                onChange={(e) =>
                  s.updateSettings({ jumpScareIntensity: parseFloat(e.target.value) })
                }
                className="w-full accent-[#d4a853]"
              />
            </div>
          </section>

          {/* Mobile Controls & Input Customization */}
          <section className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold text-[#B89B65] uppercase tracking-widest text-xs">
                <Smartphone className="w-4 h-4" /> Mobile Controls &amp; Touch Layout
              </h3>
              <button
                onClick={() => s.resetMobileSettings()}
                className="text-[11px] text-[#E5DFD3]/70 hover:text-white underline"
              >
                Reset to Default
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#E5DFD3]/75">Control Interface Mode</span>
              <div className="grid grid-cols-3 gap-2">
                {(['auto', 'mobile', 'desktop'] as InputMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => s.updateSettings({ inputMode: mode })}
                    className={`py-2 px-3 rounded-lg border text-xs uppercase tracking-wider font-semibold transition ${
                      s.inputMode === mode
                        ? 'border-[#B89B65] bg-[#B89B65]/20 text-[#E5DFD3]'
                        : 'border-white/10 bg-white/5 text-[#E5DFD3]/65'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/80">
                  <span>Joystick Size</span>
                  <span>{s.joystickSize}px</span>
                </div>
                <input
                  type="range"
                  min="85"
                  max="140"
                  step="5"
                  value={s.joystickSize}
                  onChange={(e) => s.updateSettings({ joystickSize: parseInt(e.target.value, 10) })}
                  className="w-full accent-[#B89B65]"
                />
              </div>

              <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/80">
                  <span>Action Button Size</span>
                  <span>{s.actionButtonSize}px</span>
                </div>
                <input
                  type="range"
                  min="40"
                  max="60"
                  step="2"
                  value={s.actionButtonSize}
                  onChange={(e) =>
                    s.updateSettings({ actionButtonSize: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-[#B89B65]"
                />
              </div>

              <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/80">
                  <span>Control Opacity</span>
                  <span>{Math.round(s.controlOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.35"
                  max="1"
                  step="0.05"
                  value={s.controlOpacity}
                  onChange={(e) => s.updateSettings({ controlOpacity: parseFloat(e.target.value) })}
                  className="w-full accent-[#B89B65]"
                />
              </div>

              <div className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1">
                <div className="flex justify-between text-xs text-[#E5DFD3]/80">
                  <span>Joystick Dead Zone</span>
                  <span>{Math.round(s.joystickDeadZone * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.3"
                  step="0.01"
                  value={s.joystickDeadZone}
                  onChange={(e) =>
                    s.updateSettings({ joystickDeadZone: parseFloat(e.target.value) })
                  }
                  className="w-full accent-[#B89B65]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between">
                <span className="text-xs">Sprint Mode</span>
                <div className="flex gap-1">
                  {(['toggle', 'hold'] as HoldToggleMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => s.updateSettings({ sprintMode: m })}
                      className={`px-2.5 py-1 rounded text-[11px] uppercase ${
                        s.sprintMode === m ? 'bg-[#B89B65] text-[#080809] font-bold' : 'bg-white/10'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between">
                <span className="text-xs">Crouch Mode</span>
                <div className="flex gap-1">
                  {(['toggle', 'hold'] as HoldToggleMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => s.updateSettings({ crouchMode: m })}
                      className={`px-2.5 py-1 rounded text-[11px] uppercase ${
                        s.crouchMode === m ? 'bg-[#B89B65] text-[#080809] font-bold' : 'bg-white/10'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
                <span className="text-xs">Floating Joystick</span>
                <input
                  type="checkbox"
                  checked={s.floatingJoystick}
                  onChange={(e) => s.updateSettings({ floatingJoystick: e.target.checked })}
                  className="accent-[#B89B65] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
                <span className="text-xs">Left-Handed Layout</span>
                <input
                  type="checkbox"
                  checked={s.leftHanded}
                  onChange={(e) => s.updateSettings({ leftHanded: e.target.checked })}
                  className="accent-[#B89B65] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
                <span className="text-xs">Haptic Feedback</span>
                <input
                  type="checkbox"
                  checked={s.hapticsEnabled}
                  onChange={(e) => s.updateSettings({ hapticsEnabled: e.target.checked })}
                  className="accent-[#B89B65] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10 cursor-pointer">
                <span className="text-xs">Show HUD Elements</span>
                <input
                  type="checkbox"
                  checked={s.hudVisible}
                  onChange={(e) => s.updateSettings({ hudVisible: e.target.checked })}
                  className="accent-[#B89B65] w-4 h-4"
                />
              </label>
            </div>
          </section>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg bg-[#d4a853] text-[#100c12] font-semibold hover:bg-[#e8be6b] transition"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
