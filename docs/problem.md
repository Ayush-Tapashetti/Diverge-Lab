# Problem

A CS/AI student training models needs to know why a run diverged, oscillated or crawled, because learning-rate and momentum tuning by trial and error wastes time and compute, so the app models the optimiser as a differential equation and produces a diagnosis with safe hyperparameters.
## How someone uses it
1. Pick a case: a preset landscape, a small model trained in the browser, or a pasted loss curve.
2. Set learning rate and momentum and watch the predicted behaviour next to the observed run.
3. Read the verdict (cause, stability limit, suggested values) and apply it to re-run.
## Who it is for
- CS/AI student training small models; a loss curve just blew up or will not go down.
- Evaluator watching a demo; knows differential equations.
- Designed for a laptop, usable on a phone
## No AI model inside
Every result is computed with ordinary maths, so the same input always gives the same answer.

## Constraints
- Must: Runs fully in the browser; no server, no account, no data leaves the device
- Must: Every stability claim is backed by a test against a closed form or a simulation
- Must: Free and open-source dependencies only
- Should: A slider change redraws within 100 ms on a student laptop
- Should: Usable on a phone, designed for a laptop
## Assumptions

- Purpose: portfolio project that can also be presented as an EBS105 'application of differential equations'.
- Runs fully in the browser in TypeScript.
- Laptop-first, usable on a phone.
- Models are deliberately tiny; the app explains training dynamics, it does not train production models.
- The loss-curve diagnosis assumes a smooth or full-batch curve; noisy minibatch curves are reported as inconclusive.
- No AI model inside the app: every output is maths. It is 'AI-oriented' because of what it analyses.
