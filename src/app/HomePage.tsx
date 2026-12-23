import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAttempts } from '../data';
import type { Attempt } from '../domain/models';
import { formatDateTime } from '../ui/format';
import { usePageTitle } from './usePageTitle';

type DraftsState =
  | { state: 'loading' }
  | { state: 'ready'; drafts: Attempt[] }
  | { state: 'error'; message: string };

export function HomePage() {
  usePageTitle(null);

  const [drafts, setDrafts] = useState<DraftsState>({ state: 'loading' });
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const attempts = await listAttempts();
        if (cancelled) {
          return;
        }
        setDrafts({
          state: 'ready',
          drafts: attempts.filter((attempt) => attempt.status === 'draft'),
        });
      } catch (error) {
        if (cancelled) {
          return;
        }
        setDrafts({
          state: 'error',
          message:
            error instanceof Error ? error.message : 'Could not load your drafts.',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [retryToken]);

  const handleRetry = () => {
    setDrafts({ state: 'loading' });
    setRetryToken((token) => token + 1);
  };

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

      <div className="home-sections">
        <section className="card home-quick" aria-labelledby="quick-start-heading">
          <div>
            <h2 id="quick-start-heading">Quick start</h2>
            <p className="muted-text">
              Choose a question from your bank, then pick practice or exam mode
              and a timer before you begin.
            </p>
          </div>
          <Link className="button button--primary" to="/questions">
            Go to question bank
          </Link>
        </section>

        <section className="home-section" aria-labelledby="drafts-heading">
          <h2 id="drafts-heading">Continue a draft</h2>

          {drafts.state === 'loading' && (
            <p className="empty-state" role="status">
              Checking for drafts…
            </p>
          )}

          {drafts.state === 'error' && (
            <div className="error-panel" role="alert">
              <h3>Could not load your drafts</h3>
              <p>{drafts.message}</p>
              <div>
                <button
                  type="button"
                  className="button button--primary"
                  onClick={handleRetry}
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {drafts.state === 'ready' && drafts.drafts.length === 0 && (
            <div className="empty-state card">
              <h3>No drafts yet</h3>
              <p>
                When you start writing, your draft appears here so you can come
                back to it later.
              </p>
            </div>
          )}

          {drafts.state === 'ready' && drafts.drafts.length > 0 && (
            <ul className="draft-list">
              {drafts.drafts.map((draft) => {
                const unitLabel =
                  draft.typeSnapshot.countUnit === 'words' ? 'words' : 'characters';
                return (
                  <li key={draft.id} className="card draft-card">
                    <div className="draft-card__main">
                      <span className="draft-card__title">
                        {draft.questionSnapshot.title}
                      </span>
                      <div className="draft-card__meta">
                        <span className="badge">{draft.typeSnapshot.name}</span>
                        <span
                          className={
                            draft.mode === 'exam'
                              ? 'badge badge--exam'
                              : 'badge badge--muted'
                          }
                        >
                          {draft.mode === 'exam' ? 'Exam' : 'Practice'}
                        </span>
                        <span className="muted-text">
                          {draft.count} {unitLabel} · Started{' '}
                          {formatDateTime(draft.startedAt)}
                        </span>
                      </div>
                    </div>
                    <Link
                      className="button button--primary button--small"
                      to={`/write/${draft.id}`}
                    >
                      Resume writing
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
