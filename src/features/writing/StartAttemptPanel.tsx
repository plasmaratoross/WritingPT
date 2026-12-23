import { useId, useState, type FormEvent } from 'react';
import { createAttempt } from '../../data';
import {
  buildAttemptStart,
  validateTimerMinutes,
  type TimerChoice,
} from '../../domain/attempts';
import type { AttemptMode, Question, WritingType } from '../../domain/models';
import { WRITING_TYPE_IDS } from '../../domain/presets';

interface StartAttemptPanelProps {
  question: Question;
  type: WritingType | undefined;
  onCancel: () => void;
  onStarted: (attemptId: string) => void;
}

const MODE_OPTIONS: ReadonlyArray<{
  value: AttemptMode;
  title: string;
  hint: string;
}> = [
  {
    value: 'practice',
    title: 'Practice',
    hint: 'Pause any time; spellcheck stays on.',
  },
  {
    value: 'exam',
    title: 'Exam',
    hint: 'No pause and no spellcheck; locks when time runs out.',
  },
];

const TIMER_OPTIONS: ReadonlyArray<{
  value: TimerChoice;
  title: string;
  hint: string;
}> = [
  { value: 'countdown', title: 'Countdown', hint: 'Write against a time limit.' },
  { value: 'count-up', title: 'Count up', hint: 'No time limit; tracks time used.' },
];

export function StartAttemptPanel({
  question,
  type,
  onCancel,
  onStarted,
}: StartAttemptPanelProps) {
  const id = useId();
  const [mode, setMode] = useState<AttemptMode>('practice');
  const [timer, setTimer] = useState<TimerChoice>('countdown');
  const [minutesInput, setMinutesInput] = useState(
    String(type?.defaultMinutes ?? 30),
  );
  const [minutesError, setMinutesError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!type) {
      return;
    }

    let minutes = 0;
    if (timer === 'countdown') {
      minutes = Number(minutesInput);
      const problem = validateTimerMinutes(minutes);
      if (problem !== null) {
        setMinutesError(problem);
        return;
      }
    }

    setMinutesError(null);
    setFormError(null);
    setStarting(true);
    try {
      const start = buildAttemptStart({
        question,
        type,
        mode,
        timer,
        minutes,
        now: Date.now(),
      });
      const attempt = await createAttempt(start);
      onStarted(attempt.id);
    } catch (error) {
      setStarting(false);
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not start the attempt. Please try again.',
      );
    }
  };

  const headingId = `${id}-heading`;
  const minutesId = `${id}-minutes`;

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
        <form className="form" onSubmit={(event) => void handleSubmit(event)} noValidate>
          {formError !== null && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}

          <fieldset className="choice-group">
            <legend>Mode</legend>
            <div className="choice-grid">
              {MODE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={
                    mode === option.value ? 'choice choice--selected' : 'choice'
                  }
                >
                  <input
                    type="radio"
                    name={`${id}-mode`}
                    value={option.value}
                    checked={mode === option.value}
                    onChange={() => setMode(option.value)}
                    autoFocus={option.value === 'practice'}
                  />
                  <span className="choice__body">
                    <span className="choice__title">{option.title}</span>
                    <span className="choice__hint">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="choice-group">
            <legend>Timer</legend>
            <div className="choice-grid">
              {TIMER_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={
                    timer === option.value ? 'choice choice--selected' : 'choice'
                  }
                >
                  <input
                    type="radio"
                    name={`${id}-timer`}
                    value={option.value}
                    checked={timer === option.value}
                    onChange={() => {
                      setTimer(option.value);
                      setMinutesError(null);
                    }}
                  />
                  <span className="choice__body">
                    <span className="choice__title">{option.title}</span>
                    <span className="choice__hint">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {timer === 'countdown' && (
            <div className="field field--minutes">
              <label htmlFor={minutesId}>Minutes</label>
              <input
                id={minutesId}
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                step={1}
                value={minutesInput}
                onChange={(event) => {
                  setMinutesInput(event.target.value);
                  setMinutesError(null);
                }}
                aria-invalid={minutesError ? true : undefined}
                aria-describedby={`${minutesId}-help${minutesError ? ` ${minutesId}-error` : ''}`}
              />
              {minutesError !== null && (
                <p className="field-error" id={`${minutesId}-error`} role="alert">
                  {minutesError}
                </p>
              )}
              <p className="field-help" id={`${minutesId}-help`}>
                {type.id === WRITING_TYPE_IDS.freeWriting
                  ? 'Free writing: choose your own time for this attempt.'
                  : `Default for ${type.name}: ${type.defaultMinutes} minutes. You can change it for this attempt.`}
              </p>
            </div>
          )}

          <p className="field-help">
            {timer === 'count-up'
              ? 'Count up has no time limit. '
              : mode === 'exam'
                ? 'At zero your text is saved and locked. '
                : 'At zero the timer shows overtime and you can keep writing. '}
            {mode === 'exam'
              ? 'Exam mode cannot be paused and spellcheck is off.'
              : 'Practice mode can be paused and keeps spellcheck on.'}
          </p>

          <div className="form-actions">
            <button type="submit" className="button button--primary" disabled={starting}>
              {starting ? 'Starting…' : 'Start writing'}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={onCancel}
              disabled={starting}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
