import { DomainError } from './errors';

/** One explicit finite-difference step of u_t = u_xx, with zero-flux ends. r = dt / dx^2. */
export function heatStep(u: readonly number[], r: number): number[] {
  if (!(r > 0 && r <= 0.5)) throw new DomainError('UnstableGridRatio', 'Grid ratio must be in (0, 0.5].');
  return u.map((v, i) => v + r * ((u[i - 1] ?? v) - 2 * v + (u[i + 1] ?? v)));
}

export const X_MIN = -4;
export const X_MAX = 4;
export const POINTS = 201;
export const DX = (X_MAX - X_MIN) / (POINTS - 1);
export const xAt = (i: number) => X_MIN + i * DX;

export const bumpyLoss = (x: number) => 0.15 * x * x + 0.5 * Math.sin(3 * x) + 0.25 * Math.sin(7 * x + 1);

export const sampleLoss = () => Array.from({ length: POINTS }, (_, i) => bumpyLoss(xAt(i)));

/** Solve the heat equation up to time t. */
export function smooth(u0: readonly number[], t: number, r = 0.45): number[] {
  if (!(t >= 0)) throw new DomainError('InvalidConfig', 'Time must be zero or more.');
  const steps = Math.ceil(t / (r * DX * DX));
  let u = [...u0];
  const ratio = steps ? t / (steps * DX * DX) : 0;
  for (let n = 0; n < steps; n++) u = heatStep(u, ratio);
  return u;
}

/** Walk downhill on the grid until both neighbours are higher. */
export function descend(u: readonly number[], start: number): number {
  let i = Math.max(0, Math.min(u.length - 1, start));
  for (;;) {
    const here = u[i] as number;
    const left = u[i - 1] ?? Infinity;
    const right = u[i + 1] ?? Infinity;
    if (left < here && left <= right) i -= 1;
    else if (right < here) i += 1;
    else return i;
  }
}

/** Descend on the smoothed loss, then keep descending while the smoothing is removed. */
export function continuation(u0: readonly number[], t: number, start: number, levels = 12): number {
  let at = start;
  for (let level = levels; level >= 0; level--) at = descend(smooth(u0, (t * level) / levels), at);
  return at;
}
