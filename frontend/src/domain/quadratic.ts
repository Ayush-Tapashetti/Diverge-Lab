import type { GradFn, Vec } from './optimiser';

export interface Quadratic {
  curvatures: readonly [number, number];
  rotation: number;
}

const toEigen = (x: Vec, t: number) => {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [c * (x[0] ?? 0) + s * (x[1] ?? 0), -s * (x[0] ?? 0) + c * (x[1] ?? 0)] as const;
};

export function quadraticLoss(q: Quadratic, x: Vec): number {
  const [u, v] = toEigen(x, q.rotation);
  return 0.5 * (q.curvatures[0] * u * u + q.curvatures[1] * v * v);
}

export const quadraticGrad =
  (q: Quadratic): GradFn =>
  (x) => {
    const [u, v] = toEigen(x, q.rotation);
    const gu = q.curvatures[0] * u;
    const gv = q.curvatures[1] * v;
    const c = Math.cos(q.rotation);
    const s = Math.sin(q.rotation);
    return [c * gu - s * gv, s * gu + c * gv];
  };
