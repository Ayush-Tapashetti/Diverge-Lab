import type { RouteObject } from 'react-router';
import { RootLayout, RouteError } from './layouts/RootLayout';
import { DiagnosePage } from './pages/DiagnosePage';
import { MapPage } from './pages/MapPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { SmoothPage } from './pages/SmoothPage';
import { TrainPage } from './pages/TrainPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, Component: PlaygroundPage },
      { path: 'map', Component: MapPage },
      { path: 'train', Component: TrainPage },
      { path: 'diagnose', Component: DiagnosePage },
      { path: 'smooth', Component: SmoothPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
