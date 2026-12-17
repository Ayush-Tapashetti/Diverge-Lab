import { DomainError } from './errors';

export type RunState = 'idle' | 'running' | 'paused' | 'converged' | 'diverged' | 'stopped';
export type RunEvent = 'start' | 'pause' | 'settle' | 'blow_up' | 'exhaust' | 'reset';

const TABLE: Record<RunState, Partial<Record<RunEvent, RunState>>> = {
  idle: { start: 'running' },
  running: { pause: 'paused', settle: 'converged', blow_up: 'diverged', exhaust: 'stopped' },
  paused: { start: 'running', reset: 'idle' },
  converged: { reset: 'idle' },
  diverged: { reset: 'idle' },
  stopped: { reset: 'idle' },
};

export function transition(state: RunState, event: RunEvent): RunState {
  const next = TABLE[state][event];
  if (!next) throw new DomainError('IllegalTransition', `Cannot ${event} from ${state}.`);
  return next;
}
