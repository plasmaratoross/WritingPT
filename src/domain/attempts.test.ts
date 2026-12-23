import { describe, expect, it } from 'vitest';
import {
  MAX_TIMER_MINUTES,
  MIN_TIMER_MINUTES,
  buildAttemptStart,
  buildRewriteStart,
  validateTimerMinutes,
} from './attempts';
import type { Attempt, Question, WritingType } from './models';
import { RUBRIC_IDS, WRITING_TYPE_IDS } from './presets';

const TYPE: WritingType = {
  id: WRITING_TYPE_IDS.task2,
  name: 'Task 2 (essay)',
  defaultMinutes: 40,
  minCount: 250,
  countUnit: 'words',
  rubricId: RUBRIC_IDS.ieltsTask2,
};

function makeQuestion(): Question {
  return {
    id: 'question-1',
    typeId: TYPE.id,
    title: 'Original title',
    prompt: 'Original prompt',
    tags: ['education'],
    createdAt: 1000,
    updatedAt: 1000,
  };
}

describe('validateTimerMinutes', () => {
  it('accepts whole minutes from 1 to 600', () => {
    expect(validateTimerMinutes(MIN_TIMER_MINUTES)).toBeNull();
    expect(validateTimerMinutes(40)).toBeNull();
    expect(validateTimerMinutes(MAX_TIMER_MINUTES)).toBeNull();
  });

  it('rejects zero, negatives, fractions, too large and non-finite values', () => {
    for (const value of [0, -5, 1.5, MAX_TIMER_MINUTES + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validateTimerMinutes(value)).not.toBeNull();
    }
    expect(validateTimerMinutes(0)).toBe('Enter between 1 and 600 minutes.');
    expect(validateTimerMinutes(2.5)).toBe('Enter a whole number of minutes.');
  });
});

describe('buildAttemptStart', () => {
  it('sets deadlineAt for a countdown from the chosen minutes', () => {
    const start = buildAttemptStart({
      question: makeQuestion(),
      type: TYPE,
      mode: 'exam',
      timer: 'countdown',
      minutes: 40,
      now: 1_000_000,
    });

    expect(start).toMatchObject({
      questionId: 'question-1',
      mode: 'exam',
      startedAt: 1_000_000,
      deadlineAt: 1_000_000 + 40 * 60_000,
    });
  });

  it('leaves deadlineAt unset for a count-up timer', () => {
    const start = buildAttemptStart({
      question: makeQuestion(),
      type: TYPE,
      mode: 'practice',
      timer: 'count-up',
      minutes: 0,
      now: 5000,
    });

    expect(start.startedAt).toBe(5000);
    expect(start.deadlineAt).toBeUndefined();
    expect('deadlineAt' in start).toBe(false);
  });

  it('copies the question and type so later edits cannot change the attempt', () => {
    const question = makeQuestion();
    const type: WritingType = { ...TYPE };
    const start = buildAttemptStart({
      question,
      type,
      mode: 'practice',
      timer: 'countdown',
      minutes: 20,
      now: 1000,
    });

    question.title = 'Edited title';
    question.tags.push('changed');
    type.name = 'Edited type';

    expect(start.questionSnapshot.title).toBe('Original title');
    expect(start.questionSnapshot.tags).toEqual(['education']);
    expect(start.typeSnapshot.name).toBe('Task 2 (essay)');
  });

  it('rejects an invalid countdown length', () => {
    expect(() =>
      buildAttemptStart({
        question: makeQuestion(),
        type: TYPE,
        mode: 'practice',
        timer: 'countdown',
        minutes: 0,
        now: 1000,
      }),
    ).toThrow(RangeError);
  });
});

describe('buildRewriteStart', () => {
  function makePrevious(): Attempt {
    return {
      id: 'old-attempt',
      questionId: 'question-1',
      questionSnapshot: {
        title: 'Old title',
        prompt: 'Old prompt',
        tags: ['education'],
      },
      typeSnapshot: { ...TYPE },
      mode: 'exam',
      status: 'submitted',
      text: 'Old submitted text',
      notes: 'Old notes',
      count: 12,
      startedAt: 1000,
      submittedAt: 5000,
    };
  }

  it('links the new attempt to the old one and copies its snapshots', () => {
    const previous = makePrevious();
    const start = buildRewriteStart(previous, {
      mode: 'practice',
      timer: 'countdown',
      minutes: 20,
      now: 9000,
    });

    expect(start.parentAttemptId).toBe('old-attempt');
    expect(start.questionId).toBe('question-1');
    expect(start.mode).toBe('practice');
    expect(start.startedAt).toBe(9000);
    expect(start.deadlineAt).toBe(9000 + 20 * 60_000);
    expect(start.questionSnapshot).toEqual(previous.questionSnapshot);
    expect(start.questionSnapshot).not.toBe(previous.questionSnapshot);
    expect(start.typeSnapshot).toEqual(previous.typeSnapshot);
    expect(start.typeSnapshot).not.toBe(previous.typeSnapshot);
  });

  it('leaves deadlineAt off for a count-up rewrite', () => {
    const start = buildRewriteStart(makePrevious(), {
      mode: 'practice',
      timer: 'count-up',
      minutes: 0,
      now: 9000,
    });
    expect(start.deadlineAt).toBeUndefined();
    expect('deadlineAt' in start).toBe(false);
  });

  it('keeps working after the previous snapshot is mutated', () => {
    const previous = makePrevious();
    const start = buildRewriteStart(previous, {
      mode: 'practice',
      timer: 'count-up',
      minutes: 0,
      now: 9000,
    });
    previous.questionSnapshot.tags.push('changed');
    previous.questionSnapshot.title = 'Changed title';
    previous.typeSnapshot.name = 'Changed type';

    expect(start.questionSnapshot.tags).toEqual(['education']);
    expect(start.questionSnapshot.title).toBe('Old title');
    expect(start.typeSnapshot.name).toBe('Task 2 (essay)');
  });

  it('rejects an invalid countdown length', () => {
    expect(() =>
      buildRewriteStart(makePrevious(), {
        mode: 'practice',
        timer: 'countdown',
        minutes: 0,
        now: 9000,
      }),
    ).toThrow(RangeError);
  });
});
