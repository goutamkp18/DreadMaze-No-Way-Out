import { useEffect, useState } from 'react';
import { useGameStore } from '../../stores/useGameStore';

export function detectTouchCapableDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarsePointer || (navigator.maxTouchPoints > 0 && window.innerWidth <= 1180);
}

export function useIsMobileInput(): boolean {
  const inputMode = useGameStore((s) => s.inputMode);
  const [autoMobile, setAutoMobile] = useState<boolean>(() => detectTouchCapableDevice());

  useEffect(() => {
    const update = () => setAutoMobile(detectTouchCapableDevice());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  if (inputMode === 'mobile') return true;
  if (inputMode === 'desktop') return false;
  return autoMobile;
}
