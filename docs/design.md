# Interface design

**Layout:** a large plot with a control panel beside it and verdict tiles.
**First action:** drag on the loss surface.
**Key interaction:** as a student, I drag the start point, raise the learning rate, and see the cyan steps zig-zag then fly off while the white ODE path still settles. That gap is the lesson.
**Feel:** bold and expressive, balanced density, dark.

```
+----------------------------------------------------------+
| DivergeLab   Play  Map  Train  Diagnose  Smooth          |
+---------------------------------------+------------------+
|  headline                             | presets          |
|  [ loss surface: drag start point ]   | rate, momentum   |
|                                       | landscape, solver|
+---------------------------------------+------------------+
|  verdict | per-direction a*k, damping | loss curve       |
+----------------------------------------------------------+
```

| Route | Screen |
|---|---|
| / | Playground |
| /map | Stability map |
| /train | Predict, then train |
| /diagnose | Diagnose my loss curve |
| /smooth | Heat smoothing |

**Links:** the top navigation links all five routes.
**Motion:** subtle. The path replays on load and on Replay; dragging and sliders redraw at once. `prefers-reduced-motion` shows paths complete.
**Colour:** cyan for optimiser steps, green stable, amber oscillating, red diverging. Dark theme, system fonts.
**Accessibility:** every canvas action also has a slider; verdicts are text plus colour.
**Components:** Lucide icons (ISC). Everything else is hand-built.

Initial JavaScript budget: 500 KB gzipped.
