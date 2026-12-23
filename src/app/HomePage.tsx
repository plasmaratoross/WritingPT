import { usePageTitle } from './usePageTitle';

export function HomePage() {
  usePageTitle(null);

  return (
    <>
      <section className="page-intro">
        <p className="eyebrow">Local-first writing practice</p>
        <h1>Practise writing, one attempt at a time.</h1>
        <p className="lead">
          Pick a question, write against a timer, score yourself against a
          rubric, and follow your progress. Everything stays in this browser.
        </p>
      </section>

      <div className="card-grid">
        <section className="card" aria-labelledby="ready-heading">
          <h2 id="ready-heading">Ready in this build</h2>
          <ul className="check-list">
            <li>Navigation between all planned screens</li>
            <li>Light, dark or system theme, remembered on this device</li>
          </ul>
        </section>
        <section className="card" aria-labelledby="next-heading">
          <h2 id="next-heading">Coming next</h2>
          <ol className="steps-list">
            <li>Writing types, rubrics and local database</li>
            <li>Question bank with optional images</li>
            <li>Editor, timer and autosave</li>
            <li>Self-scoring and attempt history</li>
            <li>Progress charts and backup</li>
          </ol>
        </section>
      </div>
    </>
  );
}
