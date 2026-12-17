import { useMemo, useState } from 'react';
import { LineChart } from '../components/LineChart';
import { fmt, PageHeading, Panel, Slider, Stat } from '../components/ui/basics';
import { findThreshold, makeModel, sharpnessAt, train, type ModelKind, type TrainResult } from '../domain/models';

const STEPS = 600;
const NOTES: Record<ModelKind, string> = {
  linear: 'The loss is exactly quadratic, so the prediction should match reality.',
  logistic: 'Curvature shrinks as the model gets confident, so the real limit is usually higher than predicted.',
  mlp: 'Curvature changes during training. Past the limit, the loss can jump around until the net lands in a flatter region, so it may survive rates many times the prediction. The prediction only describes the first steps.',
};
const STATUS = { converged: 'Settled', diverged: 'Blew up', stopped: 'Still moving at the last step' };

/** Let the pending state paint before a blocking computation. */
const later = (work: () => void) => window.setTimeout(work, 30);

export function TrainPage() {
  const [kind, setKind] = useState<ModelKind>('linear');
  const [multiple, setMultiple] = useState(0.5);
  const [momentum, setMomentum] = useState(0);
  const [run, setRun] = useState<{ key: string; result: TrainResult } | null>(null);
  const [observed, setObserved] = useState<{ key: string; value: number | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const model = useMemo(() => makeModel(kind, kind === 'mlp' ? 2 : 1), [kind]);
  const sharpness = useMemo(() => sharpnessAt(model, model.init), [model]);
  const predicted = (2 * (1 + momentum)) / sharpness;
  const rate = multiple * predicted;
  const runKey = `${kind}|${multiple}|${momentum}`;
  const limitKey = `${kind}|${momentum}`;
  const result = run?.key === runKey ? run.result : null;
  const real = observed?.key === limitKey ? observed : null;

  const act = (work: () => void) => {
    setBusy(true);
    later(() => {
      work();
      setBusy(false);
    });
  };

  return (
    <>
      <PageHeading title="Predict, then train">
        The app measures the model&apos;s sharpness (its steepest curvature), predicts the largest safe rate, and then
        you check it.
      </PageHeading>
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="1. Predict">
            <label className="block text-sm">
              Model
              <select value={kind} onChange={(e) => setKind(e.target.value as ModelKind)}>
                <option value="linear">Linear regression</option>
                <option value="logistic">Logistic regression</option>
                <option value="mlp">Neural net (8 hidden units)</option>
              </select>
            </label>
            <p className="text-muted my-2 text-sm">{NOTES[kind]}</p>
            <dl className="grid grid-cols-2 gap-3">
              <Stat label="Sharpness" value={fmt(sharpness)} />
              <Stat label="Predicted limit" value={fmt(predicted)} />
            </dl>
          </Panel>
          <Panel title="2. Train">
            <Slider
              label="Rate, as a multiple of the limit"
              log
              min={0.05}
              max={8}
              value={multiple}
              format={(v) => `${v.toFixed(2)}× = ${fmt(v * predicted)}`}
              onChange={setMultiple}
            />
            <Slider
              label="Momentum"
              min={0}
              max={0.95}
              step={0.05}
              value={momentum}
              format={fmt}
              onChange={setMomentum}
            />
            <button
              type="button"
              className="btn btn-primary mt-2 w-full"
              disabled={busy}
              onClick={() => act(() => setRun({ key: runKey, result: train(model, { rate, momentum }, STEPS, 20) }))}
            >
              {busy ? 'Working…' : `Train ${STEPS} steps`}
            </button>
            <button
              type="button"
              className="btn mt-2 w-full"
              disabled={busy}
              onClick={() =>
                act(() => setObserved({ key: limitKey, value: findThreshold(model, momentum, predicted) }))
              }
            >
              Find the real limit
            </button>
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="3. Check">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
              <Stat label="Predicted limit" value={fmt(predicted)} />
              <Stat
                label="Real limit"
                value={real ? (real.value === null ? 'none found' : fmt(real.value)) : 'not measured'}
              />
              <Stat label="Real ÷ predicted" value={real?.value ? fmt(real.value / predicted) : '—'} />
              <Stat label="This run" value={result ? STATUS[result.status] : 'not run'} />
            </dl>
            <p className="text-muted mt-2 text-sm">
              Real limit: the rate where a 1200-step run starts ending worse than it began.
            </p>
            {real?.value === null && (
              <p className="text-muted mt-2 text-sm">
                No rate up to 16× the prediction ended worse than it started. That happens when the loss cannot blow up.
              </p>
            )}
          </Panel>
          {result ? (
            <>
              <Panel title="Loss">
                <LineChart
                  logY
                  xLabel="step"
                  summary={`Training loss, ${result.losses.length} steps, ${STATUS[result.status]}`}
                  series={[{ label: 'loss', values: result.losses, color: 'var(--color-step)' }]}
                />
              </Panel>
              <Panel title="Sharpness during training">
                <LineChart
                  xLabel="step"
                  summary="Sharpness over training compared with the stability limit for this rate"
                  series={[
                    {
                      label: 'sharpness',
                      values: result.sharpness.map((p) => p.value),
                      xs: result.sharpness.map((p) => p.step),
                      color: 'var(--color-warn)',
                    },
                    {
                      label: 'limit 2(1+β)/rate',
                      values: result.sharpness.map(() => (2 * (1 + momentum)) / rate),
                      xs: result.sharpness.map((p) => p.step),
                      color: 'var(--color-bad)',
                      dashed: true,
                    },
                  ]}
                />
              </Panel>
            </>
          ) : (
            <Panel>
              <p className="text-muted">
                No run yet for these settings. Press “Train” to see the loss and sharpness. Try a multiple just under 1,
                then just over.
              </p>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
