import { Link } from 'react-router-dom';
import type { Attempt } from '../../domain/models';
import { formatDateTime } from '../../ui/format';
import { QuestionSnapshotPanel } from './QuestionSnapshotPanel';

interface SubmittedAttemptViewProps {
  attempt: Attempt;
}

/** Read-only view of a submitted attempt; the text can never be edited again. */
export function SubmittedAttemptView({ attempt }: SubmittedAttemptViewProps) {
  const submittedLabel =
    attempt.submittedAt !== undefined
      ? formatDateTime(attempt.submittedAt)
      : null;

  return (
    <div className="write-page">
      <section
        className="write-topbar write-topbar--static"
        aria-label="Attempt status"
      >
        <span className="badge badge--success">Submitted</span>
        <span className="muted-text">
          {submittedLabel !== null
            ? `Saved and locked on ${submittedLabel}`
            : 'Text locked'}
        </span>
        <div className="write-topbar__actions">
          <Link
            className="button button--primary button--small"
            to={`/score/${attempt.id}`}
          >
            Score this attempt
          </Link>
          <Link className="button button--secondary button--small" to="/questions">
            Back to questions
          </Link>
        </div>
      </section>

      <div className="write-layout">
        <div className="write-sidebar">
          <QuestionSnapshotPanel
            snapshot={attempt.questionSnapshot}
            typeName={attempt.typeSnapshot.name}
            mode={attempt.mode}
          />

          <aside className="card write-notes" aria-labelledby="submitted-notes-heading">
            <div className="write-notes__header">
              <h2 id="submitted-notes-heading">Outline and notes</h2>
              <span className="muted-text">Not counted</span>
            </div>
            {attempt.notes.trim() === '' ? (
              <p className="muted-text">No notes were saved.</p>
            ) : (
              <div className="submitted-notes" tabIndex={0} aria-label="Submitted notes">
                {attempt.notes}
              </div>
            )}
          </aside>
        </div>

        <section
          className="card write-editor write-editor--submitted"
          aria-labelledby="submitted-heading"
        >
          <div className="write-editor__header">
            <h2 id="submitted-heading">Submitted answer</h2>
            <p className="mode-note">
              Submitted text is locked. To write again, start a new attempt
              from the question.
            </p>
          </div>
          {attempt.text.trim() === '' ? (
            <p className="muted-text">No text was written.</p>
          ) : (
            <div className="submitted-text" tabIndex={0} aria-label="Submitted text">
              {attempt.text}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
