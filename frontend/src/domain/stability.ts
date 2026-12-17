import { DomainError } from './errors';

export type Regime = 'monotone' | 'oscillating' | 'diverging';
export interface StabilityVerdict {
  regime: Regime;
  /** Per-step contraction factor of the worst root. Below 1 means it settles. */
  radius: number;
  dampingRatio: number | null;
  maxStableRate: number;
}

export function classifyStability(k: number, rate: number, momentum: number): StabilityVerdict {
  if (!(rate > 0) || !(momentum >= 0) || !Number.isFinite(k))
    throw new DomainError('InvalidConfig', 'Need rate > 0, momentum >= 0 and a finite curvature.');
  const product = rate * k;
  const trace = 1 + momentum - product;
  const disc = trace * trace - 4 * momentum;
  const radius = disc < 0 ? Math.sqrt(momentum) : (Math.abs(trace) + Math.sqrt(disc)) / 2;
  const stable = k > 0 && momentum < 1 && product < 2 * (1 + momentum);
  const oscillates = product > (1 - Math.sqrt(momentum)) ** 2 + 1e-12;
  return {
    regime: !stable ? 'diverging' : oscillates ? 'oscillating' : 'monotone',
    radius,
    dampingRatio: k > 0 ? (1 - momentum) / (2 * Math.sqrt(product)) : null,
    maxStableRate: k > 0 ? (2 * (1 + momentum)) / k : 0,
  };
}

const RANK: Record<Regime, number> = { monotone: 0, oscillating: 1, diverging: 2 };

/** The worst direction decides: diverging beats oscillating beats monotone. */
export function worstVerdict(ks: readonly number[], rate: number, momentum: number) {
  const all = ks.map((k) => classifyStability(k, rate, momentum));
  return {
    regime: all.reduce<Regime>((w, v) => (RANK[v.regime] > RANK[w] ? v.regime : w), 'monotone'),
    radius: Math.max(...all.map((v) => v.radius)),
    maxStableRate: Math.min(...all.map((v) => v.maxStableRate)),
    perDirection: all,
  };
}

export function optimalHyperparameters(lambdaMin: number, lambdaMax: number) {
  if (!(lambdaMin > 0) || !(lambdaMax > 0))
    throw new DomainError('NonPositiveCurvature', 'Curvatures must be positive.');
  const lo = Math.sqrt(Math.min(lambdaMin, lambdaMax));
  const hi = Math.sqrt(Math.max(lambdaMin, lambdaMax));
  const contraction = (hi - lo) / (hi + lo);
  return { rate: 4 / (hi + lo) ** 2, momentum: contraction ** 2, contraction };
}
