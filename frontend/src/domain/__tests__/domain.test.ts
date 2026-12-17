import { describe, expect, it } from 'vitest';
import { diagnoseCurve, parseLosses } from '../diagnose';
import { DomainError } from '../errors';
import { descend, continuation, DX, heatStep, sampleLoss, smooth, bumpyLoss, xAt } from '../heat';
import { findThreshold, makeModel, sharpnessAt, train, trainStep, PARAM_COUNT } from '../models';
import { integrateGradientFlow, optimiserPath, smoothPath } from '../ode';
import { quadraticGrad, quadraticLoss, type Quadratic } from '../quadratic';
import { seeded, gaussian } from '../rng';
import { transition } from '../runState';
import { estimateSharpness } from '../sharpness';
import { classifyStability, optimalHyperparameters, worstVerdict } from '../stability';

const bowl: Quadratic = { curvatures: [1, 10], rotation: 0 };
const last = (p: number[][]) => p.at(-1) as number[];
const size = (p: number[]) => Math.hypot(...p);

describe('optimiser and stability', () => {
  it('rate 0.19 converges and 0.21 diverges on curvature 10', () => {
    const g = quadraticGrad(bowl);
    expect(size(last(optimiserPath([2, 1], g, { rate: 0.19, momentum: 0 }, 400)))).toBeLessThan(1e-3);
    expect(size(last(optimiserPath([2, 1], g, { rate: 0.21, momentum: 0 }, 400)))).toBeGreaterThan(1e3);
  });

  it('every verdict agrees with simulating the recurrence', () => {
    const rand = seeded(3);
    for (let i = 0; i < 600; i++) {
      const momentum = rand() * 0.9;
      const product = rand() * 4 + 0.01;
      if (Math.abs(product - 2 * (1 + momentum)) < 0.05) continue;
      const path = optimiserPath([1], (x) => [x[0] as number], { rate: product, momentum }, 3000);
      const settled = Math.abs(last(path)[0] as number) < 1;
      expect(classifyStability(1, product, momentum).regime !== 'diverging').toBe(settled);
    }
  });

  it('worst direction wins and boundaries are not stable', () => {
    expect(worstVerdict([1, 10], 0.15, 0).regime).toBe('oscillating');
    expect(classifyStability(1, 2, 0).regime).toBe('diverging');
    expect(classifyStability(-1, 0.1, 0).regime).toBe('diverging');
    expect(classifyStability(1, 0.5, 0).regime).toBe('monotone');
  });

  it('optimal values contract at the predicted rate', () => {
    const o = optimalHyperparameters(1, 100);
    expect(worstVerdict([1, 100], o.rate, o.momentum).radius).toBeCloseTo(o.contraction, 3);
    expect(() => optimalHyperparameters(0, 1)).toThrow(DomainError);
  });

  it('rejects bad settings', () => {
    expect(() => optimiserPath([1], (x) => [...x], { rate: -1, momentum: 0 }, 1)).toThrow(DomainError);
    expect(() => optimiserPath([1], (x) => [...x], { rate: 1, momentum: 1 }, 1)).toThrow(DomainError);
  });
});

describe('ODE solvers', () => {
  const g = (x: readonly number[]) => [x[0] as number];
  const at1 = (method: 'euler' | 'heun' | 'rk4') =>
    Math.abs((last(integrateGradientFlow([1], g, 0.1, 10, method))[0] as number) - Math.exp(-1));

  it('RK4 beats Heun beats Euler', () => {
    expect(at1('rk4')).toBeLessThan(at1('heun'));
    expect(at1('heun')).toBeLessThan(at1('euler'));
    expect(at1('rk4')).toBeLessThan(1e-5);
  });

  it('the smooth path settles even when the discrete steps diverge', () => {
    const cfg = { rate: 0.21, momentum: 0 };
    expect(size(last(smoothPath([2, 1], quadraticGrad(bowl), cfg, 100)))).toBeLessThan(0.01);
  });

  it('momentum ODE tracks the discrete path at small rates', () => {
    const cfg = { rate: 0.001, momentum: 0.9 };
    const grad = quadraticGrad(bowl);
    const d = optimiserPath([1, 1], grad, cfg, 100);
    const s = smoothPath([1, 1], grad, cfg, 100);
    expect(quadraticLoss(bowl, last(s))).toBeCloseTo(quadraticLoss(bowl, last(d)), 1);
  });
});

describe('sharpness and training', () => {
  it('finds the largest positive eigenvalue even when a negative one dominates', () => {
    const grad = (x: readonly number[]) => [3 * (x[0] as number), -9 * (x[1] as number)];
    expect(estimateSharpness(grad, [0, 0], 1).lambdaMax).toBeCloseTo(3, 3);
  });

  it.each(['linear', 'logistic', 'mlp'] as const)('%s gradient matches finite differences', (kind) => {
    const model = makeModel(kind, 5, 24);
    const { grad } = trainStep(model, model.init);
    for (let i = 0; i < PARAM_COUNT[kind]; i++) {
      const shift = (d: number) => model.init.map((v, j) => (j === i ? v + d : v));
      const num = (trainStep(model, shift(1e-5)).loss - trainStep(model, shift(-1e-5)).loss) / 2e-5;
      expect(grad[i]).toBeCloseTo(num, 6);
    }
  });

  it.each([0, 0.5, 0.9])('linear regression threshold is within 2% (momentum %s)', (momentum) => {
    const model = makeModel('linear', 1);
    const predicted = (2 * (1 + momentum)) / sharpnessAt(model, model.init);
    const observed = findThreshold(model, momentum, predicted) as number;
    expect(Math.abs(observed / predicted - 1)).toBeLessThan(0.02);
  });

  it('a safe rate reduces the MLP loss', () => {
    const model = makeModel('mlp', 2);
    const run = train(model, { rate: 0.5, momentum: 0 }, 600, 100);
    expect(run.losses.at(-1) as number).toBeLessThan((run.losses[0] as number) / 2);
    expect(run.sharpness.length).toBe(6);
  });
});

describe('diagnosis', () => {
  const curve = (rate: number, momentum: number, k: number, n = 30) =>
    optimiserPath([1], (x) => [k * (x[0] as number)], { rate, momentum }, n).map(
      (p) => 0.5 * k * (p[0] as number) ** 2,
    );

  it.each([
    [0.25, 0],
    [0.45, 0.5],
  ])('recovers curvature from a diverging curve (rate %s, momentum %s)', (rate, momentum) => {
    const d = diagnoseCurve({ values: curve(rate, momentum, 10), rate, momentum, floor: 0 });
    expect(d.verdict).toBe('diverging');
    expect(Math.abs((d.curvatureCandidates[0] as number) / 10 - 1)).toBeLessThan(0.05);
    expect(d.suggestedRate as number).toBeLessThan((2 * (1 + momentum)) / 10);
  });

  it('spots crawling and healthy curves', () => {
    const slow = diagnoseCurve({ values: curve(0.001, 0, 5), rate: 0.001, momentum: 0, floor: 0 });
    expect(slow.verdict).toBe('crawling');
    expect(slow.curvatureCandidates.some((k) => Math.abs(k - 5) < 0.1)).toBe(true);
    expect(diagnoseCurve({ values: curve(0.1, 0, 5, 12), rate: 0.1, momentum: 0, floor: 0 }).verdict).toBe('healthy');
  });

  it('spots a momentum oscillation', () => {
    const values = curve(0.1, 0.9, 5, 60);
    expect(diagnoseCurve({ values, rate: 0.1, momentum: 0.9, floor: 0 }).verdict).toBe('oscillating');
  });

  it('noisy curves are inconclusive across many seeds', () => {
    let wrong = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const rand = seeded(seed);
      const values = Array.from({ length: 60 }, (_, i) => 2 * Math.exp(-i / 40) + 0.3 * Math.abs(gaussian(rand)));
      if (diagnoseCurve({ values, rate: 0.1, momentum: 0, floor: 0 }).verdict !== 'inconclusive') wrong++;
    }
    expect(wrong / 200).toBeLessThan(0.1);
  });

  it('parses text, flags blow-ups and rejects junk', () => {
    expect(parseLosses('1, 2\n3;4 nan 5')).toEqual({ values: [1, 2, 3, 4], blewUp: true });
    expect(() => parseLosses('1, two')).toThrow(DomainError);
    expect(() => diagnoseCurve({ values: [1, 2], rate: 0.1, momentum: 0, floor: 0 })).toThrow('at least 5');
    const flat = diagnoseCurve({ values: [0, 0, 0, 0, 0, 0], rate: 0.1, momentum: 0, floor: 0 });
    expect(flat.verdict).toBe('inconclusive');
  });
});

describe('heat smoothing', () => {
  it('matches Gaussian convolution in the interior', () => {
    const t = 0.05;
    const u = smooth(sampleLoss(), t);
    for (let i = 70; i <= 130; i += 5) {
      let sum = 0;
      let weight = 0;
      for (let k = -120; k <= 120; k++) {
        const w = Math.exp(-((k * DX) ** 2) / (4 * t));
        sum += w * bumpyLoss(xAt(i) + k * DX);
        weight += w;
      }
      expect(Math.abs((u[i] as number) - sum / weight)).toBeLessThan(0.01);
    }
  });

  it('rejects an unstable grid ratio', () => {
    expect(() => heatStep([0, 1, 0], 0.51)).toThrow(DomainError);
  });

  it('continuation reaches a lower point than plain descent', () => {
    const u = sampleLoss();
    const plain = u[descend(u, 180)] as number;
    expect(u[continuation(u, 0.3, 180)] as number).toBeLessThan(plain);
  });
});

describe('run state', () => {
  it('follows the table', () => {
    expect(transition(transition('idle', 'start'), 'blow_up')).toBe('diverged');
    expect(() => transition('converged', 'start')).toThrow(DomainError);
  });
});
