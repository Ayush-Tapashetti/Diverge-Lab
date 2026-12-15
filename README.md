# DivergeLab

Find out why a training run diverged, oscillated or crawled, by treating the optimiser as a differential equation.

![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)
![Node 22.22 or newer](https://img.shields.io/badge/node-%3E%3D22.22.0-brightgreen?style=flat-square)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square)
![Runs in the browser](https://img.shields.io/badge/backend-none-22d3ee?style=flat-square)

![The playground: cyan gradient descent steps zig-zag around the smooth white ODE path on a loss surface](docs/playground.png)

## Table of Contents

<!-- toc:start -->
- [Features](#features)
- [Quickstart](#quickstart)
- [Usage](#usage)
- [How it works](#how-it-works)
- [How far to trust it](#how-far-to-trust-it)
- [Configuration](#configuration)
- [Development](#development)
- [Roadmap](#roadmap)
- [Documents](#documents)
- [Contributing](#contributing)
- [License](#license)
<!-- toc:end -->

## Features

| Page | What you can do |
|---|---|
| **Play** | Drag a start point and compare gradient descent or momentum steps with the ODE they approximate |
| **Map** | See which learning rate and momentum pairs settle, oscillate or diverge |
| **Train** | Predict the largest safe rate for a small model, then train it and check |
| **Diagnose** | Paste a loss curve for a likely cause and a suggested rate |
| **Smooth** | Run the heat equation on a bumpy loss and watch small dips melt |

Everything runs in your browser. There is no account or server, and pasted data is never sent anywhere.

## Quickstart

Needs Node 22.22 or newer. From the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). The playground is already running: drag the white dot.

> [!NOTE]
> A Docker setup is included (`docker compose up --build`, then port 8080), but the image has not been built yet.

## Usage

Try these in order:

1. On **Play**, press **Diverge**. The cyan steps fly off while the white curve still settles.
2. Press **Use the best settings** and see the same start point converge.
3. On **Train**, press **Find the real limit** and compare it with the prediction.
4. On **Diagnose**, press **Blowing up** to see the curvature recovered from the loss values alone.

## How it works

Gradient descent is Euler's method applied to `x' = -grad L`. In a direction with curvature `k` and learning rate `a`,
the steps settle only when `a·k < 2`. With momentum `b` the system behaves like a damped spring and settles when
`a·k < 2(1+b)`.

```mermaid
flowchart LR
  A["Loss, model or pasted curve"] --> B["Estimate curvature"]
  B --> C["Apply stability rule"]
  C --> D["Verdict and safer settings"]
  D --> E["Re-run and compare"]
```

The derivations are in [the maths notes](docs/maths.md), and the code structure in [architecture](docs/architecture.md).

## How far to trust it

The limit is exact for quadratic losses. On the built-in models, without momentum:

| Model | Predicted limit | Observed limit |
|---|---|---|
| Linear regression | 0.507 | 0.508 |
| Logistic regression | 14.7 | 56 |
| Small neural net | 3.84 | 38.7 |

> [!IMPORTANT]
> For the last two, the prediction is only a cautious first estimate. The diagnosis has been tested on synthetic
> curves, not on real training logs. See [verification](docs/verification.md).

## Configuration

Only needed for Docker. Copy `.env.example` to `.env` to change them.

| Variable | Default | Purpose |
|---|---|---|
| `FRONTEND_PORT` | `8080` | Host port |
| `IMAGE_TAG` | `latest` | Image tag to build or roll back to |

## Development

Run these in `frontend/`:

| Command | Does |
|---|---|
| `npm test` | Unit and page tests |
| `npm run lint` | ESLint, including accessibility rules |
| `npm run typecheck` | TypeScript in strict mode |
| `npm run build` | Production build |

## Roadmap

- [ ] Panel that shows the derivation with your numbers
- [ ] Share a run by URL
- [ ] Saddle points and non-convex surfaces
- [ ] Adam and learning-rate schedules

## Documents

[Problem](docs/problem.md) · [Scope](docs/scope.md) · [Design](docs/design.md) ·
[Rollback](docs/runbooks/rollback.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
