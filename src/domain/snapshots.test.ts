import { describe, expect, it } from 'vitest';
import type { Question, Rubric, WritingType } from './models';
import { RUBRIC_IDS, WRITING_TYPE_IDS } from './presets';
import { rubricOverall } from './scoring';
import { snapshotQuestion, snapshotRubric, snapshotType } from './snapshots';

describe('snapshotQuestion', () => {
  const baseQuestion: Question = {
    id: 'q1',
    typeId: WRITING_TYPE_IDS.academicTask1,
    title: 'Original title',
    prompt: 'Original prompt',
    tags: ['charts', 'line graph'],
    createdAt: 1000,
    updatedAt: 1000,
  };

  it('copies the question content and tags', () => {
    const image = new Blob(['chart'], { type: 'image/png' });
    const snapshot = snapshotQuestion({ ...baseQuestion, imageBlob: image });
    expect(snapshot).toEqual({
      title: 'Original title',
      prompt: 'Original prompt',
      tags: ['charts', 'line graph'],
      imageBlob: image,
    });
  });

  it('stays unchanged when the original question is edited', () => {
    const question: Question = { ...baseQuestion, tags: [...baseQuestion.tags] };
    const snapshot = snapshotQuestion(question);

    question.title = 'Edited title';
    question.prompt = 'Edited prompt';
    question.tags.push('edited');
    question.imageBlob = new Blob(['new image'], { type: 'image/png' });

    expect(snapshot.title).toBe('Original title');
    expect(snapshot.prompt).toBe('Original prompt');
    expect(snapshot.tags).toEqual(['charts', 'line graph']);
    expect(snapshot.imageBlob).toBeUndefined();
  });

  it('omits imageBlob when there is no image', () => {
    const snapshot = snapshotQuestion(baseQuestion);
    expect('imageBlob' in snapshot).toBe(false);
  });
});

describe('snapshotType', () => {
  it('stays unchanged when the original writing type is edited', () => {
    const type: WritingType = {
      id: WRITING_TYPE_IDS.task2,
      name: 'Task 2 (essay)',
      defaultMinutes: 40,
      minCount: 250,
      countUnit: 'words',
      rubricId: RUBRIC_IDS.ieltsTask2,
    };
    const snapshot = snapshotType(type);

    type.name = 'Edited type';
    type.defaultMinutes = 10;
    type.minCount = 10;

    expect(snapshot.name).toBe('Task 2 (essay)');
    expect(snapshot.defaultMinutes).toBe(40);
    expect(snapshot.minCount).toBe(250);
  });
});

describe('snapshotRubric', () => {
  function makeRubric(): Rubric {
    return {
      id: RUBRIC_IDS.ieltsTask1,
      name: 'IELTS Task 1 rubric',
      criteria: [
        { id: 'task-achievement', name: 'Task Achievement', hints: ['Original hint'] },
        { id: 'coherence-cohesion', name: 'Coherence and Cohesion', hints: ['Another hint'] },
      ],
      scaleMin: 0,
      scaleMax: 9,
      step: 1,
      rounding: { mode: 'down', step: 0.5 },
    };
  }

  it('deep copies criteria, hints and rounding', () => {
    const rubric = makeRubric();
    const snapshot = snapshotRubric(rubric);

    const firstCriterion = rubric.criteria[0];
    if (!firstCriterion) throw new Error('Expected a criterion');
    firstCriterion.name = 'Edited criterion';
    firstCriterion.hints.push('Edited hint');
    rubric.criteria.push({ id: 'extra', name: 'Extra', hints: [] });
    rubric.rounding.step = 1;

    expect(snapshot.criteria).toHaveLength(2);
    expect(snapshot.criteria[0]?.name).toBe('Task Achievement');
    expect(snapshot.criteria[0]?.hints).toEqual(['Original hint']);
    expect(snapshot.rounding.step).toBe(0.5);
    expect(rubricOverall(snapshot, { 'task-achievement': 7, 'coherence-cohesion': 6 })).toBe(6.5);
  });
});
