# Verification (13 December 2026)

## Tests
| Claim | Proven by | Status |
|---|---|---|
| Playground: rate 0.19 converges, 0.21 diverges | domain.test.ts, pages.test.tsx | pass |
| Stability map: verdicts agree with simulating the recurrence | domain.test.ts (600 random cases) | pass |
| Predict and train: linear-regression limit within 2% of prediction | domain.test.ts (momentum 0, 0.5, 0.9) | pass |
| Diagnosis: curvature recovered within 5%; noise is inconclusive | domain.test.ts (200 noisy seeds, under 10% misread) | pass |
| Heat smoothing: matches Gaussian blur; ratio above 0.5 rejected | domain.test.ts | pass |
| Linear-model prediction matches training | domain.test.ts, browser run | pass for linear only |
| The ODE settles while the discrete steps diverge | domain.test.ts | pass |
| Closed forms agree with simulation | domain.test.ts | pass |

## Predicted vs observed limit (browser run, no momentum)
| Model | Predicted | Observed | Ratio |
|---|---|---|---|
| Linear regression | 0.507 | 0.508 | 1.0 |
| Logistic regression | 14.7 | 56 | 3.8 |
| Neural net | 3.84 | 38.7 | 10.1 |

The prediction is accurate only for the quadratic case. For the others it is a conservative first estimate.

## Browser checks (Chromium, production build behind nginx 1.24, 1366px and 360px)
Passed: six routes with one h1 and no sideways scroll, no console errors or CSP violations, zero measured layout shift,
dragging the surface, hostile text, 100,000 pasted values, empty input. The browser script is not part of this repository.

## Not verified
- Docker image build and `scripts/verify-docker.sh`: the image registry could not be reached where the app was built. Image tags are unchecked.
- Real phones, Safari and Firefox.
- Screen reader use and an axe-core audit.
- The diagnosis on a real training log: it was tested on synthetic curves only.
