import { useId } from 'react';
import { createAttempt } from '../../data';
import { buildAttemptStart } from '../../domain/attempts';
import type { Question, WritingType } from '../../domain/models';
import { AttemptOptionsForm, type AttemptOptions } from './AttemptOptionsForm';

interface StartAttemptPanelProps {
  question: Question;
  type: WritingType | undefined;
  onCancel: () => void;
  onStarted: (attemptId: string) => void;
}

export function StartAttemptPanel({
  question,
  type,
  onCancel,
  onStarted,
}: StartAttemptPanelProps) {
  const headingId = useId();

  const handleSubmit = async (options: AttemptOptions) => {
    if (!type) {
      return;
    }
    const start = buildAttemptStart({
      question,
      type,
      mode: options.mode,
      timer: options.timer,
      minutes: options.minutes,
      now: Date.now(),
    });
    const attempt = await createAttempt(start);
    onStarted(attempt.id);
  };

  return (
    <section className="card panel start-panel" aria-labelledby={headingId}>
      <div className="panel__header">
        <p className="eyebrow">New attempt</p>
        <h2 id={headingId}>Start writing</h2>
        <p className="muted-text">{question.title}</p>
      </div>

      {!type ? (
        <div className="form">
          <p className="form-error" role="alert">
            This question&apos;s writing type is missing. Edit the question and
            choose another type.
          </p>
          <div className="form-actions">
            <button type="button" className="button button--secondary" onClick={onCancel}>
              Close
            </button>
          </div>
        </div>
      ) : (
        <AttemptOptionsForm
          meta={{
            typeId: type.id,
            typeName: type.name,
            defaultMinutes: type.defaultMinutes,
          }}
          submitLabel="Start writing"
          submittingLabel="Starting…"
          onSubmit={handleSubmit}
          onCancel={onCancel}
        />
      )}
    </section>
  );
}
