import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, RotateCcw } from 'lucide-react';
import { DIFFICULTY_CONFIGS } from '../../algorithms/types';
import { useGameStore } from '../../stores/useGameStore';
import { liveRuntime } from '../../game/liveState';
import { useIsMobileInput } from '../../game/mobile/useIsMobileInput';

const CACHE_SIZE = 512;

export const Minimap: React.FC = () => {
  const isMobile = useIsMobileInput();
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const staticCacheRef = useRef<HTMLCanvasElement | null>(null);

  const maze = useGameStore((s) => s.maze);
  const difficulty = useGameStore((s) => s.difficulty);
  const minimapVisible = useGameStore((s) => s.minimapVisible);
  const minimapExpanded = useGameStore((s) => s.minimapExpanded);
  const setMinimapExpanded = useGameStore((s) => s.setMinimapExpanded);
  const visitedCells = useGameStore((s) => s.visitedCells);
  const collectedKeys = useGameStore((s) => s.collectedKeys);
  const activeHintPath = useGameStore((s) => s.activeHintPath);
  const dangerLevel = useGameStore((s) => s.dangerLevel);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const cfg = DIFFICULTY_CONFIGS[difficulty];

  // Reset zoom/pan when collapsing
  useEffect(() => {
    if (!minimapExpanded) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      zoomRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      pointersRef.current.clear();
      pinchStartDistRef.current = null;
    }
  }, [minimapExpanded]);

  // Keep refs synced with state for RAF draw loop
  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);

  // 1. Cache Static + Explored Maze Geometry onto offscreen canvas only when map state changes
  useEffect(() => {
    if (!maze || !minimapVisible || cfg.minimapMode === 'disabled') return;
    if (typeof document === 'undefined') return;

    if (!staticCacheRef.current) {
      staticCacheRef.current = document.createElement('canvas');
      staticCacheRef.current.width = CACHE_SIZE;
      staticCacheRef.current.height = CACHE_SIZE;
    }

    const cache = staticCacheRef.current;
    const ctx = cache.getContext('2d');
    if (!ctx) return;

    const cellPx = CACHE_SIZE / maze.cols;
    const visitedSet = new Set(visitedCells);
    const hintSet = new Set(activeHintPath);

    ctx.clearRect(0, 0, CACHE_SIZE, CACHE_SIZE);
    ctx.fillStyle = 'rgba(8, 8, 10, 0.92)';
    ctx.fillRect(0, 0, CACHE_SIZE, CACHE_SIZE);

    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        const idx = r * maze.cols + c;
        const isVisited = visitedSet.has(idx);
        const visible = cfg.minimapMode === 'full' || isVisited;
        if (!visible) continue;

        const x = c * cellPx;
        const y = r * cellPx;

        if (hintSet.has(idx)) {
          ctx.fillStyle = 'rgba(184, 155, 101, 0.34)';
          ctx.fillRect(x, y, cellPx, cellPx);
        } else if (isVisited) {
          ctx.fillStyle = 'rgba(229, 223, 211, 0.1)';
          ctx.fillRect(x, y, cellPx, cellPx);
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
          ctx.fillRect(x, y, cellPx, cellPx);
        }

        const cell = maze.cells[idx];
        ctx.strokeStyle = 'rgba(184, 155, 101, 0.65)';
        ctx.lineWidth = Math.max(1.2, cellPx * 0.09);
        ctx.beginPath();
        if (cell.walls.N) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellPx, y);
        }
        if (cell.walls.S) {
          ctx.moveTo(x, y + cellPx);
          ctx.lineTo(x + cellPx, y + cellPx);
        }
        if (cell.walls.W) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + cellPx);
        }
        if (cell.walls.E) {
          ctx.moveTo(x + cellPx, y);
          ctx.lineTo(x + cellPx, y + cellPx);
        }
        ctx.stroke();
      }
    }

    // Exit marker (visible if full mode or cell visited)
    if (cfg.minimapMode === 'full' || visitedSet.has(maze.exitCell)) {
      const er = Math.floor(maze.exitCell / maze.cols);
      const ec = maze.exitCell % maze.cols;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc((ec + 0.5) * cellPx, (er + 0.5) * cellPx, Math.max(4, cellPx * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }

    // Uncollected permitted keys
    for (const k of maze.keys) {
      if (collectedKeys.includes(k.keyIndex)) continue;
      if (cfg.minimapMode === 'partial' && !visitedSet.has(k.cellIndex)) continue;
      ctx.fillStyle = k.color;
      const ks = Math.max(5, cellPx * 0.38);
      ctx.fillRect(
        (k.coord.col + 0.5) * cellPx - ks * 0.5,
        (k.coord.row + 0.5) * cellPx - ks * 0.5,
        ks,
        ks
      );
    }
  }, [maze, minimapVisible, cfg.minimapMode, visitedCells, collectedKeys, activeHintPath]);

  // 2. Lightweight real-time dynamic overlay loop (player pos + facing direction + Easy ghosts)
  useEffect(() => {
    if (!maze || !minimapVisible || cfg.minimapMode === 'disabled') return;

    let rafId = 0;
    let lastDraw = 0;

    const drawFrame = (now: number) => {
      rafId = requestAnimationFrame(drawFrame);
      // ~30 FPS for compact minimap, ~60 FPS when expanded
      const minInterval = minimapExpanded ? 16 : 33;
      if (now - lastDraw < minInterval) return;
      lastDraw = now;

      const canvas = displayCanvasRef.current;
      const cache = staticCacheRef.current;
      if (!canvas || !cache) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const worldW = maze.cols * maze.cellSize;
      const worldH = maze.rows * maze.cellSize;
      const z = minimapExpanded ? zoomRef.current : 1;
      const p = minimapExpanded ? panRef.current : { x: 0, y: 0 };

      ctx.clearRect(0, 0, CACHE_SIZE, CACHE_SIZE);
      ctx.fillStyle = 'rgba(8, 8, 10, 0.92)';
      ctx.fillRect(0, 0, CACHE_SIZE, CACHE_SIZE);

      ctx.save();
      ctx.translate(CACHE_SIZE * 0.5 + p.x, CACHE_SIZE * 0.5 + p.y);
      ctx.scale(z, z);
      ctx.translate(-CACHE_SIZE * 0.5, -CACHE_SIZE * 0.5);

      // Blit cached maze geometry
      ctx.drawImage(cache, 0, 0);

      const cellPx = CACHE_SIZE / maze.cols;

      // Ghosts (only on Easy full minimap)
      if (cfg.minimapMode === 'full') {
        for (const g of Object.values(liveRuntime.ghostPositions)) {
          const gx = (g.pos[0] / worldW) * CACHE_SIZE;
          const gz = (g.pos[2] / worldH) * CACHE_SIZE;
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(gx, gz, Math.max(4.5, cellPx * 0.3), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Live Player Position + Facing Direction Cone & Arrow
      const px = (liveRuntime.playerPos[0] / worldW) * CACHE_SIZE;
      const pz = (liveRuntime.playerPos[2] / worldH) * CACHE_SIZE;
      // Forward vector in world XZ is (-sin(yaw), -cos(yaw)); map X=+worldX, Y=+worldZ
      const dirAngle = Math.atan2(-Math.cos(liveRuntime.playerYaw), -Math.sin(liveRuntime.playerYaw));

      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(dirAngle);

      // Soft vision cone
      const coneLen = Math.max(18, cellPx * 1.35);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, coneLen);
      grad.addColorStop(0, 'rgba(34, 197, 94, 0.48)');
      grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneLen, -0.52, 0.52);
      ctx.closePath();
      ctx.fill();

      // Directional arrow/chevron
      const rDot = Math.max(5.5, cellPx * 0.32);
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#080809';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rDot * 1.45, 0);
      ctx.lineTo(-rDot * 0.9, -rDot * 0.85);
      ctx.lineTo(-rDot * 0.45, 0);
      ctx.lineTo(-rDot * 0.9, rDot * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [maze, minimapVisible, minimapExpanded, cfg.minimapMode]);

  if (!maze || !minimapVisible || cfg.minimapMode === 'disabled') return null;

  const clampPan = (nx: number, ny: number, currentZoom: number) => {
    const maxOffset = ((currentZoom - 1) * CACHE_SIZE) * 0.5;
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nx)),
      y: Math.max(-maxOffset, Math.min(maxOffset, ny)),
    };
  };

  // Multi-touch Pinch-to-Zoom & Drag Panning when Expanded
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!minimapExpanded) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoomRef.current = zoomRef.current;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!minimapExpanded || !pointersRef.current.has(e.pointerId)) return;
    e.stopPropagation();
    const prev = pointersRef.current.get(e.pointerId)!;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      const rect = e.currentTarget.getBoundingClientRect();
      const scaleToCache = CACHE_SIZE / Math.max(1, rect.width);
      setPan((curr) => clampPan(curr.x + dx * scaleToCache, curr.y + dy * scaleToCache, zoomRef.current));
    } else if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = Math.max(1, Math.min(3.2, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
      setZoom(nextZoom);
      setPan((curr) => clampPan(curr.x, curr.y, nextZoom));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!minimapExpanded) return;
    e.stopPropagation();
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!minimapExpanded) return;
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    const nextZoom = Math.max(1, Math.min(3.2, zoomRef.current + delta));
    setZoom(nextZoom);
    setPan((curr) => clampPan(curr.x, curr.y, nextZoom));
  };

  const compactSize = isMobile ? 88 : 108;
  const aspectRatio = maze.cols / maze.rows;

  return (
    <>
      {/* Dimmed Gameplay Backdrop only when Expanded */}
      {minimapExpanded && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setMinimapExpanded(false)}
          className="pointer-events-auto fixed inset-0 z-40 bg-[#080809]/68 backdrop-blur-[2px]"
        />
      )}

      {/* Single Map Instance transitioning smoothly between Compact Corner & Expanded Overlay */}
      <motion.div
        layout
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (!minimapExpanded) {
            e.stopPropagation();
            setMinimapExpanded(true);
          }
        }}
        style={
          minimapExpanded
            ? { aspectRatio: `${aspectRatio}` }
            : { width: compactSize, height: compactSize / aspectRatio }
        }
        className={
          minimapExpanded
            ? `pointer-events-auto fixed inset-0 m-auto z-50 h-[75vh] max-h-[82vh] max-w-[90vw] rounded-xl bg-[#080809]/90 p-3 shadow-2xl flex flex-col justify-between border transition-colors ${
                dangerLevel > 0.35 ? 'border-[#A11220]' : 'border-[#B89B65]/45'
              }`
            : 'pointer-events-auto relative rounded-md bg-[#080809]/70 border border-[#B89B65]/25 overflow-hidden cursor-pointer shadow-md hover:border-[#B89B65]/60 transition-colors'
        }
      >
        {/* Top-Right Close & Zoom Reset Controls when Expanded */}
        {minimapExpanded && (
          <div className="flex items-center justify-between pb-2 gap-2">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#B89B65]">
              <span>Palace Map</span>
              {dangerLevel > 0.35 && (
                <span className="px-2 py-0.5 rounded bg-[#A11220]/30 border border-[#A11220] text-[#ff858d] text-[10px] animate-pulse">
                  Spirit Nearby
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {zoom > 1.05 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  title="Reset Zoom"
                  className="px-2 py-1 rounded bg-white/10 text-[10px] font-mono text-[#E5DFD3] hover:bg-white/20 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> {zoom.toFixed(1)}×
                </button>
              )}
              <button
                type="button"
                aria-label="Close Expanded Map"
                onClick={(e) => {
                  e.stopPropagation();
                  setMinimapExpanded(false);
                }}
                className="w-7 h-7 rounded-full border border-[#B89B65]/50 bg-[#151518] text-[#E5DFD3] hover:border-[#A11220] hover:text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Single Shared Map Canvas */}
        <canvas
          ref={displayCanvasRef}
          width={CACHE_SIZE}
          height={CACHE_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`w-full block ${
            minimapExpanded
              ? 'flex-1 min-h-0 rounded-lg touch-none cursor-grab active:cursor-grabbing'
              : 'h-full'
          }`}
        />

        {/* Small Legend when Expanded */}
        {minimapExpanded && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#E5DFD3]/80">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> You
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" /> Exit
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 bg-amber-400 inline-block" /> Key
              </span>
              {cfg.minimapMode === 'full' && (
                <span className="flex items-center gap-1">
                  <i className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Spirit
                </span>
              )}
            </div>
            <span className="text-[#77777D]">
              {isMobile ? 'Pinch to zoom · Drag to pan' : 'Scroll to zoom · Drag · M / Esc to close'}
            </span>
          </div>
        )}
      </motion.div>
    </>
  );
};
