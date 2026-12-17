# Architecture

A static single-page app. There is no backend, database or account.

```mermaid
flowchart LR
  U[User] --> P[React pages]
  P --> S[Zustand store]
  S --> D[Pure maths in src/domain]
  P --> D
  N[nginx] -->|static files| P
```

## Choices
| Choice | Why |
|---|---|
| Everything in the browser | The models are tiny, and no data has to leave the device |
| React, TypeScript, Vite | Interactive pages with one language for maths and UI |
| Zustand | The playground, map and diagnosis share rate and momentum |
| Canvas and SVG charts by hand | Dragging on a contour surface needs custom drawing |
| One nginx container | Nothing else to run |

## Layers
`pages` use the store and `domain`. `domain` imports nothing from React or the DOM.

## Security
No secrets and no third-party calls. Pasted text is size-capped, parsed as numbers and never rendered as HTML.
nginx sends a Content-Security-Policy and asks search engines not to index the site.

## Versions held back
TypeScript stays on 6.0 and ESLint on 9 because the lint plugins did not yet support newer releases (December 2026).
