import { useEffect, useRef, useState } from 'react';
import type { Question } from '../../domain/models';
import { BlobImage } from '../../ui/BlobImage';
import { formatDate } from '../../ui/format';

interface QuestionCardProps {
  question: Question;
  typeName: string;
  onStart: (question: Question) => void;
  onEdit: (question: Question) => void;
  onDelete: (question: Question) => Promise<void>;
}

export function QuestionCard({
  question,
  typeName,
  onStart,
  onEdit,
  onDelete,
}: QuestionCardProps) {
  const titleId = `question-title-${question.id}`;
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const wasConfirmingRef = useRef(false);

  useEffect(() => {
    if (confirming) {
      confirmButtonRef.current?.focus();
    } else if (wasConfirmingRef.current) {
      deleteButtonRef.current?.focus();
    }
    wasConfirmingRef.current = confirming;
  }, [confirming]);

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(question);
    } catch (error) {
      setDeleting(false);
      setDeleteError(
        error instanceof Error
          ? error.message
          : 'Could not delete the question. Please try again.',
      );
    }
  };

  return (
    <article
      className={
        question.imageBlob === undefined
          ? 'card question-card'
          : 'card question-card question-card--with-image'
      }
      aria-labelledby={titleId}
    >
      {question.imageBlob !== undefined && (
        <div className="question-card__media">
          <BlobImage
            blob={question.imageBlob}
            alt={`Image for ${question.title}`}
            className="question-card__image"
          />
        </div>
      )}

      <div className="question-card__body">
        <div className="question-card__meta">
          <span className="badge">{typeName}</span>
          <span className="muted-text">Updated {formatDate(question.updatedAt)}</span>
        </div>

        <h2 id={titleId} className="question-card__title">
          {question.title}
        </h2>
        <p className="question-card__prompt">{question.prompt}</p>

        {question.tags.length > 0 && (
          <ul className="tag-list" aria-label="Tags">
            {question.tags.map((tag) => (
              <li key={tag} className="tag">
                {tag}
              </li>
            ))}
          </ul>
        )}

        {deleteError !== null && (
          <p className="form-error" role="alert">
            {deleteError}
          </p>
        )}

        {confirming ? (
          <div className="confirm-panel" role="group" aria-label="Confirm delete">
            <p>
              Delete this question? Attempts already written keep their own copy.
            </p>
            <div className="confirm-panel__actions">
              <button
                ref={confirmButtonRef}
                type="button"
                className="button button--danger"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
              >
                {deleting ? 'Deleting…' : 'Delete question'}
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => {
                  setConfirming(false);
                  setDeleteError(null);
                }}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="question-card__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => onStart(question)}
            >
              Start writing
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => onEdit(question)}
            >
              Edit
            </button>
            <button
              ref={deleteButtonRef}
              type="button"
              className="button button--ghost button--ghost-danger"
              onClick={() => setConfirming(true)}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
