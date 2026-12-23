import { describe, expect, it } from 'vitest';
import type { RoundingMode, Rubric } from './models';
import { BUILT_IN_RUBRICS, RUBRIC_IDS } from './presets';
import {
  APP_ESTIMATE_LABEL,
  HALF_BAND_DOWN,
  HALF_BAND_NEAREST,
  WHOLE_BAND_DOWN,
  average,
  formatBand,
  mockWritingBand,
  roundScore,
  rubricOverall,
  rubricScaleValues,
  taskBand,
  validateCriterionValue,
} from './scoring';

function builtInRubric(id: string): Rubric {
  const rubric = BUILT_IN_RUBRICS.find((item) => item.id === id);
  if (!rubric) {
    throw new Error(`Missing built-in rubric "${id}"`);
  }
  return rubric;
}

const TASK_1_VALUES_7657 = {
  'task-achievement': 7,
  'coherence-cohesion': 6,
  'lexical-resource': 6,
  'grammatical-range-accuracy': 7,
};

const TASK_2_VALUES_7666 = {
  'task-response': 7,
  'coherence-cohesion': 6,
  'lexical-resource': 6,
  'grammatical-range-accuracy': 6,
};

describe('taskBand', () => {
  it('rounds 7, 6, 6, 7 down to 6.5 (domain example)', () => {
    expect(taskBand([7, 6, 6, 7])).toBe(6.5);
  });

  it('rounds 7, 6, 6, 6 down to 6.0 (domain example)', () => {
    expect(taskBand([7, 6, 6, 6])).toBe(6);
  });

  it('always rounds down to the nearest 0.5, never up', () => {
    expect(taskBand([6.9, 6.9, 6.9, 6.9])).toBe(6.5);
    expect(taskBand([6.5, 6.5, 6.5, 6.5])).toBe(6.5);
    expect(taskBand([8.9, 8.9, 8.9, 8.9])).toBe(8.5);
    expect(taskBand([9, 9, 9, 9])).toBe(9);
    expect(taskBand([0, 0, 0, 0])).toBe(0);
  });

  it('gives every criterion equal weight', () => {
    expect(taskBand([9, 0, 0, 0])).toBe(2);
    expect(taskBand([0, 9, 0, 0])).toBe(2);
    expect(taskBand([0, 0, 0, 9])).toBe(2);
  });

  it('rejects empty or non-finite input', () => {
    expect(() => taskBand([])).toThrow(RangeError);
    expect(() => taskBand([6, Number.NaN])).toThrow(RangeError);
    expect(() => taskBand([6, Number.POSITIVE_INFINITY])).toThrow(RangeError);
  });
});

describe('mockWritingBand', () => {
  it('rounds 6.0 and 7.0 down to 6.5 (domain example)', () => {
    expect(mockWritingBand(6, 7)).toBe(6.5);
  });

  it('uses (Task 1 + 2 x Task 2) / 3 with IELTS half-band rounding', () => {
    expect(mockWritingBand(6, 6)).toBe(6);
    expect(mockWritingBand(7, 7)).toBe(7);
    expect(mockWritingBand(7, 6)).toBe(6); // 6.333... -> 6.0
    expect(mockWritingBand(5.5, 6.5)).toBe(6); // 6.166... -> 6.0
    expect(mockWritingBand(6.5, 6.5)).toBe(6.5);
    expect(mockWritingBand(8, 9)).toBe(8.5); // 8.666... -> 8.5
  });

  it('weights Task 2 twice as much as Task 1', () => {
    expect(mockWritingBand(9, 0)).toBe(3);
    expect(mockWritingBand(0, 9)).toBe(6);
  });

  it('rejects non-finite bands', () => {
    expect(() => mockWritingBand(Number.NaN, 7)).toThrow(RangeError);
    expect(() => mockWritingBand(6, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('roundScore: the single configurable rounding function', () => {
  it('rounds down to the nearest 0.5 by default', () => {
    expect(roundScore(6.75, HALF_BAND_DOWN)).toBe(6.5);
    expect(roundScore(6.5, HALF_BAND_DOWN)).toBe(6.5);
    expect(roundScore(6.499, HALF_BAND_DOWN)).toBe(6);
    expect(roundScore(20 / 3, HALF_BAND_DOWN)).toBe(6.5);
  });

  it('supports other steps and nearest rounding', () => {
    expect(roundScore(6.75, WHOLE_BAND_DOWN)).toBe(6);
    expect(roundScore(6.99, WHOLE_BAND_DOWN)).toBe(6);
    expect(roundScore(6.24, HALF_BAND_NEAREST)).toBe(6);
    expect(roundScore(6.26, HALF_BAND_NEAREST)).toBe(6.5);
    expect(roundScore(6.75, HALF_BAND_NEAREST)).toBe(7);
    expect(roundScore(2.6, { mode: 'down', step: 0.25 })).toBe(2.5);
    expect(roundScore(2.63, { mode: 'nearest', step: 0.25 })).toBe(2.75);
  });

  it('avoids floating point noise', () => {
    expect(roundScore(0.3, { mode: 'down', step: 0.1 })).toBe(0.3);
    expect(roundScore(6.5, HALF_BAND_DOWN)).toBe(6.5);
    expect(roundScore(7, HALF_BAND_DOWN)).toBe(7);
  });

  it('rejects invalid values and rules', () => {
    expect(() => roundScore(Number.NaN, HALF_BAND_DOWN)).toThrow(RangeError);
    expect(() => roundScore(6, { mode: 'down', step: 0 })).toThrow(RangeError);
    expect(() => roundScore(6, { mode: 'down', step: -0.5 })).toThrow(RangeError);
    expect(() =>
      roundScore(6, { mode: 'sideways' as RoundingMode, step: 0.5 }),
    ).toThrow(RangeError);
  });
});

describe('rubricOverall', () => {
  it('applies the IELTS Task 1 rubric: 7, 6, 6, 7 -> 6.5', () => {
    const rubric = builtInRubric(RUBRIC_IDS.ieltsTask1);
    expect(rubricOverall(rubric, TASK_1_VALUES_7657)).toBe(6.5);
  });

  it('applies the IELTS Task 2 rubric: 7, 6, 6, 6 -> 6.0', () => {
    const rubric = builtInRubric(RUBRIC_IDS.ieltsTask2);
    expect(rubricOverall(rubric, TASK_2_VALUES_7666)).toBe(6);
  });

  it('accepts whole bands 0-9 only for the IELTS rubric', () => {
    const rubric = builtInRubric(RUBRIC_IDS.ieltsTask1);
    expect(() =>
      rubricOverall(rubric, { ...TASK_1_VALUES_7657, 'task-achievement': 9.5 }),
    ).toThrow(RangeError);
    expect(() =>
      rubricOverall(rubric, { ...TASK_1_VALUES_7657, 'task-achievement': 6.5 }),
    ).toThrow(RangeError);
    expect(() =>
      rubricOverall(rubric, { ...TASK_1_VALUES_7657, 'task-achievement': -1 }),
    ).toThrow(RangeError);
  });

  it('rejects missing criteria and rubrics without criteria', () => {
    const rubric = builtInRubric(RUBRIC_IDS.ieltsTask1);
    const incomplete: Record<string, number> = { ...TASK_1_VALUES_7657 };
    delete incomplete['task-achievement'];
    expect(() => rubricOverall(rubric, incomplete)).toThrow(RangeError);

    const empty: Rubric = { ...rubric, criteria: [] };
    expect(() => rubricOverall(empty, {})).toThrow(RangeError);
  });

  it('lets a custom rubric define its own scale, step and rounding', () => {
    const base: Rubric = {
      id: 'custom-rubric',
      name: 'Custom three-criterion rubric',
      criteria: [
        { id: 'a', name: 'A', hints: [] },
        { id: 'b', name: 'B', hints: [] },
        { id: 'c', name: 'C', hints: [] },
      ],
      scaleMin: 1,
      scaleMax: 5,
      step: 0.5,
      rounding: { mode: 'nearest', step: 0.5 },
    };

    // Mean 4.5 -> 4.5
    expect(rubricOverall(base, { a: 5, b: 4, c: 4.5 })).toBe(4.5);
    // Mean 4.833... -> nearest 0.5 gives 5.0, while down gives 4.5.
    expect(rubricOverall(base, { a: 5, b: 5, c: 4.5 })).toBe(5);
    expect(
      rubricOverall({ ...base, rounding: HALF_BAND_DOWN }, { a: 5, b: 5, c: 4.5 }),
    ).toBe(4.5);
    // Off-step value (4.3) is outside this rubric's 0.5 step.
    expect(() => rubricOverall(base, { a: 4.3, b: 4, c: 4 })).toThrow(RangeError);
    // Outside its 1-5 scale.
    expect(() => rubricOverall(base, { a: 6, b: 4, c: 4 })).toThrow(RangeError);
  });

  it('ignores values that are not criteria of the rubric', () => {
    const rubric = builtInRubric(RUBRIC_IDS.ieltsTask1);
    expect(
      rubricOverall(rubric, { ...TASK_1_VALUES_7657, 'task-response': 0 }),
    ).toBe(6.5);
  });
});

describe('rubricScaleValues and formatBand', () => {
  it('lists whole IELTS bands from 0 to 9', () => {
    expect(rubricScaleValues(builtInRubric(RUBRIC_IDS.ieltsTask1))).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it('supports custom fractional scales without floating point noise', () => {
    expect(rubricScaleValues({ scaleMin: 1, scaleMax: 5, step: 0.5 })).toEqual([
      1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5,
    ]);
    expect(rubricScaleValues({ scaleMin: 0, scaleMax: 1, step: 0.1 })).toEqual([
      0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1,
    ]);
  });

  it('returns no values for an invalid scale', () => {
    expect(rubricScaleValues({ scaleMin: 5, scaleMax: 1, step: 1 })).toEqual([]);
    expect(rubricScaleValues({ scaleMin: 0, scaleMax: 9, step: 0 })).toEqual([]);
  });

  it('formats bands with one decimal place', () => {
    expect(formatBand(6)).toBe('6.0');
    expect(formatBand(6.5)).toBe('6.5');
    expect(formatBand(9)).toBe('9.0');
  });
});

describe('validateCriterionValue and helpers', () => {
  it('accepts values on the scale and step', () => {
    const rubric = builtInRubric(RUBRIC_IDS.ieltsTask1);
    for (let band = 0; band <= 9; band += 1) {
      expect(() => validateCriterionValue(rubric, band)).not.toThrow();
    }
  });

  it('exposes the app-estimate label so the UI marks scores as an estimate', () => {
    expect(APP_ESTIMATE_LABEL).toBe('App estimate');
  });

  it('averages numbers', () => {
    expect(average([2, 4])).toBe(3);
    expect(() => average([])).toThrow(RangeError);
  });
});
