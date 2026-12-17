import { DomainError } from './errors';
import { assertConfig } from './optimiser';

export type CurveVerdict = 'diverging' | 'oscillating' | 'crawling' | 'healthy' | 'inconclusive';
export interface LossCurve {
  values: number[];
  rate: number;
  momentum: number;
  floor: number;
}
export interface Diagnosis {
  verdict: CurveVerdict;
  contraction: number | null;
  curvatureCandidates: number[];
  suggestedRate: number | null;
  reasons: string[];
}
export const MAX_POINTS = 10_000;

/** Numbers separated by commas, spaces or new lines. A trailing inf/nan counts as a blow-up. */
export function parseLosses(text: string): { values: number[]; blewUp: boolean } {
  const tokens = text
    .slice(0, 500_000)
    .split(/[\s,;]+/)
    .filter(Boolean);
  const values: number[] = [];
  for (const [i, token] of tokens.entries()) {
    if (/^[+-]?(inf|infinity|nan)$/i.test(token)) return { values, blewUp: true };
    const v = Number(token);
    if (!Number.isFinite(v))
      throw new DomainError('NonFiniteValue', `Value ${i + 1} ("${token.slice(0, 20)}") is not a number.`);
    if (values.length >= MAX_POINTS) break;
    values.push(v);
  }
  return { values, blewUp: false };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** True when the dips in the curve come at steady intervals, as a real oscillation does. */
function regularDips(v: number[]): boolean {
  const dips = v.flatMap((x, i) =>
    i > 0 && i < v.length - 1 && x < (v[i - 1] as number) && x <= (v[i + 1] as number) ? [i] : [],
  );
  if (dips.length < 3) return false;
  const gaps = dips.slice(1).map((d, i) => d - (dips[i] as number));
  const avg = mean(gaps);
  const spread = Math.sqrt(mean(gaps.map((g) => (g - avg) ** 2)));
  return spread / avg < 0.25;
}

/** Curvatures that would give a real root r of r^2 - (1+b-ak) r + b = 0. */
const curvatureFromRoot = (r: number, rate: number, b: number) => (1 + b - r - b / r) / rate;

export function diagnoseCurve(curve: LossCurve, blewUp = false): Diagnosis {
  assertConfig({ rate: curve.rate, momentum: curve.momentum });
  const { values, rate, momentum: b, floor } = curve;
  if (values.length < 5) throw new DomainError('CurveTooShort', 'Need at least 5 loss values.');
  if (!Number.isFinite(floor) || values.some((v) => !Number.isFinite(v)))
    throw new DomainError('NonFiniteValue', 'All values must be finite.');

  const result = (verdict: CurveVerdict, reasons: string[], extra: Partial<Diagnosis> = {}): Diagnosis => ({
    verdict,
    reasons,
    contraction: null,
    curvatureCandidates: [],
    suggestedRate: null,
    ...extra,
  });

  // Gap above the floor; stop once the curve has effectively arrived.
  const gaps: number[] = [];
  for (const v of values) {
    const gap = v - floor;
    if (gap <= 1e-12 * Math.max(1, Math.abs(values[0] as number))) break;
    gaps.push(gap);
  }
  if (gaps.length < 5) {
    const fell = (values.at(-1) as number) < (values[0] as number);
    return fell
      ? result('healthy', ['The loss reached the floor within a few steps.'])
      : result('inconclusive', ['Most values are at or below the floor. Lower the floor.']);
  }

  const ratios = gaps.slice(1).map((g, i) => g / (gaps[i] as number));
  const tail = ratios.slice(-12);
  const mid = median(tail);
  const upShare = ratios.filter((r) => r > 1 + 1e-9).length / ratios.length;
  const tailUp = tail.filter((r) => r > 1).length / tail.length;
  const first = gaps[0] as number;
  const last = gaps.at(-1) as number;

  if (last > first && mid > 1.02 && tailUp >= 0.8) {
    const p = Math.sqrt(mid);
    const k = ((1 + p) * (p + b)) / (p * rate);
    return result(
      'diverging',
      [
        `The gap to the floor grows about ${mid.toFixed(2)}x per step.`,
        `If the loss is roughly quadratic, the steepest curvature is ${k.toPrecision(3)}.`,
        'Suggested rate is half of the stability limit.',
      ],
      { contraction: p, curvatureCandidates: [k], suggestedRate: (1 + b) / k },
    );
  }
  if (blewUp)
    return result('diverging', ['The run ended in inf or nan. Cut the rate by 10x and paste the new curve.'], {
      suggestedRate: rate / 10,
    });

  if (upShare > 0.05) {
    if (regularDips(gaps)) {
      return result(
        'oscillating',
        [
          'The loss rises and falls at a steady rhythm.',
          b === 0
            ? 'Without momentum a fixed quadratic cannot do this, so curvature is changing (edge of stability).'
            : 'Momentum is carrying the weights past the minimum and back.',
        ],
        { suggestedRate: rate / 2 },
      );
    }
    return result('inconclusive', [
      'The loss goes up and down irregularly, which usually means minibatch noise.',
      'Try a full-batch loss, or average over a window, then paste again.',
    ]);
  }

  const p = Math.sqrt(mid);
  // Loss hides the sign of the error, so both real roots +p and -p are possible.
  const candidates = [p, -p]
    .filter((r) => r !== 0 && (b === 0 || r * r >= b))
    .map((r) => curvatureFromRoot(r, rate, b))
    .filter((k) => k > 0 && Number.isFinite(k));
  const extra = { contraction: p, curvatureCandidates: candidates };
  if (mid >= 0.97 && last / first > 1e-2) {
    return result(
      'crawling',
      [
        `The gap shrinks only ${((1 - mid) * 100).toFixed(1)}% per step.`,
        'Try doubling the rate, or add momentum 0.9. Stop at the first sign of divergence.',
      ],
      { ...extra, suggestedRate: rate * 2 },
    );
  }
  return result('healthy', ['The loss is falling steadily.'], extra);
}
