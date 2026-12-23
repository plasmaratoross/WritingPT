import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import { getAttempt } from '../../data';
import type { Attempt } from '../../domain/models';
import { SubmittedAttemptView } from './SubmittedAttemptView';
import { WritingWorkspace } from './WritingWorkspace';

type AttemptLoad =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'error'; message: string }
  | { state: 'ready'; attempt: Attempt };

export function WritePage() {
  usePageTitle('Write');
  const { attemptId } = useParams<'attemptId'>();
  return <AttemptLoader key={attemptId ?? 'missing'} attemptId={attemptId} />;
}

function AttemptLoader({ attemptId }: { attemptId: string | undefined }) {
  const [load, setLoad] = useState<AttemptLoad>({ state: 'loading' });
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!attemptId) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const attempt = await getAttempt(attemptId);
        if (cancelled) {
          return;
        }
        setLoad(attempt ? { state: 'ready', attempt } : { state: 'missing' });
      } catch (error) {
        if (cancelled) {
          return;
        }
        setLoad({
          state: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Could not load this attempt.',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attemptId, retryToken]);

  const handleRetry = () => {
    setLoad({ state: 'loading' });
    setRetryToken((token) => token + 1);
  };

  if (!attemptId || load.state === 'missing') {
    return (
      <section className="empty-state card" aria-labelledby="missing-attempt-heading">
        <p className="eyebrow">Writing workspace</p>
        <h1 id="missing-attempt-heading">Attempt not found</h1>
        <p>
          This attempt does not exist in this browser, or it was removed.
        </p>
        <p>
          <Link className="button button--primary" to="/questions">
            Back to questions
          </Link>
        </p>
      </section>
    );
  }

  if (load.state === 'loading') {
    return (
      <section className="page-intro" aria-labelledby="write-loading-heading">
        <p className="eyebrow">Writing workspace</p>
        <h1 id="write-loading-heading">Loading attempt…</h1>
      </section>
    );
  }

  if (load.state === 'error') {
    return (
      <section className="error-panel" role="alert">
        <h1>Could not load this attempt</h1>
        <p>{load.message}</p>
        <div className="form-actions">
          <button type="button" className="button button--primary" onClick={handleRetry}>
            Try again
          </button>
          <Link className="button button--secondary" to="/questions">
            Back to questions
          </Link>
        </div>
      </section>
    );
  }

  if (load.attempt.status === 'submitted') {
    return <SubmittedAttemptView attempt={load.attempt} />;
  }

  return (
    <WritingWorkspace
      key={load.attempt.id}
      attempt={load.attempt}
      onSubmitted={(submitted) => setLoad({ state: 'ready', attempt: submitted })}
    />
  );
}
