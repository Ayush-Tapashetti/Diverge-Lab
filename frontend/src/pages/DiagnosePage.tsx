import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { LineChart } from '../components/LineChart';
import { ErrorState, fmt, PageHeading, Panel, Stat } from '../components/ui/basics';
import { diagnoseCurve, parseLosses, type CurveVerdict, type Diagnosis } from '../domain/diagnose';
import { optimiserPath } from '../domain/ode';
import { gaussian, seeded } from '../domain/rng';
import { useStore } from '../state/store';

const quad = (rate: number, momentum: number, k: number, n: number) =>
  optimiserPath([1], (x) => [k * (x[0] as number)], { rate, momentum }, n)
    .map((p) => Number((0.5 * k * (p[0] as number) ** 2).toPrecision(5)))
    .join(', ');

const noisy = () => {
  const rand = seeded(4);
  return Array.from({ length: 40 }, (_, i) => (2 * Math.exp(-i / 40) + 0.3 * Math.abs(gaussian(rand))).toFixed(3)).join(
    ', ',
  );
};

const SAMPLES: [string, () => [string, number, number]][] = [
  ['Blowing up', () => [quad(0.25, 0, 10, 20), 0.25, 0]],
  ['Barely moving', () => [quad(0.001, 0, 5, 30), 0.001, 0]],
  ['Wavy', () => [quad(0.1, 0.9, 5, 50), 0.1, 0.9]],
  ['Noisy', () => [noisy(), 0.1, 0]],
];

const TITLES: Record<CurveVerdict, [string, string]> = {
  diverging: ['Diverging', 'text-bad'],
  oscillating: ['Oscillating', 'text-warn'],
  crawling: ['Crawling', 'text-warn'],
  healthy: ['Healthy', 'text-ok'],
  inconclusive: ['Cannot tell', 'text-muted'],
};

type Outcome = { diagnosis: Diagnosis; values: number[]; momentum: number } | { error: string } | null;

export function DiagnosePage() {
  const [text, setText] = useState('');
  const [rate, setRate] = useState('0.1');
  const [momentum, setMomentum] = useState('0');
  const [floor, setFloor] = useState('0');
  const [outcome, setOutcome] = useState<Outcome>(null);
  const set = useStore((s) => s.set);
  const navigate = useNavigate();

  const analyse = (t: string, a: number, b: number, f: number) => {
    try {
      const { values, blewUp } = parseLosses(t);
      const diagnosis = diagnoseCurve({ values, rate: a, momentum: b, floor: f }, blewUp);
      setOutcome({ diagnosis, values, momentum: b });
    } catch (e) {
      setOutcome({ error: e instanceof Error ? e.message : 'Could not read the curve.' });
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    analyse(text, Number(rate), Number(momentum), Number(floor));
  };
  const found = outcome && 'diagnosis' in outcome ? outcome : null;
  const k = found?.diagnosis.curvatureCandidates.length === 1 ? found.diagnosis.curvatureCandidates[0] : undefined;

  return (
    <>
      <PageHeading title="Diagnose my loss curve">
        Paste the loss at each step from a full-batch or smoothed run, with the settings you used. Nothing leaves your
        browser.
      </PageHeading>
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel>
          <form onSubmit={submit} noValidate className="flex flex-col gap-3">
            <label className="text-sm">
              Loss values
              <textarea
                rows={7}
                className="font-mono"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="2.31, 1.87, 1.55, 1.34, 1.20"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-sm">
                Rate
                <input type="number" step="any" value={rate} onChange={(e) => setRate(e.target.value)} />
              </label>
              <label className="text-sm">
                Momentum
                <input type="number" step="any" value={momentum} onChange={(e) => setMomentum(e.target.value)} />
              </label>
              <label className="text-sm">
                Loss floor
                <input type="number" step="any" value={floor} onChange={(e) => setFloor(e.target.value)} />
              </label>
            </div>
            <button type="submit" className="btn btn-primary">
              Diagnose
            </button>
          </form>
          <p className="text-muted mt-4 mb-1 text-sm">Or try an example:</p>
          <div className="grid grid-cols-2 gap-2">
            {SAMPLES.map(([name, make]) => (
              <button
                key={name}
                type="button"
                className="btn"
                onClick={() => {
                  const [t, a, b] = make();
                  setText(t);
                  setRate(String(a));
                  setMomentum(String(b));
                  setFloor('0');
                  analyse(t, a, b, 0);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </Panel>
        <div className="flex min-w-0 flex-col gap-4">
          {outcome === null && (
            <Panel>
              <p className="text-muted">Your diagnosis will appear here.</p>
            </Panel>
          )}
          {outcome && 'error' in outcome && <ErrorState message={outcome.error} />}
          {found && (
            <>
              <Panel>
                <p role="status" className={`text-3xl font-extrabold ${TITLES[found.diagnosis.verdict][1]}`}>
                  {TITLES[found.diagnosis.verdict][0]}
                </p>
                <ul className="my-3 list-disc pl-5">
                  {found.diagnosis.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <dl className="grid grid-cols-2 gap-3">
                  <Stat
                    label="Possible curvature"
                    value={found.diagnosis.curvatureCandidates.map(fmt).join(' or ') || 'not identifiable'}
                  />
                  <Stat
                    label="Suggested rate"
                    value={found.diagnosis.suggestedRate === null ? 'keep yours' : fmt(found.diagnosis.suggestedRate)}
                  />
                </dl>
                {found.diagnosis.verdict === 'diverging' && k !== undefined && (
                  <button
                    type="button"
                    className="btn mt-3"
                    onClick={() => {
                      set({
                        curvatures: [1, Math.max(1, Math.min(40, k))],
                        rate: found.diagnosis.suggestedRate ?? 0.1,
                        momentum: found.momentum,
                        integrator: 'euler',
                      });
                      void navigate('/');
                    }}
                  >
                    Try the fix in the playground
                  </button>
                )}
              </Panel>
              <Panel title="Your curve">
                <LineChart
                  logY
                  xLabel="step"
                  summary={`Pasted loss curve with ${found.values.length} values`}
                  series={[{ label: 'loss', values: found.values, color: 'var(--color-step)' }]}
                />
              </Panel>
            </>
          )}
        </div>
      </div>
    </>
  );
}
