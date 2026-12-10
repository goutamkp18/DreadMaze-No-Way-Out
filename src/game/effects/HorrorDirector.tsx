import { useEffect } from 'react';
import { useGameStore } from '../../stores/useGameStore';
import { soundEngine } from '../audio/soundEngine';
import { cellToWorld } from '../../utilities/worldCoords';
import { liveRuntime } from '../liveState';

/**
 * Orchestrates randomized atmospheric horror events with cooldowns:
 * lightning flashes + thunder, sudden silence, distant footsteps,
 * randomly closing doors, and eerie whispers.
 */
export const HorrorDirector: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const screen = useGameStore((s) => s.screen);

  useEffect(() => {
    if (screen !== 'playing' || phase !== 'active') return;

    const timer = window.setInterval(() => {
      const s = useGameStore.getState();
      s.tickSecond();

      if (!s.maze || s.phase !== 'active') return;

      // Probabilistic atmospheric event (~once every 12-18 seconds)
      if (Math.random() < 0.075) {
        const roll = Math.random();
        if (roll < 0.28) {
          // Lightning + Thunder
          if (!s.reduceFlashing) {
            s.triggerHorrorEffect({ lightningFlash: 1.0, banner: '⚡ Thunder shakes the courtyard...' });
          }
          soundEngine.playThunder();
          window.setTimeout(() => {
            useGameStore.getState().triggerHorrorEffect({ banner: null });
          }, 2200);
        } else if (roll < 0.52) {
          // Sudden Silence
          s.triggerHorrorEffect({ silenceActive: true, banner: 'The palace falls dead silent...' });
          soundEngine.syncVolumes();
          window.setTimeout(() => {
            useGameStore.getState().triggerHorrorEffect({ silenceActive: false, banner: null });
            soundEngine.syncVolumes();
          }, 3500);
        } else if (roll < 0.78) {
          // Distant whisper from an offset direction
          const p = liveRuntime.playerPos;
          const angle = Math.random() * Math.PI * 2;
          soundEngine.playSpatialWhisper([p[0] + Math.cos(angle) * 7, 1.5, p[2] + Math.sin(angle) * 7]);
          s.triggerHorrorEffect({ banner: 'A faint whisper echoes behind the sandstone pillars...' });
          window.setTimeout(() => {
            useGameStore.getState().triggerHorrorEffect({ banner: null });
          }, 2600);
        } else {
          // Randomly close a distant unlocked open door (dynamic graph update!)
          const openUnlocked = s.maze.doors.filter((d) => d.isOpen && !d.isLocked);
          if (openUnlocked.length > 0) {
            const chosen = openUnlocked[Math.floor(Math.random() * openUnlocked.length)];
            const wp = cellToWorld(chosen.cellA, s.maze.cols, s.maze.cellSize, 0);
            const dist = Math.hypot(wp[0] - liveRuntime.playerPos[0], wp[2] - liveRuntime.playerPos[2]);
            if (dist > 5) {
              chosen.isOpen = false;
              soundEngine.playDoorCreak(false);
              s.pushStatusMessage('A wooden door slammed shut somewhere in the wing...');
            }
          }
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, screen]);

  return null;
};
