import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_RUBRICS,
  BUILT_IN_WRITING_TYPES,
  FREE_WRITING_DEFAULT_MINUTES,
  IELTS_REFERENCE_URL,
  RUBRIC_IDS,
  WRITING_TYPE_IDS,
} from './presets';
import { HALF_BAND_DOWN, rubricOverall } from './scoring';

function typeById(id: string) {
  const type = BUILT_IN_WRITING_TYPES.find((item) => item.id === id);
  if (!type) {
    throw new Error(`Missing writing type "${id}"`);
  }
  return type;
}

function rubricById(id: string) {
  const rubric = BUILT_IN_RUBRICS.find((item) => item.id === id);
  if (!rubric) {
    throw new Error(`Missing rubric "${id}"`);
  }
  return rubric;
}

describe('built-in writing type presets', () => {
  it('Academic Task 1: 20 minutes, minimum 150 words', () => {
    const type = typeById(WRITING_TYPE_IDS.academicTask1);
    expect(type.name).toBe('Academic Task 1 (describe a visual)');
    expect(type.defaultMinutes).toBe(20);
    expect(type.minCount).toBe(150);
    expect(type.countUnit).toBe('words');
    expect(type.rubricId).toBe(RUBRIC_IDS.ieltsTask1);
  });

  it('General Training Task 1: 20 minutes, minimum 150 words, Task 1 rubric', () => {
    const type = typeById(WRITING_TYPE_IDS.generalTrainingTask1);
    expect(type.name).toBe('General Training Task 1 (letter)');
    expect(type.defaultMinutes).toBe(20);
    expect(type.minCount).toBe(150);
    expect(type.countUnit).toBe('words');
    expect(type.rubricId).toBe(RUBRIC_IDS.ieltsTask1);
  });

  it('Task 2: 40 minutes, minimum 250 words', () => {
    const type = typeById(WRITING_TYPE_IDS.task2);
    expect(type.name).toBe('Task 2 (essay)');
    expect(type.defaultMinutes).toBe(40);
    expect(type.minCount).toBe(250);
    expect(type.countUnit).toBe('words');
    expect(type.rubricId).toBe(RUBRIC_IDS.ieltsTask2);
  });

  it('Free writing: user-set time with a 30 minute default, no minimum', () => {
    const type = typeById(WRITING_TYPE_IDS.freeWriting);
    expect(type.name).toBe('Free writing');
    expect(type.defaultMinutes).toBe(FREE_WRITING_DEFAULT_MINUTES);
    expect(type.minCount).toBe(0);
    expect(type.countUnit).toBe('words');
    expect(type.rubricId).toBe(RUBRIC_IDS.freeWriting);
  });

  it('every preset points at an existing rubric and ids are unique', () => {
    for (const type of BUILT_IN_WRITING_TYPES) {
      expect(() => rubricById(type.rubricId)).not.toThrow();
    }
    const typeIds = BUILT_IN_WRITING_TYPES.map((type) => type.id);
    expect(new Set(typeIds).size).toBe(typeIds.length);
    const rubricIds = BUILT_IN_RUBRICS.map((rubric) => rubric.id);
    expect(new Set(rubricIds).size).toBe(rubricIds.length);
  });
});

describe('built-in IELTS rubrics', () => {
  it('Task 1 uses Task Achievement plus the three shared criteria', () => {
    const rubric = rubricById(RUBRIC_IDS.ieltsTask1);
    expect(rubric.criteria.map((criterion) => criterion.name)).toEqual([
      'Task Achievement',
      'Coherence and Cohesion',
      'Lexical Resource',
      'Grammatical Range and Accuracy',
    ]);
  });

  it('Task 2 uses Task Response plus the three shared criteria', () => {
    const rubric = rubricById(RUBRIC_IDS.ieltsTask2);
    expect(rubric.criteria.map((criterion) => criterion.name)).toEqual([
      'Task Response',
      'Coherence and Cohesion',
      'Lexical Resource',
      'Grammatical Range and Accuracy',
    ]);
  });

  it('scores whole bands 0-9 with half-band rounding down', () => {
    for (const id of [RUBRIC_IDS.ieltsTask1, RUBRIC_IDS.ieltsTask2]) {
      const rubric = rubricById(id);
      expect(rubric.scaleMin).toBe(0);
      expect(rubric.scaleMax).toBe(9);
      expect(rubric.step).toBe(1);
      expect(rubric.rounding).toEqual(HALF_BAND_DOWN);
      expect(rubric.criteria).toHaveLength(4);
      expect(rubricOverall(rubric, Object.fromEntries(rubric.criteria.map((c) => [c.id, 6])))).toBe(6);
    }
  });

  it('links to ielts.org for official band descriptors', () => {
    expect(IELTS_REFERENCE_URL).toBe('https://ielts.org/');
  });

  it('gives every criterion short original checklists', () => {
    for (const rubric of BUILT_IN_RUBRICS) {
      for (const criterion of rubric.criteria) {
        expect(criterion.hints.length).toBeGreaterThanOrEqual(2);
        for (const hint of criterion.hints) {
          expect(hint.trim().length).toBeGreaterThan(10);
        }
      }
    }
  });
});

describe('built-in rubrics are consistent', () => {
  it('every rubric defines a positive scale, step and rounding rule', () => {
    for (const rubric of BUILT_IN_RUBRICS) {
      expect(rubric.criteria.length).toBeGreaterThan(0);
      expect(rubric.scaleMax).toBeGreaterThan(rubric.scaleMin);
      expect(rubric.step).toBeGreaterThan(0);
      expect(rubric.rounding.step).toBeGreaterThan(0);
      expect(['down', 'nearest']).toContain(rubric.rounding.mode);
      const criterionIds = rubric.criteria.map((criterion) => criterion.id);
      expect(new Set(criterionIds).size).toBe(criterionIds.length);
    }
  });
});
