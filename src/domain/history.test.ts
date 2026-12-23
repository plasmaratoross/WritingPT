import { describe, expect, it } from 'vitest';
import {
  compareAttempts,
  filterAttemptSummaries,
  historyTypeOptions,
  summarizeAttempts,
} from './history';
import type { Attempt, Rubric, Score, WritingType } from './models';
import { type AttemptScoreSummary } from './history';

function makeType(id: string, name: string): WritingType {
  return {
    id,
    name,
    defaultMinutes: 40,
    minCount: 250,
    countUnit: 'words',
    rubricId: 'rubric-1',
  };
}

function makeAttempt(overrides: Partial<Attempt> & Pick<Attempt, 'id'>): Attempt {
  const type = overrides.typeSnapshot ?? makeType('ielts-task-2', 'Task 2 (essay)');
  return {
    questionId: 'q1',
    questionSnapshot: {
      title: 'Some question',
      prompt: 'Some prompt',
      tags: [],
    },
    typeSnapshot: type,
    mode: 'practice',
    status: 'submitted',
    text: 'Some answer',
    notes: '',
    count: 100,
    startedAt: 1000,
    submittedAt: 2000,
    ...overrides,
  };
}

function makeRubric(overrides: Partial<Rubric> = {}): Rubric {
  return {
    id: 'rubric-1',
    name: 'Rubric',
    criteria: [
      { id: 'task', name: 'Task Response', hints: [] },
      { id: 'coherence', name: 'Coherence and Cohesion', hints: [] },
    ],
    scaleMin: 0,
    scaleMax: 9,
    step: 1,
    rounding: { mode: 'down', step: 0.5 },
    ...overrides,
  };
}

function makeScore(
  overrides: Partial<Score> & Pick<Score, 'id' | 'attemptId'>,
): Score {
  return {
    rubricSnapshot: makeRubric(),
    values: { task: 6, coherence: 6 },
    overall: 6,
    comments: {},
    errorTags: [],
    createdAt: 1000,
    ...overrides,
  };
}

const ATTEMPTS: Attempt[] = [
  makeAttempt({
    id: 'a1',
    questionId: 'q1',
    questionSnapshot: {
      title: 'Coffee sales line graph',
      prompt: 'The graph shows coffee sales.',
      tags: ['chart'],
    },
    typeSnapshot: makeType('ielts-academic-task-1', 'Academic Task 1 (describe a visual)'),
    submittedAt: 3000,
  }),
  makeAttempt({
    id: 'a2',
    questionId: 'q2',
    questionSnapshot: {
      title: 'University education should be free',
      prompt: 'Discuss both views about free university education.',
      tags: ['education', 'Tiếng Việt'],
    },
    submittedAt: 5000,
  }),
  makeAttempt({
    id: 'a3',
    questionId: 'q1',
    questionSnapshot: {
      title: 'Coffee sales line graph',
      prompt: 'The graph shows coffee sales.',
      tags: ['chart'],
    },
    typeSnapshot: makeType('ielts-academic-task-1', 'Academic Task 1 (describe a visual)'),
    submittedAt: 6000,
    parentAttemptId: 'a1',
  }),
  makeAttempt({
    id: 'draft-1',
    questionId: 'q2',
    status: 'draft',
    submittedAt: undefined,
  }),
];

const SCORES: Score[] = [
  makeScore({ id: 's1', attemptId: 'a1', overall: 6, createdAt: 1000 }),
  makeScore({ id: 's2', attemptId: 'a1', overall: 6.5, createdAt: 2000 }),
  makeScore({ id: 's3', attemptId: 'a2', overall: 7, createdAt: 3000 }),
];

describe('summarizeAttempts', () => {
  it('pairs scores with attempts oldest first and finds the latest', () => {
    const summaries = summarizeAttempts(ATTEMPTS, [...SCORES].reverse());
    const a1 = summaries.find((summary) => summary.attempt.id === 'a1');
    expect(a1?.scores.map((score) => score.id)).toEqual(['s1', 's2']);
    expect(a1?.latestScore?.id).toBe('s2');
    expect(a1?.latestScore?.overall).toBe(6.5);

    const a3 = summaries.find((summary) => summary.attempt.id === 'a3');
    expect(a3?.scores).toEqual([]);
    expect(a3?.latestScore).toBeUndefined();
  });

  it('handles attempts without scores and scores for unknown attempts', () => {
    const summaries = summarizeAttempts([ATTEMPTS[2] as Attempt], [
      makeScore({ id: 'orphan', attemptId: 'missing' }),
    ]);
    expect(summaries[0]?.scores).toEqual([]);
    expect(summaries[0]?.latestScore).toBeUndefined();
  });
});

describe('filterAttemptSummaries', () => {
  const summaries = summarizeAttempts(ATTEMPTS, SCORES);

  it('lists submitted attempts only, in the given order', () => {
    const result = filterAttemptSummaries(summaries);
    expect(result.map((item) => item.attempt.id)).toEqual(['a1', 'a2', 'a3']);
  });

  it('filters by search tokens in title, prompt and tags, ignoring accents', () => {
    expect(
      filterAttemptSummaries(summaries, { query: 'coffee' }).map((item) => item.attempt.id),
    ).toEqual(['a1', 'a3']);
    expect(
      filterAttemptSummaries(summaries, { query: 'tieng viet' }).map((item) => item.attempt.id),
    ).toEqual(['a2']);
    expect(
      filterAttemptSummaries(summaries, { query: 'coffee education' }),
    ).toEqual([]);
  });

  it('filters by writing type captured in the snapshot', () => {
    expect(
      filterAttemptSummaries(summaries, { typeId: 'ielts-academic-task-1' }).map(
        (item) => item.attempt.id,
      ),
    ).toEqual(['a1', 'a3']);
    expect(
      filterAttemptSummaries(summaries, { typeId: 'unknown-type' }),
    ).toEqual([]);
  });

  it('filters scored and unscored attempts using the latest score', () => {
    expect(
      filterAttemptSummaries(summaries, { scoreStatus: 'scored' }).map(
        (item) => item.attempt.id,
      ),
    ).toEqual(['a1', 'a2']);
    expect(
      filterAttemptSummaries(summaries, { scoreStatus: 'unscored' }).map(
        (item) => item.attempt.id,
      ),
    ).toEqual(['a3']);
  });

  it('combines filters', () => {
    expect(
      filterAttemptSummaries(summaries, {
        query: 'coffee',
        typeId: 'ielts-academic-task-1',
        scoreStatus: 'unscored',
      }).map((item) => item.attempt.id),
    ).toEqual(['a3']);
  });
});

describe('historyTypeOptions', () => {
  it('returns unique types from submitted attempts, sorted by name', () => {
    expect(historyTypeOptions(summarizeAttempts(ATTEMPTS, SCORES))).toEqual([
      { id: 'ielts-academic-task-1', name: 'Academic Task 1 (describe a visual)' },
      { id: 'ielts-task-2', name: 'Task 2 (essay)' },
    ]);
  });
});

describe('compareAttempts', () => {
  function summary(id: string, latestScore: Score | undefined): AttemptScoreSummary {
    const attempt = ATTEMPTS.find((item) => item.id === id) ?? makeAttempt({ id });
    return { attempt, scores: latestScore ? [latestScore] : [], latestScore };
  }

  it('compares latest scores by criterion name even across rubric versions', () => {
    const scoreA = makeScore({
      id: 'sa',
      attemptId: 'a1',
      rubricSnapshot: makeRubric({
        criteria: [
          { id: 'task', name: 'Task Achievement', hints: [] },
          { id: 'coherence', name: 'Coherence and Cohesion', hints: [] },
          { id: 'lexical', name: 'Lexical Resource', hints: [] },
        ],
      }),
      values: { task: 7, coherence: 6, lexical: 6 },
      overall: 6.5,
    });
    const scoreB = makeScore({
      id: 'sb',
      attemptId: 'a3',
      rubricSnapshot: makeRubric({
        criteria: [
          { id: 'task', name: 'Task Achievement', hints: ['changed hint'] },
          { id: 'coherence', name: 'Coherence and Cohesion', hints: [] },
          { id: 'grammar', name: 'Grammatical Range and Accuracy', hints: [] },
        ],
      }),
      values: { task: 6, coherence: 7, grammar: 8 },
      overall: 6.5,
    });

    const comparison = compareAttempts(summary('a1', scoreA), summary('a3', scoreB));
    expect(comparison.rows).toEqual([
      { criterion: 'Task Achievement', bandA: 7, bandB: 6 },
      { criterion: 'Coherence and Cohesion', bandA: 6, bandB: 7 },
      { criterion: 'Lexical Resource', bandA: 6, bandB: null },
      { criterion: 'Grammatical Range and Accuracy', bandA: null, bandB: 8 },
    ]);
  });

  it('leaves bands empty when an attempt has no score yet', () => {
    const scoreA = makeScore({ id: 'sa', attemptId: 'a1' });
    const comparison = compareAttempts(summary('a1', scoreA), summary('a3', undefined));
    expect(comparison.rows).toEqual([
      { criterion: 'Task Response', bandA: 6, bandB: null },
      { criterion: 'Coherence and Cohesion', bandA: 6, bandB: null },
    ]);
    expect(compareAttempts(summary('a1', undefined), summary('a3', undefined)).rows).toEqual([]);
  });
});
