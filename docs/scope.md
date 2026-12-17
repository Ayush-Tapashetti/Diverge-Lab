# Scope

## Features
| Feature | What it does | Done when |
|---|---|---|
| Optimiser playground | Drag a start point on a 2D loss surface; see gradient descent or momentum steps over the smooth ODE path, integrated with Euler, Heun or RK4. | On f = 0.5(x^2 + 10y^2) with no momentum, rate 0.19 converges and 0.21 diverges (limit 0.2). |
| Stability map | A learning-rate by momentum chart showing monotone, oscillating and diverging regions for the current curvatures; click a point to apply it. | Every sampled cell's verdict agrees with simulating the recurrence, away from region boundaries. |
| Predict, then train | Train linear regression, logistic regression or a tiny neural net in the browser; the app measures sharpness, predicts the largest safe rate, then trains and compares. | For linear regression the observed divergence threshold is within 2% of 2(1+b)/sharpness. |
| Diagnose my loss curve | Paste loss values plus rate and momentum; get a verdict, the implied curvature where it can be identified, and suggested values. | A synthetic diverging curve recovers the curvature within 5%; a noisy curve returns inconclusive. |
| Smooth the landscape (heat equation) | Run the 1D heat equation on a bumpy loss curve and watch small local minima melt away, so descent reaches a better one. | The finite-difference result matches Gaussian convolution in the interior within 1%; a grid ratio above 0.5 is rejected. |

## Later
- Derivation panel: Shows the recurrence and the matching mass-spring-damper equation with your numbers
- Share a run by URL: State encoded in the link
- Saddle points and non-convex presets: Extra surfaces for the playground
- Adam and schedules: No clean closed-form stability rule; needs its own design
## Where the differential equations show up (EBS105)
| Module | Where it shows up |
|---|---|
| 1: first-order ODEs | Gradient flow and its exact exponential solution (playground, diagnosis) |
| 2: second-order ODEs | Momentum as a damped spring; damping ratio (playground, stability map) |
| 3: series | Only as background: the second-order Taylor expansion that makes a loss locally quadratic |
| 4: PDEs | Heat equation smoothing (Smooth page). Wave and Laplace equations are not used |
| 5: numerical methods | Gradient descent as Euler's method; Heun and RK4 comparison (playground) |
## What makes it different
| Name | Why it matters here | How it is demonstrated |
|---|---|---|
| Predict before you run | Turns theory into a falsifiable claim about a real model | Predicted and observed thresholds side by side on the Train page, plus a test |
| Where the ODE lies | The smooth equation is always stable but the discrete steps are not; showing the gap explains divergence | ODE path and discrete steps overlaid in the playground |
| Verified maths | Stability claims need proof | Test suite comparing each closed form with simulation |
## Left out
- Logins: no identity needed (single user, nothing private)
- Search optimisation: not meant to be found through search
- AI chat tutor: a wrong explanation is worse than none; needs keys and a server
- Upload your own PyTorch model: needs a backend and compute
- Power-series solver page: no honest link to the problem
- Saved history and accounts: not needed for the core journey
## Prior work
Interactive momentum explainers already exist (for example Goh, "Why Momentum Really Works", Distill 2017).
What this adds: prediction checked against models you train, and diagnosis of your own loss curve.
