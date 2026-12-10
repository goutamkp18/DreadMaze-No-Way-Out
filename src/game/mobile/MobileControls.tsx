import React, { useEffect, useRef, useState } from 'react';
import { Flashlight, Footprints, ArrowDownToLine, Hand } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '../../stores/useGameStore';
import { clearMobileInputState, liveRuntime } from '../liveState';
import { soundEngine } from '../audio/soundEngine';
import { executeActiveInteraction } from '../interaction/interactionSystem';
import { useIsMobileInput } from './useIsMobileInput';

export const MobileControls: React.FC = () => {
  const isMobile = useIsMobileInput();
  const s = useGameStore();

  const [sprintUiActive, setSprintUiActive] = useState(false);
  const [crouchUiActive, setCrouchUiActive] = useState(false);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [floatingCenter, setFloatingCenter] = useState<{ x: number; y: number } | null>(null);

  const joystickPointerId = useRef<number | null>(null);
  const joystickCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joystickZoneRef = useRef<HTMLDivElement>(null);

  const lookPointerId = useRef<number | null>(null);
  const lookLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    if (s.phase !== 'active' || s.inventoryOpen || s.algoVisOpen || s.minimapExpanded || s.activePuzzle) {
      joystickPointerId.current = null;
      lookPointerId.current = null;
      setKnobOffset({ x: 0, y: 0 });
      setFloatingCenter(null);
      setSprintUiActive(false);
      setCrouchUiActive(false);
      clearMobileInputState();
    }
  }, [s.phase, s.inventoryOpen, s.algoVisOpen, s.minimapExpanded, s.activePuzzle]);

  if (!isMobile || s.screen !== 'playing' || s.phase !== 'active') return null;
  if (s.inventoryOpen || s.algoVisOpen || s.minimapExpanded || s.activePuzzle) return null;

  const joyDiameter = s.joystickSize;
  const maxRadius = joyDiameter * 0.38;
  const btnSize = s.actionButtonSize;
  const opacity = s.controlOpacity;
  const leftHanded = s.leftHanded;
  const target = s.activeInteractable;

  // Virtual Joystick Handlers
  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joystickCenterRef.current.x;
    const dy = clientY - joystickCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);

    const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: kx, y: ky });

    const normMag = clampedDist / maxRadius;
    if (normMag < s.joystickDeadZone) {
      liveRuntime.mobileMoveX = 0;
      liveRuntime.mobileMoveY = 0;
    } else {
      const scaledMag = (normMag - s.joystickDeadZone) / (1 - s.joystickDeadZone);
      liveRuntime.mobileMoveX = Math.cos(angle) * scaledMag;
      liveRuntime.mobileMoveY = -Math.sin(angle) * scaledMag; // up on screen = forward (+1)
    }
  };

  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    soundEngine.ensureUnlocked();
    if (joystickPointerId.current !== null) return;
    joystickPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (s.floatingJoystick && joystickZoneRef.current) {
      const rect = joystickZoneRef.current.getBoundingClientRect();
      setFloatingCenter({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      joystickCenterRef.current = { x: e.clientX, y: e.clientY };
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      joystickCenterRef.current = {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
      };
    }
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joystickPointerId.current) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoystickRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joystickPointerId.current) return;
    e.stopPropagation();
    joystickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setFloatingCenter(null);
    liveRuntime.mobileMoveX = 0;
    liveRuntime.mobileMoveY = 0;
  };

  // Touch Camera Rotation Handlers
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    soundEngine.ensureUnlocked();
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lookLastPos.current.x;
    const dy = e.clientY - lookLastPos.current.y;
    lookLastPos.current = { x: e.clientX, y: e.clientY };
    // Clamp sudden spikes caused by browser pointer jumps
    liveRuntime.mobileLookDeltaX += Math.max(-45, Math.min(45, dx));
    liveRuntime.mobileLookDeltaY += Math.max(-45, Math.min(45, dy));
  };

  const handleLookRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  const handleSprintDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    soundEngine.ensureUnlocked();
    if (s.sprintMode === 'toggle') {
      const next = !sprintUiActive;
      setSprintUiActive(next);
      liveRuntime.mobileSprintActive = next;
      if (next) {
        setCrouchUiActive(false);
        liveRuntime.mobileCrouchActive = false;
      }
    } else {
      setSprintUiActive(true);
      liveRuntime.mobileSprintActive = true;
      setCrouchUiActive(false);
      liveRuntime.mobileCrouchActive = false;
    }
  };

  const handleSprintUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (s.sprintMode === 'hold') {
      setSprintUiActive(false);
      liveRuntime.mobileSprintActive = false;
    }
  };

  const handleCrouchDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    soundEngine.ensureUnlocked();
    if (s.crouchMode === 'toggle') {
      const next = !crouchUiActive;
      setCrouchUiActive(next);
      liveRuntime.mobileCrouchActive = next;
      if (next) {
        setSprintUiActive(false);
        liveRuntime.mobileSprintActive = false;
      }
    } else {
      setCrouchUiActive(true);
      liveRuntime.mobileCrouchActive = true;
      setSprintUiActive(false);
      liveRuntime.mobileSprintActive = false;
    }
  };

  const handleCrouchUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (s.crouchMode === 'hold') {
      setCrouchUiActive(false);
      liveRuntime.mobileCrouchActive = false;
    }
  };

  const joystickGraphic = (
    <div
      style={{
        width: joyDiameter,
        height: joyDiameter,
        opacity,
      }}
      className="relative rounded-full border border-[#B89B65]/45 bg-[#080809]/40 backdrop-blur-[2px] flex items-center justify-center shadow-[0_0_24px_rgba(0,0,0,0.45)]"
    >
      {/* Subtle 4-way compass arrows */}
      <span className="absolute top-1.5 text-[9px] text-[#E5DFD3]/45">▲</span>
      <span className="absolute bottom-1.5 text-[9px] text-[#E5DFD3]/45">▼</span>
      <span className="absolute left-2 text-[9px] text-[#E5DFD3]/45">◀</span>
      <span className="absolute right-2 text-[9px] text-[#E5DFD3]/45">▶</span>

      {/* Analog Thumb Knob */}
      <div
        style={{
          width: joyDiameter * 0.42,
          height: joyDiameter * 0.42,
          transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
        }}
        className="rounded-full border border-[#B89B65]/80 bg-gradient-to-b from-[#650810]/85 to-[#151518]/90 shadow-lg"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none gameplay-touch-lock">
      {/* Touch Camera Look Surface (covers open right/opposite half of gameplay viewport) */}
      <div
        aria-label="Camera Look Area"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookRelease}
        onPointerCancel={handleLookRelease}
        className={`pointer-events-auto fixed top-14 bottom-0 ${
          leftHanded ? 'left-0 right-[34%]' : 'left-[34%] right-0'
        }`}
      />

      {/* Movement Joystick Zone */}
      <div
        ref={joystickZoneRef}
        onPointerDown={s.floatingJoystick ? handleJoystickDown : undefined}
        onPointerMove={s.floatingJoystick ? handleJoystickMove : undefined}
        onPointerUp={s.floatingJoystick ? handleJoystickRelease : undefined}
        onPointerCancel={s.floatingJoystick ? handleJoystickRelease : undefined}
        style={{
          paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
          paddingLeft: leftHanded ? undefined : 'max(14px, env(safe-area-inset-left))',
          paddingRight: leftHanded ? 'max(14px, env(safe-area-inset-right))' : undefined,
        }}
        className={`fixed bottom-0 w-[34%] h-[58%] flex items-end ${
          leftHanded ? 'right-0 justify-end' : 'left-0 justify-start'
        } ${s.floatingJoystick ? 'pointer-events-auto' : 'pointer-events-none'}`}
      >
        {s.floatingJoystick ? (
          floatingCenter ? (
            <div
              style={{
                left: floatingCenter.x - joyDiameter * 0.5,
                top: floatingCenter.y - joyDiameter * 0.5,
              }}
              className="absolute pointer-events-none"
            >
              {joystickGraphic}
            </div>
          ) : (
            <div className="m-4 opacity-50 pointer-events-none">{joystickGraphic}</div>
          )
        ) : (
          <div
            onPointerDown={handleJoystickDown}
            onPointerMove={handleJoystickMove}
            onPointerUp={handleJoystickRelease}
            onPointerCancel={handleJoystickRelease}
            className="pointer-events-auto p-2 cursor-grab active:cursor-grabbing"
          >
            {joystickGraphic}
          </div>
        )}
      </div>

      {/* Right-Side (or Left-Side) Compact Circular Action Cluster */}
      <div
        style={{
          opacity,
          paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
          paddingRight: leftHanded ? undefined : 'max(16px, env(safe-area-inset-right))',
          paddingLeft: leftHanded ? 'max(16px, env(safe-area-inset-left))' : undefined,
        }}
        className={`fixed bottom-0 z-30 flex items-end gap-3 pointer-events-none ${
          leftHanded ? 'left-0 flex-row-reverse' : 'right-0'
        }`}
      >
        {/* Contextual USE Button + Prompt Pill (Visible ONLY when targeting valid interactable) */}
        <AnimatePresence>
          {target && (
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.88, y: 6 }}
              transition={{ duration: 0.16 }}
              className={`pointer-events-auto flex items-center gap-2.5 ${
                leftHanded ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <div className="rounded-lg border border-[#B89B65]/50 bg-[#080809]/80 px-3 py-1.5 text-[11px] font-medium text-[#E5DFD3] backdrop-blur-sm shadow-lg whitespace-nowrap">
                {target.label}
              </div>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  soundEngine.ensureUnlocked();
                  executeActiveInteraction();
                }}
                style={{ width: btnSize + 10, height: btnSize + 10 }}
                className="rounded-full border-2 border-[#B89B65] bg-gradient-to-b from-[#A11220]/90 to-[#650810]/95 text-[#E5DFD3] flex flex-col items-center justify-center shadow-[0_0_20px_rgba(161,18,32,0.55)] active:scale-95 transition"
              >
                <Hand className="w-4 h-4" />
                <span className="text-[9px] font-display font-bold tracking-wider">USE</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Vertical Column: Flashlight, Sprint, Crouch */}
        <div className="pointer-events-auto flex flex-col items-center gap-2.5">
          <button
            type="button"
            aria-label="Toggle Flashlight"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundEngine.ensureUnlocked();
              s.toggleFlashlight();
              soundEngine.playFlashlightClick();
            }}
            style={{ width: btnSize, height: btnSize }}
            className={`rounded-full border flex items-center justify-center backdrop-blur-sm transition active:scale-95 ${
              s.flashlightOn
                ? 'border-[#B89B65] bg-[#B89B65]/25 text-[#E5DFD3]'
                : 'border-[#B89B65]/45 bg-[#080809]/65 text-[#E5DFD3]/70'
            }`}
          >
            <Flashlight className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label="Sprint"
            onPointerDown={handleSprintDown}
            onPointerUp={handleSprintUp}
            onPointerCancel={handleSprintUp}
            style={{ width: btnSize, height: btnSize }}
            className={`rounded-full border flex items-center justify-center backdrop-blur-sm transition active:scale-95 ${
              sprintUiActive || s.isSprinting
                ? 'border-[#A11220] bg-[#A11220]/45 text-white'
                : 'border-[#B89B65]/45 bg-[#080809]/65 text-[#E5DFD3]/75'
            }`}
          >
            <Footprints className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label="Crouch"
            onPointerDown={handleCrouchDown}
            onPointerUp={handleCrouchUp}
            onPointerCancel={handleCrouchUp}
            style={{ width: btnSize, height: btnSize }}
            className={`rounded-full border flex items-center justify-center backdrop-blur-sm transition active:scale-95 ${
              crouchUiActive || s.isCrouching
                ? 'border-[#B89B65] bg-[#B89B65]/30 text-[#E5DFD3]'
                : 'border-[#B89B65]/45 bg-[#080809]/65 text-[#E5DFD3]/75'
            }`}
          >
            <ArrowDownToLine className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
