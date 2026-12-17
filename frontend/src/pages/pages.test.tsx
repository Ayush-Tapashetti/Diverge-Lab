// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../routes';

const open = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
window.scrollTo = vi.fn();
HTMLCanvasElement.prototype.getContext = () => null;
afterEach(cleanup);

describe('pages', () => {
  it.each([
    ['/', 'Why did my training diverge?'],
    ['/map', 'Stability map'],
    ['/train', 'Predict, then train'],
    ['/diagnose', 'Diagnose my loss curve'],
    ['/smooth', 'Melt the bumps'],
    ['/nope', 'That page diverged'],
  ])('%s renders exactly one h1', async (path, title) => {
    open(path);
    await screen.findByRole('heading', { level: 1, name: title });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('preset changes the verdict', async () => {
    open('/');
    fireEvent.click(await screen.findByRole('button', { name: 'Diverge' }));
    expect(screen.getByRole('status').textContent).toBe('Diverges');
    fireEvent.click(screen.getByRole('button', { name: 'Calm' }));
    expect(screen.getByRole('status').textContent).toBe('Settles smoothly');
  });

  it('diagnoses an example and reports bad input', async () => {
    open('/diagnose');
    fireEvent.click(await screen.findByRole('button', { name: 'Blowing up' }));
    expect(screen.getByRole('status').textContent).toBe('Diverging');
    fireEvent.click(screen.getByRole('button', { name: 'Noisy' }));
    expect(screen.getByRole('status').textContent).toBe('Cannot tell');
    fireEvent.change(screen.getByLabelText('Loss values'), { target: { value: 'banana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Diagnose' }));
    expect(screen.getByRole('alert').textContent).toContain('banana');
  });
});
