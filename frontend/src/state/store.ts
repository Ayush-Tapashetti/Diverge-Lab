import { create } from 'zustand';
import type { Integrator } from '../domain/ode';

export interface Settings {
  rate: number;
  momentum: number;
  curvatures: [number, number];
  angle: number;
  start: [number, number];
  integrator: Integrator;
}
interface Store extends Settings {
  set: (patch: Partial<Settings>) => void;
}

export const DEFAULTS: Settings = {
  rate: 0.18,
  momentum: 0,
  curvatures: [1, 10],
  angle: 30,
  start: [-2.4, 1.6],
  integrator: 'euler',
};

export const useStore = create<Store>()((set) => ({ ...DEFAULTS, set: (patch) => set(patch) }));
