# Maths and data model
Nothing is stored. The types below describe the ideas in the code; the exact shapes are in `frontend/src/domain`.

## The maths
Near a point, a loss is approximately L = 0.5 x^T H x (second-order Taylor). Each eigendirection with curvature k evolves on its own.

| Idea | Continuous (ODE) | Discrete (what the computer does) |
|---|---|---|
| Gradient descent | x' = -k x, so x = x0 e^(-kt), always decays | x_(n+1) = (1 - a k) x_n (Euler with h = a) |
| Stability | always stable for k > 0 | stable only if 0 < a k < 2 |
| Momentum b | x'' + ((1-b)/sqrt(a)) x' + k x = 0, time step sqrt(a) | x_(n+1) = (1+b-ak) x_n - b x_(n-1) |
| Stability | stable for b < 1 | stable only if b < 1 and 0 < ak < 2(1+b) |
| Oscillation | damping ratio z = (1-b)/(2 sqrt(ak)) < 1 | complex roots when (1-sqrt(b))^2 < ak < (1+sqrt(b))^2, radius sqrt(b) |

- a = learning rate. Momentum is the heavy-ball form v = b v + g; theta = theta - a v.
- Without momentum the sign of x flips when 1 < ak < 2.
- With momentum, negative real roots (ak > (1+sqrt(b))^2) also flip the sign each step; positive real roots (ak < (1-sqrt(b))^2) are monotone in the long run.
- Best constant values for curvatures in [m, M]: a = 4/(sqrt(M)+sqrt(m))^2, b = ((sqrt(k)-1)/(sqrt(k)+1))^2 with k = M/m. Without momentum: a = 2/(M+m).
- Heun on gradient flow is stable for hk <= 2; RK4 for hk <= about 2.785 but costs 4 gradients per step, so it is less efficient per gradient than Euler. The app says so.
- Diagnosis: if a curve diverges with per-step ratio p = sqrt((L_(n+1)-floor)/(L_n-floor)) > 1, the dominant root is negative and ak = (1+p)(p+b)/p, so k is identified. If it converges, loss alone cannot fix the sign, so both candidate curvatures are reported.
- Heat smoothing: u_t = u_xx, explicit scheme u_i + r(u_(i+1) - 2u_i + u_(i-1)), stable for r <= 0.5, zero-flux ends. On an infinite line this equals Gaussian blur with variance 2t.
- These rules are exact for quadratics only. For logistic regression and neural nets curvature changes during training, so predictions are local. Full-batch neural-net training is known to hover near a k = 2 ("edge of stability", Cohen et al., ICLR 2021); the Train page must label this, not hide it. Observed in this app: the tiny net does not sit on that edge; above the predicted limit it jumps to flatter regions and survives rates up to about 10x the first prediction.

## Functions
All pure: no DOM, clock or unseeded randomness.
- `stepOptimiser` (errors: InvalidConfig)
- `integrateGradientFlow` (errors: InvalidConfig)
- `classifyStability` (errors: InvalidConfig)
- `optimalHyperparameters` (errors: NonPositiveCurvature)
- `estimateSharpness` (errors: NonFiniteGradient)
- `trainStep` (errors: ShapeMismatch)
- `diagnoseCurve` (errors: CurveTooShort, NonFiniteValue)
- `heatStep` (errors: UnstableGridRatio)
- `transition` (errors: IllegalTransition)

Edge cases: a k <= 0 is reported as diverging or neutral, never "stable"; boundary values (ak exactly 2) are not stable; estimateSharpness uses a shifted second pass so a large negative eigenvalue is not mistaken for sharpness.
