import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import { DIFFICULTY_CONFIGS, GeneratedMaze } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';
import { cellToWorld, worldToCell } from '../../utilities/worldCoords';
import { emitPlayerNoise, liveRuntime } from '../liveState';
import { soundEngine } from '../audio/soundEngine';
import {
  executeActiveInteraction,
  resolveTargetInteractable,
} from '../interaction/interactionSystem';

interface FirstPersonPlayerProps {
  maze: GeneratedMaze;
}

export const FirstPersonPlayer: React.FC<FirstPersonPlayerProps> = ({ maze }) => {
  const bodyRef = useRef<RapierRigidBody>(null);
  const spotLightRef = useRef<THREE.SpotLight>(null);
  const lightTarget = useMemo(() => new THREE.Object3D(), []);
  const { camera, gl, scene } = useThree();

  const keysPressed = useRef<Record<string, boolean>>({});
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const staminaRef = useRef(100);
  const batteryRef = useRef(100);
  const flashlightIntensityRef = useRef(34);
  const velocityRef = useRef(new THREE.Vector2(0, 0));
  const headBobRef = useRef(0);
  const footstepTimerRef = useRef(0);
  const syncAccumulatorRef = useRef(0);
  const lastCellRef = useRef(maze.startCell);
  const distAccumRef = useRef(0);
  const prevPosRef = useRef<THREE.Vector3 | null>(null);
  const interactCooldownRef = useRef(0);

  const startPos = useMemo(
    () => cellToWorld(maze.startCell, maze.cols, maze.cellSize, 1.1),
    [maze]
  );

  // Add spotlight target to scene
  useEffect(() => {
    scene.add(lightTarget);
    return () => {
      scene.remove(lightTarget);
    };
  }, [scene, lightTarget]);

  // Reset refs on new maze
  useEffect(() => {
    staminaRef.current = 100;
    batteryRef.current = 100;
    lastCellRef.current = maze.startCell;
    prevPosRef.current = new THREE.Vector3(startPos[0], startPos[1], startPos[2]);
    yawRef.current = 0;
    pitchRef.current = 0;
    if (bodyRef.current) {
      bodyRef.current.setTranslation({ x: startPos[0], y: startPos[1], z: startPos[2] }, true);
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
  }, [maze, startPos]);

  // Keyboard & Pointer Lock listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      keysPressed.current[code] = true;

      const s = useGameStore.getState();
      if (s.screen !== 'playing' && s.screen !== 'demo') return;

      if (code === 'Escape') {
        if (s.activePuzzle) {
          s.closePuzzle();
          return;
        }
        if (s.inventoryOpen) {
          s.toggleInventory();
          return;
        }
        if (s.algoVisOpen) {
          s.toggleAlgoVis();
          return;
        }
        if (s.minimapExpanded) {
          s.setMinimapExpanded(false);
          return;
        }
        if (s.phase === 'active') {
          s.pauseGame();
          if (document.pointerLockElement) document.exitPointerLock();
        } else if (s.phase === 'paused') {
          s.resumeGame();
        }
        return;
      }

      if (s.phase !== 'active') return;

      if (code === 'KeyF') {
        s.toggleFlashlight();
        soundEngine.playFlashlightClick();
      } else if (code === 'KeyR') {
        s.reloadBattery();
        soundEngine.playFlashlightClick();
      } else if (code === 'Tab') {
        e.preventDefault();
        s.toggleInventory();
        if (document.pointerLockElement) document.exitPointerLock();
      } else if (code === 'KeyM') {
        s.toggleMinimapExpanded();
      } else if (code === 'KeyV') {
        s.toggleAlgoVis();
        if (document.pointerLockElement) document.exitPointerLock();
      } else if (code === 'KeyH') {
        s.useEscapeHint();
      } else if (code === 'KeyE' && interactCooldownRef.current <= 0) {
        interactCooldownRef.current = 0.25;
        executeActiveInteraction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== gl.domElement) return;
      const s = useGameStore.getState();
      if (
        s.phase !== 'active' ||
        s.inventoryOpen ||
        s.algoVisOpen ||
        s.minimapExpanded ||
        s.activePuzzle
      )
        return;

      const sens = 0.0021 * s.mouseSensitivity;
      yawRef.current -= e.movementX * sens;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current - e.movementY * sens,
        -Math.PI * 0.45,
        Math.PI * 0.45
      );
    };

    const onCanvasClick = () => {
      soundEngine.ensureUnlocked();
      const s = useGameStore.getState();
      const isMobileMode =
        s.inputMode === 'mobile' ||
        (s.inputMode === 'auto' &&
          typeof navigator !== 'undefined' &&
          navigator.maxTouchPoints > 0 &&
          window.innerWidth < 1024);
      if (isMobileMode) return;

      if (
        s.screen === 'playing' &&
        s.phase === 'active' &&
        !s.inventoryOpen &&
        !s.algoVisOpen &&
        !s.minimapExpanded &&
        !s.activePuzzle &&
        document.pointerLockElement !== gl.domElement
      ) {
        gl.domElement.requestPointerLock?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    gl.domElement.addEventListener('click', onCanvasClick);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      gl.domElement.removeEventListener('click', onCanvasClick);
    };
  }, [gl]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    interactCooldownRef.current = Math.max(0, interactCooldownRef.current - delta);

    const store = useGameStore.getState();

    // Update FPS metric smoothly
    liveRuntime.frameTimeMs = THREE.MathUtils.lerp(liveRuntime.frameTimeMs, rawDelta * 1000, 0.1);
    liveRuntime.fps = Math.round(1000 / Math.max(1, liveRuntime.frameTimeMs));

    // Demo Mode scripted camera override
    if (liveRuntime.demoCameraOverride.active) {
      const { pos, lookAt } = liveRuntime.demoCameraOverride;
      camera.position.set(pos[0], pos[1], pos[2]);
      camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      if (spotLightRef.current) {
        spotLightRef.current.position.set(pos[0], pos[1], pos[2]);
        lightTarget.position.set(lookAt[0], lookAt[1], lookAt[2]);
        spotLightRef.current.target = lightTarget;
        spotLightRef.current.intensity = 16;
      }
      return;
    }

    if (store.phase !== 'active' || !bodyRef.current) {
      if (bodyRef.current) {
        const vel = bodyRef.current.linvel();
        bodyRef.current.setLinvel({ x: 0, y: vel.y, z: 0 }, true);
      }
      return;
    }

    const cfg = DIFFICULTY_CONFIGS[store.difficulty];
    const keys = keysPressed.current;

    const modalOpen =
      store.inventoryOpen ||
      store.algoVisOpen ||
      store.minimapExpanded ||
      Boolean(store.activePuzzle);

    // Apply simultaneous multi-touch camera rotation deltas cleanly
    if (!modalOpen && (liveRuntime.mobileLookDeltaX !== 0 || liveRuntime.mobileLookDeltaY !== 0)) {
      const touchSens = 0.0042 * store.mouseSensitivity;
      yawRef.current -= liveRuntime.mobileLookDeltaX * touchSens;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current - liveRuntime.mobileLookDeltaY * touchSens,
        -Math.PI * 0.45,
        Math.PI * 0.45
      );
      liveRuntime.mobileLookDeltaX = 0;
      liveRuntime.mobileLookDeltaY = 0;
    }

    const crouching =
      !store.isHiding &&
      !modalOpen &&
      (keys['ControlLeft'] || keys['ControlRight'] || keys['KeyC'] || liveRuntime.mobileCrouchActive);
    const wantsSprint =
      !crouching &&
      !store.isHiding &&
      !modalOpen &&
      (keys['ShiftLeft'] || keys['ShiftRight'] || liveRuntime.mobileSprintActive);

    let moveForward = 0;
    let moveRight = 0;
    if (!store.isHiding && !modalOpen) {
      if (keys['KeyW'] || keys['ArrowUp']) moveForward += 1;
      if (keys['KeyS'] || keys['ArrowDown']) moveForward -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) moveRight += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) moveRight -= 1;

      // Add analog 360-degree mobile joystick input
      if (Math.abs(liveRuntime.mobileMoveY) > 0.001 || Math.abs(liveRuntime.mobileMoveX) > 0.001) {
        moveForward += liveRuntime.mobileMoveY;
        moveRight += liveRuntime.mobileMoveX;
      }
    }

    const inputMag = Math.min(1, Math.hypot(moveForward, moveRight));
    const isMoving = inputMag > 0.02;
    const canSprint = wantsSprint && isMoving && staminaRef.current > 4;
    const isSprinting = canSprint;
    if (staminaRef.current <= 4 && liveRuntime.mobileSprintActive) {
      liveRuntime.mobileSprintActive = false;
    }

    if (isSprinting) {
      staminaRef.current = Math.max(0, staminaRef.current - cfg.staminaDrainRate * delta);
    } else {
      staminaRef.current = Math.min(100, staminaRef.current + cfg.staminaRegenRate * delta);
    }

    const maxSpeed = isSprinting ? 5.9 : crouching ? 2.15 : 3.75;
    const targetSpeed = maxSpeed * inputMag;
    const sinY = Math.sin(yawRef.current);
    const cosY = Math.cos(yawRef.current);

    let dirX = -sinY * moveForward + cosY * moveRight;
    let dirZ = -cosY * moveForward - sinY * moveRight;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0) {
      dirX /= len;
      dirZ /= len;
    }

    const targetVx = dirX * targetSpeed;
    const targetVz = dirZ * targetSpeed;
    const accel = isMoving ? 14 : 12;

    velocityRef.current.x = THREE.MathUtils.lerp(
      velocityRef.current.x,
      targetVx,
      Math.min(1, delta * accel)
    );
    velocityRef.current.y = THREE.MathUtils.lerp(
      velocityRef.current.y,
      targetVz,
      Math.min(1, delta * accel)
    );

    const curVel = bodyRef.current.linvel();
    let nextVy = curVel.y;

    const pos = bodyRef.current.translation();
    if (!store.isHiding && !modalOpen && keys['Space'] && Math.abs(curVel.y) < 0.08 && pos.y < 1.3) {
      nextVy = 4.6;
    }

    bodyRef.current.setLinvel(
      { x: velocityRef.current.x, y: nextVy, z: velocityRef.current.y },
      true
    );

    // Camera position, crouch height & head bob
    const currentPos = bodyRef.current.translation();
    const speedMag = Math.hypot(velocityRef.current.x, velocityRef.current.y);
    liveRuntime.playerSpeed = speedMag;

    if (speedMag > 0.4 && !store.isHiding) {
      headBobRef.current += delta * (isSprinting ? 13 : 8.5);
      footstepTimerRef.current += delta * (isSprinting ? 2.7 : 1.75);
      if (footstepTimerRef.current >= 1) {
        footstepTimerRef.current = 0;
        const cellObj = maze.cells[lastCellRef.current];
        const surface =
          cellObj?.roomType === 'darbar'
            ? 'carpet'
            : cellObj?.roomType === 'temple'
              ? 'marble'
              : 'sandstone';
        soundEngine.playFootstep(surface, isSprinting);
        if (isSprinting) {
          emitPlayerNoise(lastCellRef.current, [currentPos.x, currentPos.y, currentPos.z], 1.0);
        } else if (!crouching) {
          emitPlayerNoise(lastCellRef.current, [currentPos.x, currentPos.y, currentPos.z], 0.35);
        }
      }
    }

    const shakeScale = store.reduceShake ? 0.15 : 1;
    const bobOffset =
      speedMag > 0.4 && !store.isHiding
        ? Math.sin(headBobRef.current) * (isSprinting ? 0.05 : 0.028) * shakeScale
        : 0;
    const eyeHeight = store.isHiding ? 1.35 : crouching ? 1.05 : 1.68;

    camera.position.set(
      currentPos.x,
      THREE.MathUtils.lerp(camera.position.y, currentPos.y - 0.65 + eyeHeight + bobOffset, 0.28),
      currentPos.z
    );

    const euler = new THREE.Euler(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    // Update live runtime position & spatial audio listener
    liveRuntime.playerPos = [currentPos.x, camera.position.y, currentPos.z];
    liveRuntime.playerYaw = yawRef.current;
    liveRuntime.playerPitch = pitchRef.current;
    const cellIdx = worldToCell(currentPos.x, currentPos.z, maze.rows, maze.cols, maze.cellSize);
    liveRuntime.playerCell = cellIdx;
    lastCellRef.current = cellIdx;

    soundEngine.updateSpatialListener(liveRuntime.playerPos, yawRef.current);

    if (prevPosRef.current) {
      distAccumRef.current += Math.hypot(
        currentPos.x - prevPosRef.current.x,
        currentPos.z - prevPosRef.current.z
      );
      prevPosRef.current.set(currentPos.x, currentPos.y, currentPos.z);
    }

    // Battery consumption & smooth realistic flashlight beam
    if (store.flashlightOn && !cfg.flashlightUnlimited) {
      batteryRef.current = Math.max(0, batteryRef.current - cfg.batteryDrainRate * delta);
      if (batteryRef.current <= 0 && store.flashlightOn) {
        store.toggleFlashlight();
      }
    }

    if (spotLightRef.current) {
      const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(euler);
      const rightDir = new THREE.Vector3(1, 0, 0).applyEuler(euler);
      const swayX = Math.cos(headBobRef.current * 0.5) * 0.02 * shakeScale;
      const swayY = Math.sin(headBobRef.current) * 0.022 * shakeScale;

      // Slight right-hand offset so shadows fall naturally from held torch
      spotLightRef.current.position
        .copy(camera.position)
        .addScaledVector(rightDir, 0.16 + swayX)
        .add(new THREE.Vector3(0, -0.14 + swayY, 0));
      lightTarget.position.copy(camera.position).addScaledVector(lookDir, 12);
      spotLightRef.current.target = lightTarget;

      let targetIntensity = store.flashlightOn ? 34 : 0;
      if (store.flashlightOn && store.dangerLevel > 0.65 && !store.reduceFlashing) {
        if (Math.sin(performance.now() * 0.04) > 0.55) {
          targetIntensity *= 0.42;
        }
      }
      if (batteryRef.current < 18 && !cfg.flashlightUnlimited) {
        const flicker = Math.sin(performance.now() * 0.055) > 0.35 ? 0.32 : 0.72;
        targetIntensity *= flicker;
      }

      flashlightIntensityRef.current = THREE.MathUtils.lerp(
        flashlightIntensityRef.current,
        targetIntensity,
        Math.min(1, delta * 12)
      );
      spotLightRef.current.intensity = flashlightIntensityRef.current;
    }

    // Periodic coarse sync to Zustand (8 Hz) to avoid React re-renders per frame
    syncAccumulatorRef.current += delta;
    if (syncAccumulatorRef.current >= 0.125) {
      syncAccumulatorRef.current = 0;
      const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(euler);
      const target = resolveTargetInteractable(camera.position, lookDir, cellIdx);
      liveRuntime.activeInteractable = target;

      const prevTarget = store.activeInteractable;
      if (
        prevTarget?.id !== target?.id ||
        prevTarget?.label !== target?.label ||
        prevTarget?.type !== target?.type
      ) {
        store.setActiveInteractable(target);
        store.setInteractPrompt(target ? `[E] ${target.label}` : null);
      }

      store.setPlayerTelemetry(
        cellIdx,
        Math.round(staminaRef.current),
        Math.round(batteryRef.current),
        crouching,
        isSprinting,
        distAccumRef.current
      );
      distAccumRef.current = 0;
    }
  });

  return (
    <>
      <RigidBody
        ref={bodyRef}
        type="dynamic"
        position={startPos}
        enabledRotations={[false, false, false]}
        mass={1}
        friction={0}
        linearDamping={0.4}
        colliders={false}
      >
        <CapsuleCollider args={[0.45, 0.34]} />
      </RigidBody>

      <spotLight
        ref={spotLightRef}
        color="#fff1d6"
        angle={0.62}
        penumbra={0.78}
        distance={36}
        decay={1.25}
        intensity={34}
        castShadow={useGameStore.getState().graphicsPreset !== 'low'}
        shadow-mapSize={[512, 512]}
      />
    </>
  );
};
