import { describe, expect, it } from 'vitest';
import {
  FIVE_MINUTES_MS,
  ONE_MINUTE_MS,
  formatClock,
  getTimerStatus,
  pauseTimer,
  resumeTimer,
  type TimerState,
} from './timer';

const MINUTE = 60_000;
const T0 = Date.UTC(2026, 0, 1, 10, 0, 0);

function practiceCountdown(minutes = 20): TimerState {
  return { mode: 'practice', startedAt: T0, deadlineAt: T0 + minutes * MINUTE };
}

function examCountdown(minutes = 40): TimerState {
  return { mode: 'exam', startedAt: T0, deadlineAt: T0 + minutes * MINUTE };
}

describe('countdown status is computed from deadlineAt', () => {
  it('returns time left at any given moment without decrementing a counter', () => {
    const timer = practiceCountdown(20);

    expect(getTimerStatus(timer, T0).remainingMs).toBe(20 * MINUTE);
    expect(getTimerStatus(timer, T0 + 5 * MINUTE).remainingMs).toBe(15 * MINUTE);
    expect(getTimerStatus(timer, T0 + 19 * MINUTE).remainingMs).toBe(1 * MINUTE);

    // Asking earlier again still gives the correct remaining time.
    expect(getTimerStatus(timer, T0 + 2 * MINUTE).remainingMs).toBe(18 * MINUTE);
  });

  it('reports a countdown with no elapsed field', () => {
    const status = getTimerStatus(practiceCountdown(), T0 + MINUTE);
    expect(status.kind).toBe('countdown');
    expect(status.paused).toBe(false);
    expect(status.elapsedMs).toBeNull();
  });
});

describe('warnings at 5 and 1 minute', () => {
  const timer = practiceCountdown(20);
  const deadline = timer.deadlineAt ?? 0;

  it('has no warning above 5 minutes', () => {
    expect(getTimerStatus(timer, deadline - FIVE_MINUTES_MS - 1).warning).toBeNull();
    expect(getTimerStatus(timer, deadline - 10 * MINUTE).warning).toBeNull();
  });

  it('warns at 5 minutes or less, until the last minute', () => {
    expect(getTimerStatus(timer, deadline - FIVE_MINUTES_MS).warning).toBe(
      'five-minutes',
    );
    expect(getTimerStatus(timer, deadline - ONE_MINUTE_MS - 1).warning).toBe(
      'five-minutes',
    );
  });

  it('warns at 1 minute or less until time is up', () => {
    expect(getTimerStatus(timer, deadline - ONE_MINUTE_MS).warning).toBe(
      'one-minute',
    );
    expect(getTimerStatus(timer, deadline - 1).warning).toBe('one-minute');
  });

  it('stops warning at zero', () => {
    expect(getTimerStatus(timer, deadline).warning).toBeNull();
    expect(getTimerStatus(timer, deadline + MINUTE).warning).toBeNull();
  });

  it('also warns in exam mode', () => {
    const exam = examCountdown(40);
    const examDeadline = exam.deadlineAt ?? 0;
    expect(getTimerStatus(exam, examDeadline - ONE_MINUTE_MS).warning).toBe(
      'one-minute',
    );
  });
});

describe('zero: practice overtime vs exam lock', () => {
  it('practice at zero shows overtime and keeps going', () => {
    const timer = practiceCountdown(20);
    const deadline = timer.deadlineAt ?? 0;

    const before = getTimerStatus(timer, deadline - 1);
    expect(before.isOvertime).toBe(false);
    expect(before.overtimeMs).toBe(0);
    expect(before.locked).toBe(false);

    const atZero = getTimerStatus(timer, deadline);
    expect(atZero.remainingMs).toBe(0);
    expect(atZero.overtimeMs).toBe(0);
    expect(atZero.isOvertime).toBe(true);
    expect(atZero.locked).toBe(false);

    const overtime = getTimerStatus(timer, deadline + 90_000);
    expect(overtime.remainingMs).toBe(0);
    expect(overtime.overtimeMs).toBe(90_000);
    expect(overtime.isOvertime).toBe(true);
    expect(overtime.locked).toBe(false);
  });

  it('exam at zero locks, with no overtime', () => {
    const timer = examCountdown(40);
    const deadline = timer.deadlineAt ?? 0;

    const before = getTimerStatus(timer, deadline - 1);
    expect(before.locked).toBe(false);
    expect(before.isOvertime).toBe(false);

    const atZero = getTimerStatus(timer, deadline);
    expect(atZero.remainingMs).toBe(0);
    expect(atZero.locked).toBe(true);
    expect(atZero.isOvertime).toBe(false);
    expect(atZero.overtimeMs).toBe(0);

    const after = getTimerStatus(timer, deadline + 30_000);
    expect(after.remainingMs).toBe(0);
    expect(after.locked).toBe(true);
    expect(after.overtimeMs).toBe(0);
    expect(after.isOvertime).toBe(false);
  });
});

describe('pause and resume (practice only)', () => {
  it('pause stores pausedAt and freezes the remaining time', () => {
    const timer = practiceCountdown(20);
    const pausedAt = T0 + 15 * MINUTE;
    const paused = pauseTimer(timer, pausedAt);

    expect(paused.pausedAt).toBe(pausedAt);
    expect(paused.deadlineAt).toBe(timer.deadlineAt);

    // Ten minutes later the timer still shows the same 5 minutes left.
    const later = getTimerStatus(paused, pausedAt + 10 * MINUTE);
    expect(later.paused).toBe(true);
    expect(later.remainingMs).toBe(5 * MINUTE);
    expect(later.warning).toBe('five-minutes');
  });

  it('resume shifts deadlineAt by the paused duration, keeping time left unchanged', () => {
    const timer = practiceCountdown(20);
    const paused = pauseTimer(timer, T0 + 15 * MINUTE);
    const resumedAt = T0 + 25 * MINUTE; // paused for 10 minutes
    const resumed = resumeTimer(paused, resumedAt);

    expect(resumed.pausedAt).toBeUndefined();
    expect('pausedAt' in resumed).toBe(false);
    expect(resumed.deadlineAt).toBe((timer.deadlineAt ?? 0) + 10 * MINUTE);

    const status = getTimerStatus(resumed, resumedAt);
    expect(status.paused).toBe(false);
    expect(status.remainingMs).toBe(5 * MINUTE);

    // Time keeps moving from the new deadline.
    expect(getTimerStatus(resumed, resumedAt + 2 * MINUTE).remainingMs).toBe(
      3 * MINUTE,
    );
  });

  it('supports several pauses by shifting the deadline each time', () => {
    const timer = practiceCountdown(20);
    const first = pauseTimer(timer, T0 + 5 * MINUTE);
    const second = resumeTimer(first, T0 + 7 * MINUTE); // +2 min
    expect(second.deadlineAt).toBe((timer.deadlineAt ?? 0) + 2 * MINUTE);

    const third = pauseTimer(second, T0 + 9 * MINUTE);
    const fourth = resumeTimer(third, T0 + 10 * MINUTE); // +1 min
    expect(fourth.deadlineAt).toBe((timer.deadlineAt ?? 0) + 3 * MINUTE);
    // 20 minutes on the clock, less the 5 and 2 minutes already used.
    expect(getTimerStatus(fourth, T0 + 10 * MINUTE).remainingMs).toBe(13 * MINUTE);
  });

  it('pausing again or resuming when not paused does nothing', () => {
    const timer = practiceCountdown(20);
    const paused = pauseTimer(timer, T0 + MINUTE);
    expect(pauseTimer(paused, T0 + 2 * MINUTE)).toBe(paused);
    expect(resumeTimer(timer, T0 + 2 * MINUTE)).toBe(timer);
  });

  it('keeps overtime frozen while paused and still overtime after resume', () => {
    const timer = practiceCountdown(20);
    const deadline = timer.deadlineAt ?? 0;
    const paused = pauseTimer(timer, deadline + 30_000);
    const frozen = getTimerStatus(paused, deadline + 5 * MINUTE);
    expect(frozen.isOvertime).toBe(true);
    expect(frozen.overtimeMs).toBe(30_000);

    const resumedAt = deadline + 5 * MINUTE;
    const resumed = resumeTimer(paused, resumedAt);
    expect(resumed.deadlineAt).toBe(deadline + 4 * MINUTE + 30_000);
    const status = getTimerStatus(resumed, resumedAt);
    expect(status.isOvertime).toBe(true);
    expect(status.overtimeMs).toBe(30_000);
  });

  it('rejects pausing in exam mode', () => {
    expect(() => pauseTimer(examCountdown(), T0 + MINUTE)).toThrow(
      'Exam mode cannot be paused.',
    );
  });

  it('does not let an exam timer hold a pause', () => {
    const examWithPause: TimerState = {
      ...examCountdown(),
      pausedAt: T0 + MINUTE,
    };
    expect(() => resumeTimer(examWithPause, T0 + 2 * MINUTE)).toThrow();
  });
});

describe('count-up timers', () => {
  const countUp: TimerState = { mode: 'practice', startedAt: T0 };

  it('measures elapsed time from startedAt', () => {
    const status = getTimerStatus(countUp, T0 + 5 * MINUTE);
    expect(status.kind).toBe('count-up');
    expect(status.elapsedMs).toBe(5 * MINUTE);
    expect(status.remainingMs).toBeNull();
    expect(status.overtimeMs).toBe(0);
    expect(status.isOvertime).toBe(false);
    expect(status.locked).toBe(false);
    expect(status.warning).toBeNull();
    expect(getTimerStatus(countUp, T0 - MINUTE).elapsedMs).toBe(0);
  });

  it('freezes while paused and excludes the pause on resume', () => {
    const paused = pauseTimer(countUp, T0 + 5 * MINUTE);
    expect(getTimerStatus(paused, T0 + 8 * MINUTE).elapsedMs).toBe(5 * MINUTE);

    const resumed = resumeTimer(paused, T0 + 8 * MINUTE); // paused 3 minutes
    expect(resumed.startedAt).toBe(T0 + 3 * MINUTE);
    expect(resumed.pausedAt).toBeUndefined();
    expect(resumed.deadlineAt).toBeUndefined();
    expect(getTimerStatus(resumed, T0 + 8 * MINUTE).elapsedMs).toBe(5 * MINUTE);
    expect(getTimerStatus(resumed, T0 + 10 * MINUTE).elapsedMs).toBe(7 * MINUTE);
  });

  it('exam count-up cannot be paused either', () => {
    expect(() => pauseTimer({ mode: 'exam', startedAt: T0 }, T0 + MINUTE)).toThrow();
  });
});

describe('formatClock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(1000)).toBe('00:01');
    expect(formatClock(61_000)).toBe('01:01');
    expect(formatClock(59 * MINUTE + 59_000)).toBe('59:59');
  });

  it('adds hours from 60 minutes', () => {
    expect(formatClock(60 * MINUTE)).toBe('1:00:00');
    expect(formatClock(61 * MINUTE + 1000)).toBe('1:01:01');
  });

  it('rounds up for countdown display and down for elapsed/overtime', () => {
    expect(formatClock(1, 'up')).toBe('00:01');
    expect(formatClock(59_001, 'up')).toBe('01:00');
    expect(formatClock(59_001, 'down')).toBe('00:59');
    expect(formatClock(10 * MINUTE, 'up')).toBe('10:00');
  });

  it('never shows negative time', () => {
    expect(formatClock(-5000)).toBe('00:00');
    expect(formatClock(-5000, 'up')).toBe('00:00');
    expect(formatClock(Number.NaN)).toBe('00:00');
  });
});
