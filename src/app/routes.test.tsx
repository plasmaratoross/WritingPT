import { renderToString } from 'react-dom/server';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { routes } from './routes';

function renderAt(path: string): string {
  function TestHarness() {
    return useRoutes(routes);
  }
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <TestHarness />
    </MemoryRouter>,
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

  it.each([
    ['/history', 'History', 'Phase 4'],
    ['/progress', 'Progress', 'Phase 5'],
    ['/settings', 'Settings', 'Phases 5 and 6'],
  ])('renders %s with an honest upcoming-phase notice', (path, heading, phase) => {
    const html = renderAt(path);
    expect(html).toContain(`<h1 id="page-title">${heading}</h1>`);
    expect(html).toContain(`Planned for ${phase}`);
    expect(html).toContain('This screen is not built yet.');
  });

  it('renders the writing workspace loader for /write/:attemptId', () => {
    const html = renderAt('/write/attempt-abc');
    expect(html).toContain('Writing workspace');
    expect(html).toContain('Loading attempt…');
    expect(html).not.toContain('not built yet');
  });

  it('passes the attempt id to the scoring screen', () => {
    const html = renderAt('/score/attempt-xyz');
    expect(html).toContain('<h1 id="page-title">Self-scoring</h1>');
    expect(html).toContain('attempt-xyz');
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
