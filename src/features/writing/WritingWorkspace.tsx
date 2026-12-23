import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { submitAttempt, updateDraft } from '../../data';
import { countText, isBelowMinimum } from '../../domain/count';
import type { Attempt } from '../../domain/models';
import {
  formatClock,
  getTimerStatus,
  pauseTimer,
  resumeTimer,
  type TimerState,
} from '../../domain/timer';
import { QuestionSnapshotPanel } from './QuestionSnapshotPanel';

const TIMER_TICK_MS = 250;
const AUTOSAVE_INTERVAL_MS = 750;

interface DraftSnapshot {
  text: string;
  notes: string;
  count: number;
}

type SaveState = 'saved' | 'saving' | 'error';

interface WritingWorkspaceProps {
  attempt: Attempt;
  onSubmitted: (attempt: Attempt) => void;
}

function sameDraft(a: DraftSnapshot, b: DraftSnapshot): boolean {
  return a.text === b.text && a.notes === b.notes && a.count === b.count;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message !== ''
    ? error.message
    : fallback;
}

export function WritingWorkspace({
  attempt,
  onSubmitted,
}: WritingWorkspaceProps) {
  const unit = attempt.typeSnapshot.countUnit;
  const unitLabel = unit === 'words' ? 'words' : 'characters';
  const minCount = attempt.typeSnapshot.minCount;
  const isPractice = attempt.mode === 'practice';

  const initialDraft = useMemo<DraftSnapshot>(
    () => ({
      text: attempt.text,
      notes: attempt.notes,
      count: countText(attempt.text, attempt.typeSnapshot.countUnit),
    }),
    [attempt.text, attempt.notes, attempt.typeSnapshot.countUnit],
  );

  const [text, setText] = useState(attempt.text);
  const [notes, setNotes] = useState(attempt.notes);
  const [timerState, setTimerState] = useState<TimerState>({
    mode: attempt.mode,
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    pausedAt: attempt.pausedAt,
  });
  const [now, setNow] = useState(() => Date.now());
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const latestRef = useRef<DraftSnapshot>(initialDraft);
  const persistedRef = useRef<DraftSnapshot>(initialDraft);
  const savingRef = useRef(false);
  const lockedRef = useRef(false);
  const submittingRef = useRef(false);

  const count = countText(text, unit);
  const belowMinimum = isBelowMinimum(count, minCount);

  const performSave = useCallback(async () => {
    if (lockedRef.current || savingRef.current) {
      return;
    }
    const snapshot = latestRef.current;
    if (sameDraft(snapshot, persistedRef.current)) {
      setSaveState('saved');
      return;
    }

    savingRef.current = true;
    setSaveState('saving');
    try {
      await updateDraft(attempt.id, {
        text: snapshot.text,
        notes: snapshot.notes,
        count: snapshot.count,
      });
      persistedRef.current = snapshot;
      if (!lockedRef.current) {
        setSaveState(
          sameDraft(latestRef.current, snapshot) ? 'saved' : 'saving',
        );
      }
    } catch (error) {
      // A save that finishes after submission is expected to be rejected.
      if (!lockedRef.current) {
        console.error('Could not autosave the draft.', error);
        setSaveState('error');
      }
    } finally {
      savingRef.current = false;
    }
  }, [attempt.id]);

  // Autosave at least every 750 ms while there are unsaved changes. This
  // bounds typing loss well inside the 2 second requirement even during
  // continuous typing.
  useEffect(() => {
    const id = window.setInterval(() => {
      void performSave();
    }, AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [performSave]);

  // Flush immediately when the tab is hidden or the page is being left.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void performSave();
      }
    };
    const handlePageHide = () => {
      void performSave();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [performSave]);

  // The timer is re-derived from Date.now() on every tick, so sleeping tabs
  // and reloads cannot make it drift.
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, TIMER_TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const submitDraft = useCallback(async () => {
    if (submittingRef.current || lockedRef.current) {
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setActionError(null);
    const submittedAt = Date.now();
    const snapshot = latestRef.current;

    try {
      lockedRef.current = true;
      await updateDraft(attempt.id, {
        text: snapshot.text,
        notes: snapshot.notes,
        count: snapshot.count,
      });
      persistedRef.current = snapshot;
      const submitted = await submitAttempt(attempt.id, submittedAt);
      onSubmitted(submitted);
    } catch (error) {
      lockedRef.current = false;
      submittingRef.current = false;
      setSubmitting(false);
      setActionError(
        errorMessage(error, 'Could not submit the attempt. Please try again.'),
      );
    }
  }, [attempt.id, onSubmitted]);

  const timerStatus = getTimerStatus(timerState, now);

  // Exam mode at zero: save the latest text and lock (submit) automatically.
  useEffect(() => {
    if (!timerStatus.locked) {
      return;
    }
    const id = window.setTimeout(() => {
      void submitDraft();
    }, 0);
    return () => window.clearTimeout(id);
  }, [timerStatus.locked, submitDraft]);

  const applyDraft = (changes: Partial<Pick<DraftSnapshot, 'text' | 'notes'>>) => {
    const nextText = changes.text ?? latestRef.current.text;
    const nextNotes = changes.notes ?? latestRef.current.notes;
    const next: DraftSnapshot = {
      text: nextText,
      notes: nextNotes,
      count: countText(nextText, unit),
    };
    latestRef.current = next;
    if (changes.text !== undefined) {
      setText(nextText);
    }
    if (changes.notes !== undefined) {
      setNotes(nextNotes);
    }
    setSaveState('saving');
  };

  const handlePause = async () => {
    if (!isPractice || submittingRef.current || timerStatus.locked) {
      return;
    }
    const at = Date.now();
    const paused = pauseTimer(timerState, at);
    setActionError(null);
    try {
      await updateDraft(attempt.id, { pausedAt: paused.pausedAt ?? null });
      setTimerState(paused);
      setNow(at);
      void performSave();
    } catch (error) {
      setActionError(
        errorMessage(error, 'Could not pause the timer. Please try again.'),
      );
    }
  };

  const handleResume = async () => {
    if (!isPractice || submittingRef.current) {
      return;
    }
    const at = Date.now();
    const resumed = resumeTimer(timerState, at);
    setActionError(null);
    try {
      await updateDraft(attempt.id, {
        pausedAt: null,
        deadlineAt: resumed.deadlineAt ?? null,
        startedAt: resumed.startedAt,
      });
      setTimerState(resumed);
      setNow(at);
    } catch (error) {
      setActionError(
        errorMessage(error, 'Could not resume the timer. Please try again.'),
      );
    }
  };

  const clockText =
    timerStatus.kind === 'countdown'
      ? timerStatus.isOvertime
        ? `+${formatClock(timerStatus.overtimeMs, 'down')}`
        : formatClock(timerStatus.remainingMs ?? 0, 'up')
      : formatClock(timerStatus.elapsedMs ?? 0, 'down');

  const timerLabel = timerStatus.paused
    ? 'Paused'
    : timerStatus.kind === 'countdown'
      ? timerStatus.isOvertime
        ? 'Overtime'
        : 'Time left'
      : 'Elapsed';

  const warningText =
    timerStatus.warning === 'five-minutes'
      ? '5 minutes left'
      : timerStatus.warning === 'one-minute'
        ? '1 minute left'
        : timerStatus.isOvertime
          ? 'Overtime — keep writing when ready.'
          : '';

  const saveLabel =
    saveState === 'saved'
      ? 'Saved'
      : saveState === 'saving'
        ? 'Saving…'
        : 'Not saved — retrying';

  const readOnly = submitting || timerStatus.locked;
  const countDisplay =
    minCount > 0
      ? `${count} / ${minCount} ${unitLabel}`
      : `${count} ${unitLabel}`;

  return (
    <div className="write-page">
      <section className="write-topbar" aria-label="Timer and progress">
        <span className={isPractice ? 'badge badge--muted' : 'badge badge--exam'}>
          {isPractice ? 'Practice' : 'Exam'}
        </span>

        <div className="write-clock">
          <span className="write-clock__label">{timerLabel}</span>
          <span className="write-clock__value">{clockText}</span>
        </div>

        <span className="write-topbar__warning" role="status">
          {warningText}
        </span>

        <div className="write-count">
          <span className="write-count__value">{countDisplay}</span>
          {belowMinimum ? (
            <span className="write-count__warning">
              Below minimum — you can still submit.
            </span>
          ) : minCount > 0 ? (
            <span className="write-count__ok">Minimum met</span>
          ) : null}
        </div>

        <span
          className={`save-state save-state--${saveState}`}
          role={saveState === 'error' ? 'alert' : undefined}
        >
          {saveLabel}
        </span>

        <div className="write-topbar__actions">
          {isPractice && (
            <button
              type="button"
              className="button button--secondary button--small"
              aria-label={timerStatus.paused ? 'Resume timer' : 'Pause timer'}
              onClick={() =>
                void (timerStatus.paused ? handleResume() : handlePause())
              }
              disabled={submitting || timerStatus.locked}
            >
              {timerStatus.paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => setConfirmingSubmit(true)}
            disabled={submitting || confirmingSubmit}
          >
            {submitting ? 'Submitting…' : 'Submit attempt'}
          </button>
        </div>
      </section>

      {actionError !== null && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {confirmingSubmit && (
        <div
          className="confirm-panel confirm-panel--primary"
          role="group"
          aria-label="Confirm submit"
        >
          <p>
            Submit and lock this attempt? Your text becomes read-only and cannot
            be edited afterwards.
          </p>
          <div className="confirm-panel__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={() => {
                setConfirmingSubmit(false);
                void submitDraft();
              }}
              disabled={submitting}
            >
              Submit and lock
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setConfirmingSubmit(false)}
              disabled={submitting}
              autoFocus
            >
              Keep writing
            </button>
          </div>
        </div>
      )}

      <div className="write-layout">
        <div className="write-sidebar">
          <QuestionSnapshotPanel
            snapshot={attempt.questionSnapshot}
            typeName={attempt.typeSnapshot.name}
            mode={attempt.mode}
          />

          <aside className="card write-notes" aria-labelledby="notes-heading">
            <div className="write-notes__header">
              <h2 id="notes-heading">Outline and notes</h2>
              <span className="muted-text">Not counted</span>
            </div>
            <textarea
              className="write-notes__input"
              aria-labelledby="notes-heading"
              value={notes}
              onChange={(event) => applyDraft({ notes: event.target.value })}
              placeholder="Jot down a plan, key points or useful phrases…"
              rows={6}
              spellCheck={isPractice}
              readOnly={readOnly}
            />
          </aside>
        </div>

        <section className="card write-editor" aria-labelledby="editor-heading">
          <div className="write-editor__header">
            <h2 id="editor-heading">Your writing</h2>
            <p className="mode-note">
              {isPractice
                ? 'Practice mode: spellcheck is on. You can pause at any time; at zero the timer shows overtime and you can keep writing.'
                : 'Exam mode: spellcheck is off and there is no pause. When time runs out, your text is saved and locked.'}
            </p>
          </div>
          <textarea
            className="write-editor__input"
            aria-labelledby="editor-heading"
            value={text}
            onChange={(event) => applyDraft({ text: event.target.value })}
            placeholder="Start writing here…"
            rows={18}
            spellCheck={isPractice}
            readOnly={readOnly}
          />
        </section>
      </div>
    </div>
  );
}
