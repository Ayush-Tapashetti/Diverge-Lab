import { useEffect, useRef, type PointerEvent } from 'react';
import { quadraticLoss, type Quadratic } from '../domain/quadratic';

export const EXTENT = 3;
const SIZE = 640;
const toPx = (x: number) => ((x + EXTENT) / (2 * EXTENT)) * SIZE;
const toPy = (y: number) => SIZE - toPx(y);

interface Props {
  surface: Quadratic;
  steps: number[][];
  smooth: number[][];
  start: [number, number];
  onStart: (p: [number, number]) => void;
}

function background(surface: Quadratic): HTMLCanvasElement {
  const res = 240;
  const off = document.createElement('canvas');
  off.width = off.height = res;
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  const img = ctx.createImageData(res, res);
  const top = Math.log1p(quadraticLoss(surface, [EXTENT, EXTENT]) + quadraticLoss(surface, [EXTENT, -EXTENT]));
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const x = -EXTENT + (2 * EXTENT * i) / (res - 1);
      const y = EXTENT - (2 * EXTENT * j) / (res - 1);
      const h = Math.min(1, Math.log1p(quadraticLoss(surface, [x, y])) / top);
      const band = Math.floor(h * 14) % 2 ? 6 : 0;
      const at = (j * res + i) * 4;
      img.data[at] = 8 + 60 * h + band;
      img.data[at + 1] = 14 + 30 * h + band;
      img.data[at + 2] = 30 + 110 * h + band;
      img.data[at + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return off;
}

export function SurfaceCanvas({ surface, steps, smooth, start, onStart }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bg = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const pointer = useRef<number | null>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const key = `${surface.curvatures.join()}|${surface.rotation}`;
    if (bg.current?.key !== key) bg.current = { key, canvas: background(surface) };
    ctx.drawImage(bg.current.canvas, 0, 0, SIZE, SIZE);

    // Clamp far-off points so a diverged path still draws as a line leaving the plot.
    const clamp = (v: number) => Math.max(-4 * EXTENT, Math.min(4 * EXTENT, v));
    const line = (path: number[][], color: string, width: number) => {
      ctx.beginPath();
      path.forEach(([x = 0, y = 0], i) => ctx[i ? 'lineTo' : 'moveTo'](toPx(clamp(x)), toPy(clamp(y))));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };
    const dot = (x: number, y: number, r: number, color: string) => {
      ctx.beginPath();
      ctx.arc(toPx(x), toPy(y), r, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    };
    line(smooth, '#ffffff', 3);
    line(steps, '#22d3ee', 2.5);
    steps.forEach(([x = 0, y = 0]) => Math.abs(x) <= EXTENT && Math.abs(y) <= EXTENT && dot(x, y, 4.5, '#22d3ee'));
    dot(0, 0, 7, '#34d399');
    dot(start[0], start[1], 13, '#ffffff');
    dot(start[0], start[1], 8, '#22d3ee');
  }, [surface, steps, smooth, start]);

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.max(-EXTENT, Math.min(EXTENT, v));
    onStart([
      clamp(((e.clientX - box.left) / box.width) * 2 * EXTENT - EXTENT),
      clamp(EXTENT - ((e.clientY - box.top) / box.height) * 2 * EXTENT),
    ]);
  };

  return (
    <canvas
      ref={ref}
      width={SIZE}
      height={SIZE}
      role="img"
      aria-label="Loss surface with optimiser steps. Drag to move the start point, or use the start sliders."
      className="rounded-panel border-line aspect-square w-full cursor-crosshair touch-none border"
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => pointer.current === e.pointerId && move(e)}
      onPointerUp={() => (pointer.current = null)}
      onPointerCancel={() => (pointer.current = null)}
    />
  );
}
