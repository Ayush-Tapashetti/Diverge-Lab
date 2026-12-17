import { useEffect, useRef, useState } from 'react';
import { fmt } from './ui/basics';

export interface Series {
  label: string;
  values: number[];
  color: string;
  dashed?: boolean;
  /** x positions; defaults to the index. */
  xs?: number[];
}
export interface Marker {
  x: number;
  y: number;
  color: string;
  label: string;
}
interface Props {
  series: Series[];
  summary: string;
  xLabel: string;
  logY?: boolean;
  markers?: Marker[];
  height?: number;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry?.contentRect.width ?? 600)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function LineChart({ series, summary, xLabel, logY, markers = [], height = 220 }: Props) {
  const [ref, width] = useWidth();
  const pad = { l: 56, r: 12, t: 10, b: 32 };
  const ty = (v: number) => (logY ? Math.log10(Math.max(v, 1e-12)) : v);
  const points = series.map((s) =>
    s.values.map((v, i) => [s.xs?.[i] ?? i, ty(v)] as const).filter(([, y]) => Number.isFinite(y)),
  );
  const all = points.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const x0 = Math.min(...xs, 0);
  const x1 = Math.max(...xs, x0 + 1);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys, y0 + 1e-9);
  const px = (x: number) => pad.l + ((x - x0) / (x1 - x0)) * (width - pad.l - pad.r);
  const py = (y: number) => height - pad.b - ((y - y0) / (y1 - y0 || 1)) * (height - pad.t - pad.b);
  const inverse = (y: number) => (logY ? 10 ** y : y);

  return (
    <figure ref={ref} className="m-0 min-w-0">
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary}>
        {all.length > 0 &&
          [0, 0.5, 1].map((f) => {
            const y = y0 + f * (y1 - y0);
            return (
              <g key={f}>
                <line x1={pad.l} x2={width - pad.r} y1={py(y)} y2={py(y)} stroke="var(--color-line)" />
                <text x={pad.l - 6} y={py(y) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
                  {fmt(inverse(y))}
                </text>
              </g>
            );
          })}
        {[x0, x1].map((x, i) => (
          <text
            key={i}
            x={px(x)}
            y={height - 16}
            textAnchor={i ? 'end' : 'start'}
            fontSize="11"
            fill="var(--color-muted)"
          >
            {fmt(x)}
          </text>
        ))}
        <text x={(pad.l + width) / 2} y={height - 3} textAnchor="middle" fontSize="12" fill="var(--color-muted)">
          {xLabel}
          {logY ? ' (log scale up)' : ''}
        </text>
        {series.map((s, i) => (
          <polyline
            key={s.label}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            strokeDasharray={s.dashed ? '6 5' : undefined}
            points={(points[i] ?? []).map(([x, y]) => `${px(x)},${py(y)}`).join(' ')}
          />
        ))}
        {markers.map((m) => (
          <circle key={m.label} cx={px(m.x)} cy={py(ty(m.y))} r="7" fill={m.color} stroke="#070a12" strokeWidth="2" />
        ))}
      </svg>
      <figcaption className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {[...series, ...markers].map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
