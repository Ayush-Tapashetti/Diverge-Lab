import { DomainError } from './errors';
import { initState, stepOptimiser, type Config, type Vec } from './optimiser';
import { gaussian, seeded } from './rng';
import { estimateSharpness } from './sharpness';

export type ModelKind = 'linear' | 'logistic' | 'mlp';
export interface Dataset {
  x: [number, number][];
  y: number[];
}
export interface Model {
  kind: ModelKind;
  data: Dataset;
  init: number[];
}
const HIDDEN = 8;
export const PARAM_COUNT: Record<ModelKind, number> = { linear: 3, logistic: 3, mlp: 4 * HIDDEN + 1 };

export function makeModel(kind: ModelKind, seed: number, n = 96): Model {
  const rand = seeded(seed);
  const x: [number, number][] = [];
  const y: number[] = [];
  for (let i = 0; i < n; i++) {
    if (kind === 'linear') {
      // Different feature scales make the problem ill-conditioned on purpose.
      const a = gaussian(rand) * 2;
      const b = gaussian(rand) * 0.5;
      x.push([a, b]);
      y.push(1.5 * a - 2 * b + 0.5 + 0.2 * gaussian(rand));
    } else if (kind === 'logistic') {
      const label = i % 2;
      const c = label ? 1 : -1;
      x.push([(c + gaussian(rand)) * 2, c * 0.5 + gaussian(rand) * 0.5]);
      y.push(label);
    } else {
      const label = i % 2;
      const radius = label ? 1.8 : 0.6;
      const angle = rand() * 2 * Math.PI;
      x.push([radius * Math.cos(angle) + 0.15 * gaussian(rand), radius * Math.sin(angle) + 0.15 * gaussian(rand)]);
      y.push(label);
    }
  }
  const scale = kind === 'mlp' ? 0.7 : 1;
  const init = Array.from({ length: PARAM_COUNT[kind] }, () => gaussian(rand) * scale);
  return { kind, data: { x, y }, init };
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
/** Cross-entropy from the logit, safe for large |z|. */
const bce = (z: number, y: number) => Math.max(z, 0) - z * y + Math.log1p(Math.exp(-Math.abs(z)));

export function trainStep(model: Model, params: Vec): { loss: number; grad: number[] } {
  if (params.length !== PARAM_COUNT[model.kind])
    throw new DomainError('ShapeMismatch', 'Wrong number of parameters for this model.');
  const { x, y } = model.data;
  const n = x.length;
  const p = (i: number) => params[i] as number;
  const grad = new Array<number>(params.length).fill(0);
  const bump = (i: number, v: number) => (grad[i] = (grad[i] as number) + v / n);
  let loss = 0;
  for (let s = 0; s < n; s++) {
    const [a, b] = x[s] as [number, number];
    const target = y[s] as number;
    if (model.kind !== 'mlp') {
      const z = p(0) * a + p(1) * b + p(2);
      const linear = model.kind === 'linear';
      const err = (linear ? z : sigmoid(z)) - target;
      loss += linear ? 0.5 * err * err : bce(z, target);
      bump(0, err * a);
      bump(1, err * b);
      bump(2, err);
      continue;
    }
    // Layout: [w1(H), w2(H), bias(H), out(H), outBias]
    const h = Array.from({ length: HIDDEN }, (_, j) => Math.tanh(p(j) * a + p(HIDDEN + j) * b + p(2 * HIDDEN + j)));
    const z = h.reduce((acc, hj, j) => acc + p(3 * HIDDEN + j) * hj, p(4 * HIDDEN));
    const err = sigmoid(z) - target;
    loss += bce(z, target);
    for (let j = 0; j < HIDDEN; j++) {
      const hj = h[j] as number;
      const back = err * p(3 * HIDDEN + j) * (1 - hj * hj);
      bump(j, back * a);
      bump(HIDDEN + j, back * b);
      bump(2 * HIDDEN + j, back);
      bump(3 * HIDDEN + j, err * hj);
    }
    bump(4 * HIDDEN, err);
  }
  return { loss: loss / n, grad };
}

export const sharpnessAt = (model: Model, params: Vec) =>
  estimateSharpness((q) => trainStep(model, q).grad, params, 11).lambdaMax;

export interface TrainResult {
  losses: number[];
  sharpness: { step: number; value: number }[];
  status: 'converged' | 'diverged' | 'stopped';
}

export function train(model: Model, cfg: Config, steps: number, sharpnessEvery = 0): TrainResult {
  let state = initState(model.init);
  const losses: number[] = [];
  const sharpness: TrainResult['sharpness'] = [];
  for (let step = 0; step < steps; step++) {
    const { loss, grad } = trainStep(model, state.x);
    losses.push(loss);
    if (!Number.isFinite(loss) || loss > 1e6 * Math.max(1, losses[0] as number))
      return { losses, sharpness, status: 'diverged' };
    if (sharpnessEvery && step % sharpnessEvery === 0) sharpness.push({ step, value: sharpnessAt(model, state.x) });
    state = stepOptimiser(state, grad, cfg);
  }
  const tail = losses.slice(-20);
  const settled = Math.max(...tail) - Math.min(...tail) < 1e-5 * Math.max(1, Math.abs(tail[0] ?? 1));
  return { losses, sharpness, status: settled ? 'converged' : 'stopped' };
}

/** A run is unstable if it blew up or finished worse than it started. */
export function isUnstable(result: TrainResult): boolean {
  const first = result.losses[0] ?? 0;
  const last = result.losses.at(-1) ?? 0;
  return result.status === 'diverged' || !(last <= first);
}

/** Largest rate that stays stable, by bisection around the prediction. Null if none in range. */
export function findThreshold(model: Model, momentum: number, predicted: number): number | null {
  const unstable = (rate: number) => isUnstable(train(model, { rate, momentum }, 1200));
  let lo = predicted * 0.25;
  let hi = predicted * 16;
  if (unstable(lo) || !unstable(hi)) return null;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (unstable(mid)) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}
