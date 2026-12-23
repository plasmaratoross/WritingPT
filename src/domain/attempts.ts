import type {
  AttemptMode,
  Question,
  QuestionSnapshot,
  Timestamp,
  TypeSnapshot,
  WritingType,
} from './models';
import { snapshotQuestion, snapshotType } from './snapshots';

export type TimerChoice = 'countdown' | 'count-up';

export const MIN_TIMER_MINUTES = 1;
export const MAX_TIMER_MINUTES = 600;

export interface StartAttemptInput {
  question: Question;
  type: WritingType;
  mode: AttemptMode;
  timer: TimerChoice;
  /** Only used for a countdown; ignored for count-up. */
  minutes: number;
  now: Timestamp;
}

export interface AttemptStart {
  questionId: string;
  questionSnapshot: QuestionSnapshot;
  typeSnapshot: TypeSnapshot;
  mode: AttemptMode;
  startedAt: Timestamp;
  deadlineAt?: Timestamp;
}

/** Returns an error message, or null when the timer length is valid. */
export function validateTimerMinutes(minutes: number): string | null {
  if (!Number.isFinite(minutes) || !Number.isInteger(minutes)) {
    return 'Enter a whole number of minutes.';
  }
  if (minutes < MIN_TIMER_MINUTES || minutes > MAX_TIMER_MINUTES) {
    return `Enter between ${MIN_TIMER_MINUTES} and ${MAX_TIMER_MINUTES} minutes.`;
  }
  return null;
}

/**
 * Builds the starting data for a new attempt. A countdown gets a persisted
 * `deadlineAt`; a count-up has none and measures elapsed time from `startedAt`.
 * The question and type are copied so later edits cannot change the attempt.
 */
export function buildAttemptStart(input: StartAttemptInput): AttemptStart {
  const start: AttemptStart = {
    questionId: input.question.id,
    questionSnapshot: snapshotQuestion(input.question),
    typeSnapshot: snapshotType(input.type),
    mode: input.mode,
    startedAt: input.now,
  };

  if (input.timer === 'countdown') {
    const minutesError = validateTimerMinutes(input.minutes);
    if (minutesError !== null) {
      throw new RangeError(minutesError);
    }
    start.deadlineAt = input.now + input.minutes * 60_000;
  }

  return start;
}
