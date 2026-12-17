import { useEffect, useMemo, useState } from 'react';
import { LineChart } from '../components/LineChart';
import { ErrorState, fmt, PageHeading, Panel, Slider, Stat } from '../components/ui/basics';
import { reducedMotion } from '../components/useReplay';
import { continuation, descend, DX, POINTS, sampleLoss, smooth, X_MIN, xAt } from '../domain/heat';

const T_MAX = 0.4;
const original = sampleLoss();
const xs = original.map((_, i) => xAt(i));

export function SmoothPage() {
  const [t, setT] = useState(0.1);
  const [start, setStart] = useState(2.8);
  const [ratio, setRatio] = useState(0.45);
  const [melting, setMelting] = useState(false);

  useEffect(() => {
    if (!melting) return;
    const timer = window.setInterval(() => setT((v) => Math.min(T_MAX, v + 0.008)), 60);
    return () => window.clearInterval(timer);
  }, [melting]);
  useEffect(() => {
    if (t >= T_MAX) setMelting(false);
  }, [t]);

  const solved = useMemo(() => {
    try {
      return { u: smooth(original, t, ratio), error: null };
    } catch (e) {
      return { u: original, error: e instanceof Error ? e.message : 'Solver failed.' };
    }
  }, [t, ratio]);
  const from = Math.max(0, Math.min(POINTS - 1, Math.round((start - X_MIN) / DX)));
  const plain = descend(original, from);
  const better = useMemo(() => continuation(original, t, from), [t, from]);

  return (
    <>
      <PageHeading title="Melt the bumps">
        Run the heat equation u_t = u_xx on the loss itself. Small dips disappear first, so descent can slide past them.
      </PageHeading>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel>
          <LineChart
            height={340}
            xLabel="parameter"
            summary={`Original and smoothed loss. Plain descent ends at loss ${fmt(original[plain] ?? 0)}, descent with smoothing at ${fmt(original[better] ?? 0)}.`}
            series={[
              { label: 'original loss', values: original, xs, color: 'var(--color-muted)' },
              { label: 'after heating', values: solved.u, xs, color: 'var(--color-step)' },
            ]}
            markers={[
              { label: 'start', x: xAt(from), y: original[from] ?? 0, color: '#ffffff' },
              { label: 'plain descent stops', x: xAt(plain), y: original[plain] ?? 0, color: 'var(--color-bad)' },
              { label: 'smooth then descend', x: xAt(better), y: original[better] ?? 0, color: 'var(--color-ok)' },
            ]}
          />
        </Panel>
        <Panel>
          <dl className="mb-3 grid grid-cols-2 gap-3">
            <Stat label="Plain descent loss" value={fmt(original[plain] ?? 0)} />
            <Stat label="With smoothing" value={fmt(original[better] ?? 0)} />
          </dl>
          <Slider
            label="Heating time"
            min={0}
            max={T_MAX}
            step={0.002}
            value={t}
            format={(v) => v.toFixed(3)}
            onChange={(v) => {
              setMelting(false);
              setT(v);
            }}
          />
          <Slider label="Start position" min={-4} max={4} step={0.04} value={start} format={fmt} onChange={setStart} />
          <button
            type="button"
            className="btn btn-primary my-2 w-full"
            aria-pressed={melting}
            onClick={() => {
              if (reducedMotion()) return setT(T_MAX);
              if (!melting && t >= T_MAX) setT(0);
              setMelting(!melting);
            }}
          >
            {melting ? 'Stop' : 'Melt'}
          </button>
          <Slider
            label="Solver grid ratio Δt/Δx²"
            min={0.1}
            max={0.6}
            step={0.01}
            value={ratio}
            format={(v) => v.toFixed(2)}
            onChange={setRatio}
          />
          {solved.error ? (
            <ErrorState
              message={`${solved.error} The numerical solver has its own stability limit, just like a learning rate.`}
            />
          ) : (
            <p className="text-muted text-sm">
              Above 0.5 this solver would blow up, the same way a large learning rate does.
            </p>
          )}
          <p className="text-muted mt-3 text-sm">
            This is a teaching demo of graduated optimisation. Standard optimisers do not smooth the loss like this.
          </p>
        </Panel>
      </div>
    </>
  );
}
