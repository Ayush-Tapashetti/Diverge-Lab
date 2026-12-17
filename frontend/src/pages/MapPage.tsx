import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { fmt, PageHeading, Panel, Slider, Stat, Verdict } from '../components/ui/basics';
import { optimalHyperparameters, worstVerdict, type Regime } from '../domain/stability';
import { useStore } from '../state/store';

const W = 360;
const H = 240;
const B_MAX = 0.99;
const RGB: Record<Regime, [number, number, number]> = {
  monotone: [52, 211, 153],
  oscillating: [251, 191, 36],
  diverging: [251, 113, 133],
};

export function MapPage() {
  const s = useStore();
  const ref = useRef<HTMLCanvasElement>(null);
  const [k1, k2] = s.curvatures;
  const rateMax = 4.2 / Math.max(k1, k2);
  const best = optimalHyperparameters(Math.min(k1, k2), Math.max(k1, k2));
  const verdict = worstVerdict([k1, k2], s.rate, s.momentum);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(W, H);
    for (let j = 0; j < H; j++) {
      const b = B_MAX * (1 - j / (H - 1));
      for (let i = 0; i < W; i++) {
        const v = worstVerdict([k1, k2], ((i + 0.5) / W) * rateMax, b);
        const shade = v.regime === 'diverging' ? 0.4 : 0.25 + 0.75 * (1 - v.radius);
        const at = (j * W + i) * 4;
        RGB[v.regime].forEach((c, n) => (img.data[at + n] = c * Math.min(1, shade + 0.1)));
        img.data[at + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const mark = (rate: number, b: number, color: string, r: number) => {
      ctx.beginPath();
      const inside = (v: number, max: number) => Math.max(r + 1, Math.min(max - r - 1, v));
      ctx.arc(inside((rate / rateMax) * W, W), inside((1 - b / B_MAX) * H, H), r, 0, 2 * Math.PI);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    };
    mark(best.rate, best.momentum, '#070a12', 8);
    mark(Math.min(s.rate, rateMax), s.momentum, '#ffffff', 5);
  }, [k1, k2, rateMax, s.rate, s.momentum, best.rate, best.momentum]);

  return (
    <>
      <PageHeading title="Stability map">
        Every pair of learning rate and momentum, coloured by what happens. Brighter means faster. Click to pick one.
      </PageHeading>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel>
          <p className="text-muted mb-1 text-xs">momentum ↑ (0 to {B_MAX})</p>
          <canvas
            ref={ref}
            width={W}
            height={H}
            role="img"
            aria-label={`Stability map. Current choice: ${verdict.regime}. Use the sliders to move the point.`}
            className="border-line aspect-[3/2] w-full cursor-crosshair rounded-lg border"
            onPointerDown={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0.002, Math.min(1, (e.clientX - box.left) / box.width));
              const y = Math.max(0, Math.min(1, (e.clientY - box.top) / box.height));
              s.set({ rate: x * rateMax, momentum: B_MAX * (1 - y), integrator: 'euler' });
            }}
          />
          <p className="text-muted flex justify-between font-mono text-xs">
            <span>0</span>
            <span>learning rate →</span>
            <span>{fmt(rateMax)}</span>
          </p>
          <ul className="mt-2 flex flex-wrap gap-4 text-sm">
            <li className="text-ok">■ settles smoothly</li>
            <li className="text-warn">■ oscillates</li>
            <li className="text-bad">■ diverges</li>
            <li>○ white: you · black: fastest</li>
          </ul>
        </Panel>
        <Panel>
          <Verdict regime={verdict.regime} />
          <dl className="my-3 grid grid-cols-2 gap-3">
            <Stat label="Curvatures" value={`${fmt(k1)}, ${fmt(k2)}`} />
            <Stat label="Error kept per step" value={fmt(verdict.radius)} />
            <Stat label="Fastest rate" value={fmt(best.rate)} />
            <Stat label="Fastest momentum" value={fmt(best.momentum)} />
          </dl>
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
          <Slider
            label="Steep curvature"
            min={1}
            max={40}
            step={0.5}
            value={k2}
            onChange={(k) => s.set({ curvatures: [1, k] })}
          />
          <Link className="btn btn-primary mt-3 w-full" to="/">
            See these steps in the playground
          </Link>
        </Panel>
      </div>
    </>
  );
}
