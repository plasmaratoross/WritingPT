import type { AttemptMode, Timestamp } from './models';

export type TimerKind = 'countdown' | 'count-up';
export type TimerWarning = 'five-minutes' | 'one-minute' | null;

/**
 * Timer fields of an attempt. A countdown has a `deadlineAt`; a count-up has
 * none and measures elapsed time from `startedAt`.
 */
export interface TimerState {
  mode: AttemptMode;
  startedAt: Timestamp;
  deadlineAt?: Timestamp;
  pausedAt?: Timestamp;
}

export interface TimerStatus {
  kind: TimerKind;
  paused: boolean;
  /** Countdown only: time left, clamped at 0. Null for count-up. */
  remainingMs: number | null;
  /** Practice countdown only: time past the deadline, otherwise 0. */
  overtimeMs: number;
  /** Count-up only: running time excluding paused spans. Null for countdown. */
  elapsedMs: number | null;
  /** Practice countdown at or past zero: show overtime, keep writing. */
  isOvertime: boolean;
  /** Exam countdown at or past zero: save and lock the attempt. */
  locked: boolean;
  warning: TimerWarning;
}

export const FIVE_MINUTES_MS = 5 * 60 * 1000;
export const ONE_MINUTE_MS = 60 * 1000;

function effectiveNow(timer: TimerState, now: Timestamp): Timestamp {
  return timer.pausedAt ?? now;
}

function warningFor(remainingMs: number): TimerWarning {
  if (remainingMs <= 0) {
    return null;
  }
  if (remainingMs <= ONE_MINUTE_MS) {
    return 'one-minute';
  }
  if (remainingMs <= FIVE_MINUTES_MS) {
    return 'five-minutes';
  }
  return null;
}

/**
 * Pure view of the timer at `now`. Remaining time is always computed from
 * the stored `deadlineAt` (or `startedAt` for count-up); nothing is
 * decremented over time, so a refreshed or sleeping tab stays correct.
 */
export function getTimerStatus(timer: TimerState, now: Timestamp): TimerStatus {
  const paused = timer.pausedAt !== undefined;

  if (timer.deadlineAt === undefined) {
    return {
      kind: 'count-up',
      paused,
      remainingMs: null,
      overtimeMs: 0,
      elapsedMs: Math.max(0, effectiveNow(timer, now) - timer.startedAt),
      isOvertime: false,
      locked: false,
      warning: null,
    };
  }

  const rawRemaining = timer.deadlineAt - effectiveNow(timer, now);
  const isPractice = timer.mode === 'practice';

  return {
    kind: 'countdown',
    paused,
    remainingMs: Math.max(0, rawRemaining),
    overtimeMs: isPractice ? Math.max(0, -rawRemaining) : 0,
    elapsedMs: null,
    isOvertime: isPractice && rawRemaining <= 0,
    locked: !isPractice && rawRemaining <= 0,
    warning: warningFor(rawRemaining),
  };
}

/**
 * Practice only: freezes the timer by storing `pausedAt`. Exam mode rejects
 * pausing. Pausing an already paused timer is a no-op.
 */
export function pauseTimer(timer: TimerState, now: Timestamp): TimerState {
  if (timer.mode === 'exam') {
    throw new Error('Exam mode cannot be paused.');
  }
  if (timer.pausedAt !== undefined) {
    return timer;
  }
  return { ...timer, pausedAt: now };
}

/**
 * Practice only: clears `pausedAt` and shifts `deadlineAt` forward by the
 * paused duration so the remaining time is unchanged. Count-up timers shift
 * `startedAt` by the same amount instead.
 */
export function resumeTimer(timer: TimerState, now: Timestamp): TimerState {
  if (timer.pausedAt === undefined) {
    return timer;
  }
  if (timer.mode === 'exam') {
    throw new Error('Exam mode cannot be paused, so there is nothing to resume.');
  }

  const pauseDuration = Math.max(0, now - timer.pausedAt);

  if (timer.deadlineAt !== undefined) {
    const next: TimerState = {
      ...timer,
      deadlineAt: timer.deadlineAt + pauseDuration,
    };
    delete next.pausedAt;
    return next;
  }

  const next: TimerState = { ...timer, startedAt: timer.startedAt + pauseDuration };
  delete next.pausedAt;
  return next;
}

/**
 * Formats a duration as M:SS (or H:MM:SS from one hour). Countdown displays
 * round up so 00:01 still shows while any time remains; elapsed and overtime
 * round down.
 */
export function formatClock(ms: number, round: 'down' | 'up' = 'down'): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds =
    round === 'up' ? Math.ceil(safeMs / 1000) : Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const twoDigits = (value: number) => String(value).padStart(2, '0');

  return hours > 0
    ? `${hours}:${twoDigits(minutes)}:${twoDigits(seconds)}`
    : `${twoDigits(minutes)}:${twoDigits(seconds)}`;
}
