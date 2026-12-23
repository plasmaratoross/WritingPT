import { useId, useState, type FormEvent } from 'react';
import {
  validateTimerMinutes,
  type TimerChoice,
} from '../../domain/attempts';
import type { AttemptMode } from '../../domain/models';
import { WRITING_TYPE_IDS } from '../../domain/presets';

export interface AttemptOptions {
  mode: AttemptMode;
  timer: TimerChoice;
  minutes: number;
}

export interface AttemptOptionsMeta {
  typeId: string;
  typeName: string;
  defaultMinutes: number;
}

interface AttemptOptionsFormProps {
  meta: AttemptOptionsMeta;
  submitLabel: string;
  submittingLabel: string;
  initialMode?: AttemptMode;
  initialTimer?: TimerChoice;
  onSubmit: (options: AttemptOptions) => Promise<void>;
  onCancel: () => void;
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

/** Shared mode / timer / minutes chooser for new attempts and rewrites. */
export function AttemptOptionsForm({
  meta,
  submitLabel,
  submittingLabel,
  initialMode = 'practice',
  initialTimer = 'countdown',
  onSubmit,
  onCancel,
}: AttemptOptionsFormProps) {
  const id = useId();
  const [mode, setMode] = useState<AttemptMode>(initialMode);
  const [timer, setTimer] = useState<TimerChoice>(initialTimer);
  const [minutesInput, setMinutesInput] = useState(String(meta.defaultMinutes));
  const [minutesError, setMinutesError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const minutesId = `${id}-minutes`;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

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
    setSubmitting(true);
    try {
      await onSubmit({ mode, timer, minutes });
    } catch (error) {
      setSubmitting(false);
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not start the attempt. Please try again.',
      );
    }
  };

  return (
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
              className={mode === option.value ? 'choice choice--selected' : 'choice'}
            >
              <input
                type="radio"
                name={`${id}-mode`}
                value={option.value}
                checked={mode === option.value}
                onChange={() => setMode(option.value)}
                autoFocus={option.value === initialMode}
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
              className={timer === option.value ? 'choice choice--selected' : 'choice'}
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
                autoFocus={option.value === initialTimer && initialMode !== 'practice'}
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
            {meta.typeId === WRITING_TYPE_IDS.freeWriting
              ? 'Free writing: choose your own time for this attempt.'
              : `Default for ${meta.typeName}: ${meta.defaultMinutes} minutes. You can change it for this attempt.`}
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
        <button type="submit" className="button button--primary" disabled={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
