import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useRouteError } from 'react-router';

const LINKS = [
  ['/', 'Play'],
  ['/map', 'Map'],
  ['/train', 'Train'],
  ['/diagnose', 'Diagnose'],
  ['/smooth', 'Smooth'],
] as const;

export function RootLayout() {
  const { pathname } = useLocation();
  useEffect(() => {
    const label = LINKS.find(([to]) => to === pathname)?.[1] ?? 'Not found';
    document.title = `${label} · DivergeLab`;
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="mx-auto max-w-7xl px-4 pb-12">
      <a href="#main" className="bg-step text-ink sr-only rounded px-3 py-2 focus:not-sr-only focus:absolute">
        Skip to content
      </a>
      <nav aria-label="Main" className="border-line mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-b py-3">
        <span className="text-step font-mono text-lg font-bold">DivergeLab</span>
        <ul className="flex flex-wrap gap-0.5 sm:gap-1">
          {LINKS.map(([to, label]) => (
            <li key={to}>
              <NavLink
                to={to}
                end
                className={({ isActive }) =>
                  `block rounded-lg px-2 py-2 text-sm sm:px-3 font-semibold ${isActive ? 'bg-panel text-step' : 'text-muted'}`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main">
        <Outlet />
      </main>
      <footer className="text-muted border-line mt-8 border-t pt-3 text-xs">
        Predictions are exact for quadratic losses only. For real neural networks they are local estimates.
      </footer>
    </div>
  );
}

export function RouteError() {
  const error = useRouteError();
  return (
    <div role="alert" className="p-6">
      <h1 className="text-2xl font-bold">Something broke</h1>
      <p className="text-muted my-2">{error instanceof Error ? error.message : 'Unknown error.'}</p>
      <a className="btn" href="/">
        Reload the app
      </a>
    </div>
  );
}
