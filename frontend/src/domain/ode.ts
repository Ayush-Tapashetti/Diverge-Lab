import { DomainError } from './errors';
import { initState, stepOptimiser, type Config, type GradFn, type Vec } from './optimiser';

export type Integrator = 'euler' | 'heun' | 'rk4';
export const GRADS_PER_STEP: Record<Integrator, number> = { euler: 1, heun: 2, rk4: 4 };
const BLOWUP = 1e6;

const add = (a: Vec, b: Vec, s: number) => a.map((v, i) => v + s * (b[i] ?? 0));
export const isBlownUp = (x: Vec) => x.some((v) => !Number.isFinite(v) || Math.abs(v) > BLOWUP);

function flowStep(x: Vec, grad: GradFn, h: number, method: Integrator): number[] {
  const f = (p: Vec) => grad(p).map((g) => -g);
  const k1 = f(x);
  if (method === 'euler') return add(x, k1, h);
  if (method === 'heun') {
    const k2 = f(add(x, k1, h));
    return x.map((v, i) => v + (h / 2) * ((k1[i] ?? 0) + (k2[i] ?? 0)));
  }
  const k2 = f(add(x, k1, h / 2));
  const k3 = f(add(x, k2, h / 2));
  const k4 = f(add(x, k3, h));
  return x.map((v, i) => v + (h / 6) * ((k1[i] ?? 0) + 2 * (k2[i] ?? 0) + 2 * (k3[i] ?? 0) + (k4[i] ?? 0)));
}

/** Numerical solution of x' = -grad L(x). Stops early if the solution blows up. */
export function integrateGradientFlow(
  start: Vec,
  grad: GradFn,
  h: number,
  steps: number,
  method: Integrator,
): number[][] {
  if (!(h > 0) || steps < 0) throw new DomainError('InvalidConfig', 'Step size must be positive.');
  const out = [[...start]];
  let x: number[] = [...start];
  for (let n = 0; n < steps && !isBlownUp(x); n++) {
    x = flowStep(x, grad, h, method);
    out.push(x);
  }
  return out;
}

export function optimiserPath(start: Vec, grad: GradFn, cfg: Config, steps: number): number[][] {
  let state = initState(start);
  const out = [state.x];
  for (let n = 0; n < steps && !isBlownUp(state.x); n++) {
    state = stepOptimiser(state, grad(state.x), cfg);
    out.push(state.x);
  }
  return out;
}

/**
 * The smooth curve the optimiser is approximating.
 * No momentum: x' = -grad L, with one optimiser step = time a.
 * Momentum: x'' + ((1-b)/sqrt(a)) x' + grad L = 0, with one step = time sqrt(a).
 */
export function smoothPath(start: Vec, grad: GradFn, cfg: Config, steps: number): number[][] {
  const stepTime = cfg.momentum === 0 ? cfg.rate : Math.sqrt(cfg.rate);
  const sub = 40;
  const h = stepTime / sub;
  if (cfg.momentum === 0) return integrateGradientFlow(start, grad, h, steps * sub, 'rk4');
  const damping = (1 - cfg.momentum) / Math.sqrt(cfg.rate);
  const d = start.length;
  // First-order system y = (x, v); the flow integrator takes "gradient" = -y'.
  const system: GradFn = (y) => {
    const g = grad(y.slice(0, d));
    const v = y.slice(d);
    return [...v.map((vi) => -vi), ...v.map((vi, i) => damping * vi + (g[i] ?? 0))];
  };
  const zero = start.map(() => 0);
  return integrateGradientFlow([...start, ...zero], system, h, steps * sub, 'rk4').map((y) => y.slice(0, d));
}
