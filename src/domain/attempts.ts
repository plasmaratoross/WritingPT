import type {
  Attempt,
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

export type RewriteOptions = Omit<StartAttemptInput, 'question' | 'type'>;

export interface AttemptRewriteStart extends AttemptStart {
  parentAttemptId: string;
}

function cloneQuestionSnapshot(snapshot: QuestionSnapshot): QuestionSnapshot {
  const copy: QuestionSnapshot = {
    title: snapshot.title,
    prompt: snapshot.prompt,
    tags: [...snapshot.tags],
  };
  if (snapshot.imageBlob !== undefined) {
    copy.imageBlob = snapshot.imageBlob;
  }
  return copy;
}

/**
 * Rewriting starts a fresh attempt linked to the old one. It reuses the old
 * attempt's frozen question and type snapshots, so a rewrite still works after
 * the original question or type was edited or deleted.
 */
export function buildRewriteStart(
  previous: Attempt,
  options: RewriteOptions,
): AttemptRewriteStart {
  const start: AttemptRewriteStart = {
    questionId: previous.questionId,
    parentAttemptId: previous.id,
    questionSnapshot: cloneQuestionSnapshot(previous.questionSnapshot),
    typeSnapshot: { ...previous.typeSnapshot },
    mode: options.mode,
    startedAt: options.now,
  };

  if (options.timer === 'countdown') {
    const minutesError = validateTimerMinutes(options.minutes);
    if (minutesError !== null) {
      throw new RangeError(minutesError);
    }
    start.deadlineAt = options.now + options.minutes * 60_000;
  }

  return start;
}
