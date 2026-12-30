import React, { useEffect, useRef, useState } from 'react';
import {
  AVATAR_CENTER_X,
  AVATAR_CENTER_Y,
  AVATAR_RADIUS,
  CardRenderState,
  LoadedCardAssets,
  MASTER_H,
  MASTER_W,
  renderCardToCanvas,
} from '../utils/cardRenderer';

interface CardCanvasProps {
  state: CardRenderState;
  assets: LoadedCardAssets | null;
  fontsReady: boolean;
  onPanChange: (offsetX: number, offsetY: number) => void;
}

const PREVIEW_W = 1920;
const PREVIEW_H = 1080;

export function CardCanvas({ state, assets, fontsReady, onPanChange }: CardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    initOffsetX: number;
    initOffsetY: number;
  }>({ active: false, startX: 0, startY: 0, initOffsetX: 0, initOffsetY: 0 });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) return;
    renderCardToCanvas(canvas, state, assets, PREVIEW_W, PREVIEW_H);
  }, [state, assets, fontsReady]);

  // Match exact portrait circle position on the 2688x1512 final master artwork
  const isInsideAvatar = (clientX: number, clientY: number): boolean => {
    const canvas = canvasRef.current;
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    const lx = ((clientX - rect.left) / rect.width) * MASTER_W;
    const ly = ((clientY - rect.top) / rect.height) * MASTER_H;
    return Math.hypot(lx - AVATAR_CENTER_X, ly - AVATAR_CENTER_Y) <= AVATAR_RADIUS;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInsideAvatar(e.clientX, e.clientY)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      initOffsetX: state.photoOffsetX,
      initOffsetY: state.photoOffsetY,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scale = Math.max(rect.width, 1);
    const dx = ((e.clientX - dragRef.current.startX) / scale) * 5.2;
    const dy = ((e.clientY - dragRef.current.startY) / scale) * 5.2;
    const nextX = Math.max(-1, Math.min(1, dragRef.current.initOffsetX + dx));
    const nextY = Math.max(-1, Math.min(1, dragRef.current.initOffsetY + dy));
    onPanChange(nextX, nextY);
  };

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  return (
    <div className="relative w-full aspect-[16/9] overflow-hidden rounded-2xl bg-[#0e1018] shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_40px_rgba(242,193,75,0.16)]">
      <canvas
        ref={canvasRef}
        width={PREVIEW_W}
        height={PREVIEW_H}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`block h-full w-full touch-pan-y select-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        aria-label="Live Optimum Happy New Year 2027 greeting card preview"
      />
      {!assets && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090313]/90 text-sm text-[#cfc6e0]">
          Preparing card preview...
        </div>
      )}
    </div>
  );
}
