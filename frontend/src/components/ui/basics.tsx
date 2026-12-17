import type { ReactNode } from 'react';
import type { Regime } from '../../domain/stability';

export function Panel({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-panel border-line bg-panel min-w-0 border p-4 ${className}`}>
      {title && <h2 className="text-muted mb-3 text-sm font-semibold tracking-wide">{title}</h2>}
      {children}
    </section>
  );
}

export function PageHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="mb-5 max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">{title}</h1>
      <p className="text-muted mt-2 text-base sm:text-lg">{children}</p>
    </header>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  log?: boolean;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}

export function Slider({ label, value, min, max, step, log, format = String, onChange }: SliderProps) {
  const to = (v: number) => (log ? Math.log10(v) : v);
  return (
    <label className="block">
      <span className="flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="text-step font-mono tabular-nums">{format(value)}</span>
      </span>
      <input
        type="range"
        min={to(min)}
        max={to(max)}
        step={log ? 0.001 : (step ?? 0.01)}
        value={to(value)}
        aria-label={label}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(log ? 10 ** Number(e.target.value) : Number(e.target.value))}
      />
    </label>
  );
}

const TONE: Record<Regime, [string, string]> = {
  monotone: ['text-ok border-ok', 'Settles smoothly'],
  oscillating: ['text-warn border-warn', 'Oscillates, then settles'],
  diverging: ['text-bad border-bad', 'Diverges'],
};

export function Verdict({ regime }: { regime: Regime }) {
  const [tone, text] = TONE[regime];
  return (
    <p role="status" className={`inline-block rounded-lg border-2 px-3 py-1 text-2xl font-extrabold ${tone}`}>
      {text}
    </p>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted text-xs">{label}</dt>
      <dd className="font-mono text-xl break-words tabular-nums">{value}</dd>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <p role="alert" className="border-bad text-bad rounded-lg border px-3 py-2 text-sm break-words">
      {message}
    </p>
  );
}

export const fmt = (v: number) =>
  !Number.isFinite(v)
    ? '∞'
    : v !== 0 && (Math.abs(v) >= 1e4 || Math.abs(v) < 1e-3)
      ? v.toExponential(2)
      : String(Number(v.toPrecision(3)));
