import { DomainError } from './errors';
import type { GradFn, Vec } from './optimiser';
import { gaussian, seeded } from './rng';

const norm = (v: Vec) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);

/** Hessian-vector product by central differences of the gradient. */
function hvp(grad: GradFn, p: Vec, v: Vec, eps = 1e-4): number[] {
  const up = grad(p.map((x, i) => x + eps * (v[i] ?? 0)));
  const down = grad(p.map((x, i) => x - eps * (v[i] ?? 0)));
  const out = up.map((g, i) => (g - (down[i] ?? 0)) / (2 * eps));
  if (out.some((x) => !Number.isFinite(x))) throw new DomainError('NonFiniteGradient', 'Gradient is not finite.');
  return out;
}

function power(apply: (v: Vec) => number[], start: number[], iters: number) {
  let v = start.map((x) => x / norm(start));
  let value = 0;
  let converged = false;
  for (let i = 0; i < iters; i++) {
    const w = apply(v);
    const next = dot(v, w);
    converged = Math.abs(next - value) <= 1e-6 * Math.max(1, Math.abs(next));
    value = next;
    const len = norm(w);
    if (len === 0 || (converged && i > 4)) break;
    v = w.map((x) => x / len);
  }
  return { value, converged };
}

/** Largest (most positive) Hessian eigenvalue, by power iteration. */
export function estimateSharpness(grad: GradFn, params: Vec, seed: number, iters = 100) {
  const rand = seeded(seed);
  const start = params.map(() => gaussian(rand));
  const first = power((v) => hvp(grad, params, v), start, iters);
  if (first.value >= 0) return { lambdaMax: first.value, converged: first.converged };
  // The dominant eigenvalue is negative: shift the spectrum and iterate again.
  const shift = -first.value;
  const second = power((v) => hvp(grad, params, v).map((x, i) => x + shift * (v[i] ?? 0)), start, iters);
  return { lambdaMax: second.value - shift, converged: second.converged };
}
