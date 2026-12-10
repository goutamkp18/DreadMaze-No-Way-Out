import React, { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { clearMobileInputState } from '../liveState';
import { detectTouchCapableDevice, useIsMobileInput } from './useIsMobileInput';

/**
 * Gracefully requests browser fullscreen and landscape orientation lock
 * on supported Android/desktop browsers without breaking iOS Safari.
 */
export async function requestMobileFullscreenLandscape(): Promise<void> {
  if (typeof document === 'undefined' || !detectTouchCapableDevice()) return;
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
    }
  } catch {
    // iOS Safari / restricted browsers disallow requestFullscreen; continue gracefully
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock unsupported on iOS Safari or non-fullscreen contexts
  }
}

export const FullscreenAndOrientationGuard: React.FC = () => {
  const isMobile = useIsMobileInput();
  const screenMode = useGameStore((s) => s.screen);
  const phase = useGameStore((s) => s.phase);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (portrait && isMobile && screenMode === 'playing' && phase === 'active') {
        clearMobileInputState();
        useGameStore.getState().pauseGame();
      }
    };
    const onBlur = () => clearMobileInputState();

    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);

    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
    };
  }, [isMobile, screenMode, phase]);

  if (!isMobile || !isPortrait || screenMode !== 'playing') return null;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#080809]/95 p-6 text-center backdrop-blur-md">
      <div className="p-5 rounded-full border border-[#B89B65]/40 bg-[#151518] mb-5 animate-pulse">
        <RotateCw className="w-10 h-10 text-[#B89B65]" />
      </div>
      <h2 className="font-display text-2xl font-bold tracking-widest text-[#E5DFD3] uppercase">
        Rotate Your Device
      </h2>
      <p className="mt-2 max-w-xs text-xs text-[#77777D] leading-relaxed">
        DREADMAZE – NO WAY OUT is designed for fullscreen landscape survival gameplay. Turn your
        device sideways to continue.
      </p>
    </div>
  );
};
