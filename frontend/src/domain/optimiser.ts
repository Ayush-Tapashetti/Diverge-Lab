import { DomainError } from './errors';

export type Vec = readonly number[];
export type GradFn = (x: Vec) => number[];
export interface Config {
  rate: number;
  momentum: number;
}
export interface OptState {
  x: number[];
  velocity: number[];
}

export function assertConfig({ rate, momentum }: Config): void {
  if (!(rate > 0) || !Number.isFinite(rate)) throw new DomainError('InvalidConfig', 'Learning rate must be positive.');
  if (!(momentum >= 0 && momentum < 1)) throw new DomainError('InvalidConfig', 'Momentum must be in [0, 1).');
}

export const initState = (x: Vec): OptState => ({ x: [...x], velocity: x.map(() => 0) });

/** Heavy-ball step: v = b*v + g, x = x - a*v. */
export function stepOptimiser(state: OptState, grad: Vec, cfg: Config): OptState {
  assertConfig(cfg);
  const velocity = state.velocity.map((v, i) => cfg.momentum * v + (grad[i] ?? 0));
  return { velocity, x: state.x.map((p, i) => p - cfg.rate * (velocity[i] ?? 0)) };
}
