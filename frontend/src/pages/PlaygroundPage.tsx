import { Pause, Play, RotateCcw, Wand2 } from 'lucide-react';
import { useMemo } from 'react';
import { LineChart } from '../components/LineChart';
import { SurfaceCanvas, EXTENT } from '../components/SurfaceCanvas';
import { fmt, PageHeading, Panel, Slider, Stat, Verdict } from '../components/ui/basics';
import { useReplay } from '../components/useReplay';
import { GRADS_PER_STEP, integrateGradientFlow, optimiserPath, smoothPath, type Integrator } from '../domain/ode';
import { quadraticGrad, quadraticLoss, type Quadratic } from '../domain/quadratic';
import { optimalHyperparameters, worstVerdict } from '../domain/stability';
import { useStore, type Settings } from '../state/store';

const STEPS = 60;
const PRESETS: [string, Partial<Settings>][] = [
  ['Calm', { rate: 0.08, momentum: 0, curvatures: [1, 10], integrator: 'euler' }],
  ['Zig-zag', { rate: 0.18, momentum: 0, curvatures: [1, 10], integrator: 'euler' }],
  ['Diverge', { rate: 0.207, momentum: 0, curvatures: [1, 10], integrator: 'euler' }],
  ['Momentum', { rate: 0.12, momentum: 0.8, curvatures: [1, 10], integrator: 'euler' }],
];

export function PlaygroundPage() {
  const s = useStore();
  const surface = useMemo<Quadratic>(
    () => ({ curvatures: s.curvatures, rotation: (s.angle * Math.PI) / 180 }),
    [s.curvatures, s.angle],
  );
  const grad = useMemo(() => quadraticGrad(surface), [surface]);
  const solver = s.momentum === 0 ? s.integrator : 'euler';

  const { steps, smooth } = useMemo(() => {
    const cfg = { rate: s.rate, momentum: s.momentum };
    return {
      steps:
        solver === 'euler'
          ? optimiserPath(s.start, grad, cfg, STEPS)
          : integrateGradientFlow(s.start, grad, s.rate, STEPS, solver),
      smooth: smoothPath(s.start, grad, cfg, STEPS),
    };
  }, [s.start, s.rate, s.momentum, solver, grad]);

  const inputs = `${s.rate}|${s.momentum}|${s.curvatures.join()}|${s.angle}|${s.start.join()}|${solver}`;
  const replay = useReplay(steps.length, inputs);
  const shownSteps = useMemo(() => steps.slice(0, replay.count), [steps, replay.count]);
  const shownSmooth = useMemo(() => smooth.slice(0, (replay.count - 1) * 40 + 1), [smooth, replay.count]);

  // Heun and RK4 have their own limits; heavy ball and plain gradient descent share the closed form.
  const closed = worstVerdict(s.curvatures, s.rate, s.momentum);
  const lambdaMax = Math.max(...s.curvatures);
  const limit = solver === 'rk4' ? 2.785 / lambdaMax : closed.maxStableRate;
  const regime =
    solver === 'euler'
      ? closed.regime
      : s.rate < limit
        ? solver === 'rk4' && s.rate * lambdaMax > 1.596
          ? 'oscillating'
          : 'monotone'
        : 'diverging';
  const best = optimalHyperparameters(Math.min(...s.curvatures), lambdaMax);
  const losses = shownSteps.map((p) => quadraticLoss(surface, p));

  return (
    <>
      <PageHeading title="Why did my training diverge?">
        Drag the white dot. Cyan is what the optimiser does. White is the differential equation it is trying to follow.
      </PageHeading>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <div className="mx-auto max-w-[40rem]">
            <SurfaceCanvas
              surface={surface}
              steps={shownSteps}
              smooth={shownSmooth}
              start={s.start}
              onStart={(start) => s.set({ start })}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel>
            <Verdict regime={regime} />
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <Stat label="Your learning rate" value={fmt(s.rate)} />
              <Stat label="Largest stable rate" value={`< ${fmt(limit)}`} />
              <Stat label="Gradients per step" value={String(GRADS_PER_STEP[solver])} />
              <Stat label="Final loss" value={fmt(quadraticLoss(surface, steps.at(-1) ?? [0, 0]))} />
            </dl>
            <button
              type="button"
              className="btn btn-primary mt-3 w-full"
              onClick={() => s.set({ rate: best.rate, momentum: best.momentum, integrator: 'euler' })}
            >
              <Wand2 size={16} aria-hidden /> Use the best settings
            </button>
          </Panel>
          <Panel title="Optimiser">
            <div className="mb-3 grid grid-cols-2 gap-2">
              {PRESETS.map(([name, preset]) => (
                <button key={name} type="button" className="btn" onClick={() => s.set(preset)}>
                  {name}
                </button>
              ))}
            </div>
            <Slider
              label="Learning rate"
              log
              min={0.001}
              max={1}
              value={s.rate}
              format={fmt}
              onChange={(rate) => s.set({ rate })}
            />
            <Slider
              label="Momentum"
              min={0}
              max={0.99}
              value={s.momentum}
              format={fmt}
              onChange={(momentum) => s.set({ momentum })}
            />
            <label className="mt-2 block text-sm">
              Solver {s.momentum > 0 && <span className="text-muted">(set momentum to 0 to change)</span>}
              <select
                value={solver}
                disabled={s.momentum > 0}
                onChange={(e) => s.set({ integrator: e.target.value as Integrator })}
              >
                <option value="euler">Euler (plain gradient descent)</option>
                <option value="heun">Heun (modified Euler)</option>
                <option value="rk4">Runge-Kutta 4</option>
              </select>
            </label>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn flex-1" onClick={replay.replay}>
                <RotateCcw size={16} aria-hidden /> Replay
              </button>
              <button
                type="button"
                className="btn flex-1"
                onClick={replay.toggle}
                disabled={replay.state !== 'running' && replay.state !== 'paused'}
              >
                {replay.state === 'paused' ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
                {replay.state === 'paused' ? 'Resume' : 'Pause'}
              </button>
            </div>
          </Panel>
          <Panel title="Landscape">
            <Slider
              label="Steep curvature"
              min={1}
              max={40}
              step={0.5}
              value={s.curvatures[1]}
              onChange={(k) => s.set({ curvatures: [1, k] })}
            />
            <Slider
              label="Rotation"
              min={0}
              max={90}
              step={1}
              value={s.angle}
              format={(v) => `${v}°`}
              onChange={(angle) => s.set({ angle })}
            />
            <Slider
              label="Start x"
              min={-EXTENT}
              max={EXTENT}
              value={s.start[0]}
              format={fmt}
              onChange={(x) => s.set({ start: [x, s.start[1]] })}
            />
            <Slider
              label="Start y"
              min={-EXTENT}
              max={EXTENT}
              value={s.start[1]}
              format={fmt}
              onChange={(y) => s.set({ start: [s.start[0], y] })}
            />
          </Panel>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Loss per step">
          <LineChart
            logY
            xLabel="step"
            summary={`Loss over ${losses.length} steps, ending at ${fmt(losses.at(-1) ?? 0)}`}
            series={[{ label: 'loss', values: losses, color: 'var(--color-step)' }]}
          />
        </Panel>
        <Panel title="Why: each direction is its own equation">
          <p className="text-muted mb-2 text-sm">
            {s.momentum === 0
              ? "x' = -k·x decays for every k > 0, but its Euler steps only settle when rate × k < 2."
              : "Momentum is a damped spring: x'' + ((1-β)/√α)·x' + k·x = 0. The steps only settle when rate × k < 2(1+β)."}
          </p>
          <table className="w-full text-left font-mono text-sm tabular-nums">
            <thead className="text-muted">
              <tr>
                <th className="py-1">Curvature k</th>
                <th>Rate × k</th>
                <th>Damping ratio</th>
              </tr>
            </thead>
            <tbody>
              {s.curvatures.map((k, i) => (
                <tr key={i} className="border-line border-t">
                  <td className="py-1">{fmt(k)}</td>
                  <td>{fmt(s.rate * k)}</td>
                  <td>{fmt(closed.perDirection[i]?.dampingRatio ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </>
  );
}
