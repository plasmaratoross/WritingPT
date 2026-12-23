import { describe, expect, it } from 'vitest';
import type { Attempt, Rubric, Score, WritingType } from './models';
import {
  buildCriterionTrends,
  buildErrorTagCounts,
  buildWeeklyAttemptCounts,
  weekStart,
} from './progress';

function at(year: number, month: number, day: number, hour = 12, minute = 0): number {
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

function makeType(): WritingType {
  return {
    id: 'ielts-task-2',
    name: 'Task 2 (essay)',
    defaultMinutes: 40,
    minCount: 250,
    countUnit: 'words',
    rubricId: 'rubric-1',
  };
}

function makeAttempt(
  id: string,
  overrides: Partial<Attempt> = {},
): Attempt {
  return {
    id,
    questionId: 'q1',
    questionSnapshot: { title: 'Question', prompt: 'Prompt', tags: [] },
    typeSnapshot: makeType(),
    mode: 'practice',
    status: 'submitted',
    text: 'Answer',
    notes: '',
    count: 100,
    startedAt: at(2026, 1, 12, 10),
    submittedAt: at(2026, 1, 12, 11),
    ...overrides,
  };
}

function makeRubric(criteria: Rubric['criteria'], overrides: Partial<Rubric> = {}): Rubric {
  return {
    id: 'rubric-1',
    name: 'Rubric',
    criteria,
    scaleMin: 0,
    scaleMax: 9,
    step: 1,
    rounding: { mode: 'down', step: 0.5 },
    ...overrides,
  };
}

function makeScore(
  id: string,
  attemptId: string,
  createdAt: number,
  values: Record<string, number>,
  rubric: Rubric,
  overrides: Partial<Score> = {},
): Score {
  return {
    id,
    attemptId,
    rubricSnapshot: rubric,
    values,
    overall: 6,
    comments: {},
    errorTags: [],
    createdAt,
    ...overrides,
  };
}

describe('weekStart', () => {
  it('returns local Monday 00:00 of the week containing the timestamp', () => {
    const wednesday = at(2026, 1, 14, 15, 30);
    expect(weekStart(wednesday)).toBe(new Date(2026, 0, 12, 0, 0, 0, 0).getTime());
    const sunday = at(2026, 1, 18, 23, 59);
    expect(weekStart(sunday)).toBe(new Date(2026, 0, 12, 0, 0, 0, 0).getTime());
    const monday = at(2026, 1, 19, 0, 0);
    expect(weekStart(monday)).toBe(new Date(2026, 0, 19, 0, 0, 0, 0).getTime());
  });
});

describe('buildWeeklyAttemptCounts', () => {
  const now = at(2026, 1, 14, 12); // Wednesday; week starts Mon 12 Jan.

  it('returns zero-filled weeks oldest first, ending with the current week', () => {
    const attempts: Attempt[] = [
      makeAttempt('dec22', { submittedAt: at(2025, 12, 22, 10) }),
      makeAttempt('dec28', { submittedAt: at(2025, 12, 28, 23, 59) }),
      makeAttempt('dec30', { submittedAt: undefined, startedAt: at(2025, 12, 30, 9) }),
      makeAttempt('jan12', { submittedAt: at(2026, 1, 12, 8) }),
      makeAttempt('draft', { status: 'draft', submittedAt: undefined, startedAt: at(2026, 1, 13, 8) }),
      makeAttempt('old', { submittedAt: at(2025, 11, 1, 8) }),
    ];

    const weeks = buildWeeklyAttemptCounts(attempts, now, 4);
    expect(weeks.map((week) => new Date(week.weekStart).getDate())).toEqual([22, 29, 5, 12]);
    expect(weeks.map((week) => week.count)).toEqual([2, 1, 0, 1]);
    expect(weeks[0]?.weekStart).toBe(new Date(2025, 11, 22, 0, 0, 0, 0).getTime());
    expect(weeks[3]?.weekStart).toBe(new Date(2026, 0, 12, 0, 0, 0, 0).getTime());
  });

  it('defaults to eight weeks and one week when asked for one', () => {
    expect(buildWeeklyAttemptCounts([], now)).toHaveLength(8);
    expect(buildWeeklyAttemptCounts([], now, 1)).toHaveLength(1);
    expect(buildWeeklyAttemptCounts([], now, 0)).toHaveLength(1);
  });
});

describe('buildCriterionTrends', () => {
  const criteria: Rubric['criteria'] = [
    { id: 'task', name: 'Task Response', hints: [] },
    { id: 'coherence', name: 'Coherence and Cohesion', hints: [] },
    { id: 'lexical', name: 'Lexical Resource', hints: [] },
    { id: 'grammar', name: 'Grammatical Range and Accuracy', hints: [] },
  ];
  const rubric = makeRubric(criteria);

  it('uses the latest score per submitted attempt and orders points oldest first', () => {
    const attempts: Attempt[] = [
      makeAttempt('a1', { submittedAt: at(2026, 1, 10, 9) }),
      makeAttempt('a2', { submittedAt: at(2026, 1, 11, 9) }),
      makeAttempt('draft', {
        status: 'draft',
        submittedAt: undefined,
        startedAt: at(2026, 1, 12, 9),
      }),
      makeAttempt('unscored', { submittedAt: at(2026, 1, 13, 9) }),
    ];
    const scores: Score[] = [
      makeScore('s-old', 'a1', 100, { task: 5, coherence: 5, lexical: 5, grammar: 5 }, rubric),
      makeScore('s-latest', 'a1', 200, { task: 7, coherence: 6, lexical: 6, grammar: 6 }, rubric),
      makeScore('s-a2', 'a2', 300, { task: 7, coherence: 6, lexical: 6, grammar: 7 }, rubric),
      makeScore('s-draft', 'draft', 400, { task: 9, coherence: 9, lexical: 9, grammar: 9 }, rubric),
    ];

    const trends = buildCriterionTrends(attempts, scores);
    expect(trends.scoredAttempts).toBe(2);
    expect(trends.scaleMax).toBe(9);
    expect(trends.series.map((item) => item.criterionName)).toEqual([
      'Task Response',
      'Coherence and Cohesion',
      'Lexical Resource',
      'Grammatical Range and Accuracy',
    ]);
    const grammar = trends.series.find(
      (item) => item.criterionName === 'Grammatical Range and Accuracy',
    );
    expect(grammar?.points.map((point) => [point.attemptId, point.band])).toEqual([
      ['a1', 6],
      ['a2', 7],
    ]);
    expect(grammar?.latestBand).toBe(7);
    expect(grammar?.points[0]?.timestamp).toBe(at(2026, 1, 10, 9));
    const task = trends.series.find((item) => item.criterionName === 'Task Response');
    expect(task?.points.map((point) => point.band)).toEqual([7, 7]);
  });

  it('merges criteria by name across different rubrics and scales', () => {
    const task1Rubric = makeRubric(
      [
        { id: 'achievement', name: 'Task Achievement', hints: [] },
        { id: 'coherence', name: 'Coherence and Cohesion', hints: [] },
      ],
      { id: 'rubric-2', scaleMax: 9 },
    );
    const customRubric = makeRubric(
      [
        { id: 'clarity', name: 'Clarity', hints: [] },
        { id: 'coherence', name: 'Coherence and Cohesion', hints: [] },
      ],
      { id: 'rubric-3', scaleMin: 1, scaleMax: 5 },
    );
    const attempts = [
      makeAttempt('a1', { submittedAt: at(2026, 1, 10, 9) }),
      makeAttempt('a2', { submittedAt: at(2026, 1, 11, 9) }),
    ];
    const scores = [
      makeScore('s1', 'a1', 1, { achievement: 6, coherence: 6 }, task1Rubric),
      makeScore('s2', 'a2', 2, { clarity: 4, coherence: 5 }, customRubric),
    ];

    const trends = buildCriterionTrends(attempts, scores);
    // Newest rubric's criteria come first, older-only criteria are appended.
    expect(trends.series.map((item) => item.criterionName)).toEqual([
      'Clarity',
      'Coherence and Cohesion',
      'Task Achievement',
    ]);
    expect(
      trends.series.find((item) => item.criterionName === 'Coherence and Cohesion')?.points,
    ).toHaveLength(2);
    expect(trends.scaleMax).toBe(9);
  });

  it('returns an empty result when no submitted attempt is scored', () => {
    const trends = buildCriterionTrends([makeAttempt('a1')], []);
    expect(trends).toEqual({ series: [], scaleMax: 1, scoredAttempts: 0 });
  });
});

describe('buildErrorTagCounts', () => {
  const rubric = makeRubric([]);
  const score = (id: string, tags: string[]): Score =>
    makeScore(id, 'a1', 1, {}, rubric, { errorTags: tags });

  it('counts tags, highest first, then alphabetically', () => {
    expect(
      buildErrorTagCounts([
        score('s1', ['cohesion', 'article']),
        score('s2', ['article', 'tense']),
        score('s3', [' cohesion ', '']),
        score('s4', []),
      ]),
    ).toEqual([
      { tag: 'article', count: 2 },
      { tag: 'cohesion', count: 2 },
      { tag: 'tense', count: 1 },
    ]);
  });

  it('returns an empty list when there are no tags', () => {
    expect(buildErrorTagCounts([])).toEqual([]);
  });
});
