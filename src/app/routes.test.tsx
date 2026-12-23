import { renderToString } from 'react-dom/server';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from './ThemeProvider';
import { routes } from './routes';

function renderAt(path: string): string {
  function TestHarness() {
    return useRoutes(routes);
  }
  return renderToString(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <TestHarness />
      </MemoryRouter>
    </ThemeProvider>,
  ).replaceAll('<!-- -->', '');
}

describe('router', () => {
  it('renders the home screen inside the shared layout', () => {
    const html = renderAt('/');
    expect(html).toContain('Practise writing, one attempt at a time.');
    expect(html).toContain('aria-label="Primary"');
    expect(html).not.toContain('not built yet');
  });

  it('renders the question bank screen', () => {
    const html = renderAt('/questions');
    expect(html).toContain('<h1>Questions</h1>');
    expect(html).toContain('New question');
    expect(html).toContain('Loading questions');
    expect(html).not.toContain('not built yet');
  });

  it('renders the history screen loader', () => {
    const html = renderAt('/history');
    expect(html).toContain('<h1>History</h1>');
    expect(html).toContain('Loading attempts…');
    expect(html).not.toContain('not built yet');
  });

  it('renders the progress screen loader', () => {
    const html = renderAt('/progress');
    expect(html).toContain('<h1>Progress</h1>');
    expect(html).toContain('Loading progress…');
    expect(html).not.toContain('not built yet');
  });

  it('renders the settings screen loader (appearance and backup load with the page)', () => {
    const html = renderAt('/settings');
    expect(html).toContain('<h1>Settings</h1>');
    expect(html).toContain('Loading settings…');
    expect(html).not.toContain('not built yet');
  });

  it('every outline screen is built (no upcoming-phase notices remain)', () => {
    for (const path of [
      '/',
      '/questions',
      '/history',
      '/progress',
      '/settings',
      '/write/attempt-1',
      '/score/attempt-1',
    ]) {
      expect(renderAt(path)).not.toContain('not built yet');
    }
  });

  it('renders the writing workspace loader for /write/:attemptId', () => {
    const html = renderAt('/write/attempt-abc');
    expect(html).toContain('Writing workspace');
    expect(html).toContain('Loading attempt…');
    expect(html).not.toContain('not built yet');
  });

  it('renders the scoring loader for /score/:attemptId', () => {
    const html = renderAt('/score/attempt-xyz');
    expect(html).toContain('Self-scoring');
    expect(html).toContain('Loading attempt…');
    expect(html).not.toContain('not built yet');
  });

  it('shows a not-found screen for unknown addresses', () => {
    const html = renderAt('/does-not-exist');
    expect(html).toContain('<h1 id="page-title">Page not found</h1>');
    expect(html).toContain('Back to home');
  });

  it('marks the current section in the primary navigation', () => {
    const html = renderAt('/history');
    expect(html).toMatch(/aria-current="page"[^>]*href="\/history"|href="\/history"[^>]*aria-current="page"/);
  });
});
