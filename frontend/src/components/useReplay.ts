import { useCallback, useEffect, useRef, useState } from 'react';
import { transition, type RunState } from '../domain/runState';

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Reveals a path point by point. Changing the inputs shows the whole path at once. */
export function useReplay(length: number, inputs: string) {
  const [shown, setShown] = useState(() => (reducedMotion() ? length : 1));
  const [state, setState] = useState<RunState>(() => (reducedMotion() ? 'idle' : 'running'));
  const first = useRef(inputs);

  useEffect(() => {
    if (first.current === inputs) return;
    first.current = '';
    setState('idle');
  }, [inputs]);

  useEffect(() => {
    if (state !== 'running') return;
    const timer = window.setInterval(() => setShown((n) => n + 1), 90);
    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    if (state === 'running' && shown >= length) setState(transition(state, 'exhaust'));
  }, [shown, length, state]);

  const replay = useCallback(() => {
    if (reducedMotion()) return;
    setShown(1);
    setState(transition('idle', 'start'));
  }, []);
  const toggle = useCallback(
    () => setState((s) => (s === 'running' ? transition(s, 'pause') : s === 'paused' ? transition(s, 'start') : s)),
    [],
  );

  const animating = state === 'running' || state === 'paused';
  return { count: animating ? shown : length, state, replay, toggle };
}
