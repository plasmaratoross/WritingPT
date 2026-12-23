import { describe, expect, it } from 'vitest';
import {
  describeRounding,
  draftFromWritingTypeForm,
  formatHintLines,
  hasErrors,
  parseHintLines,
  rubricDraftFromForm,
  validateRubricForm,
  validateWritingTypeForm,
  type RubricFormValues,
  type WritingTypeFormValues,
} from './settings';

describe('writing type form validation', () => {
  const rubrics = [{ id: 'ielts-task-2' }, { id: 'custom' }];
  const valid: WritingTypeFormValues = {
    name: '  My custom type  ',
    defaultMinutes: '25',
    minCount: '120',
    countUnit: 'words',
    rubricId: 'custom',
  };

  it('accepts a valid form', () => {
    expect(validateWritingTypeForm(valid, rubrics)).toEqual({});
    expect(hasErrors(validateWritingTypeForm(valid, rubrics))).toBe(false);
  });

  it('accepts zero minutes of minimum count', () => {
    const errors = validateWritingTypeForm(
      { ...valid, minCount: '0', countUnit: 'characters' },
      rubrics,
    );
    expect(errors).toEqual({});
  });

  it('reports empty names and invalid numbers', () => {
    const errors = validateWritingTypeForm(
      {
        name: '   ',
        defaultMinutes: '0',
        minCount: '-1',
        countUnit: 'words',
        rubricId: 'missing',
      },
      rubrics,
    );
    expect(errors.name).toBe('Enter a name.');
    expect(errors.defaultMinutes).toContain('between 1 and 600');
    expect(errors.minCount).toBe('Enter a whole number of 0 or more.');
    expect(errors.rubricId).toBe('Choose a rubric.');
    expect(hasErrors(errors)).toBe(true);
  });

  it('rejects fractional minutes, too many minutes and fractional minimum counts', () => {
    expect(
      validateWritingTypeForm({ ...valid, defaultMinutes: '1.5' }, rubrics)
        .defaultMinutes,
    ).toBeDefined();
    expect(
      validateWritingTypeForm({ ...valid, defaultMinutes: '601' }, rubrics)
        .defaultMinutes,
    ).toBeDefined();
    expect(
      validateWritingTypeForm({ ...valid, minCount: '2.5' }, rubrics).minCount,
    ).toBeDefined();
  });

  it('turns a valid form into a trimmed draft', () => {
    expect(
      draftFromWritingTypeForm({
        ...valid,
        defaultMinutes: ' 15 ',
        minCount: '80',
        countUnit: 'characters',
      }),
    ).toEqual({
      name: 'My custom type',
      defaultMinutes: 15,
      minCount: 80,
      countUnit: 'characters',
      rubricId: 'custom',
    });
  });
});

describe('rubric form helpers', () => {
  it('parses and formats hint lines, dropping blanks and trimming', () => {
    expect(parseHintLines('  First hint  \n\n Second hint\r\n')).toEqual([
      'First hint',
      'Second hint',
    ]);
    expect(parseHintLines('')).toEqual([]);
    expect(formatHintLines(['a', 'b'])).toBe('a\nb');
  });

  it('describes rounding rules in plain English', () => {
    expect(describeRounding({ mode: 'down', step: 0.5 })).toBe(
      'Round down to nearest 0.5',
    );
    expect(describeRounding({ mode: 'nearest', step: 1 })).toBe(
      'Round to nearest 1',
    );
  });
});

describe('rubric form validation', () => {
  function validRubric(): RubricFormValues {
    return {
      name: 'My rubric',
      criteria: [
        { key: 'k1', id: 'clarity', name: 'Clarity', hints: 'Easy to follow.' },
        { key: 'k2', id: 'detail', name: 'Detail', hints: '' },
      ],
      scaleMin: '0',
      scaleMax: '9',
      step: '1',
      roundingMode: 'down',
      roundingStep: '0.5',
    };
  }

  it('accepts a valid whole-band rubric', () => {
    expect(validateRubricForm(validRubric())).toEqual({});
    expect(hasErrors(validateRubricForm(validRubric()))).toBe(false);
  });

  it('accepts a fractional custom scale', () => {
    const errors = validateRubricForm({
      ...validRubric(),
      scaleMin: '1',
      scaleMax: '5',
      step: '0.5',
      roundingMode: 'nearest',
      roundingStep: '0.25',
    });
    expect(errors).toEqual({});
  });

  it('requires a name, at least one criterion and non-empty unique criterion names', () => {
    const noName = validateRubricForm({ ...validRubric(), name: '  ' });
    expect(noName.name).toBe('Enter a rubric name.');

    const noCriteria = validateRubricForm({ ...validRubric(), criteria: [] });
    expect(noCriteria.criteria).toBe('Add at least one criterion.');

    const badNames = validateRubricForm({
      ...validRubric(),
      criteria: [
        { key: 'k1', id: 'a', name: '  ', hints: '' },
        { key: 'k2', id: 'b', name: 'Clarity', hints: '' },
        { key: 'k3', id: 'c', name: 'clarity', hints: '' },
      ],
    });
    expect(badNames.criterionNames).toEqual({
      0: 'Enter a criterion name.',
      2: 'Criterion names must be unique.',
    });
  });

  it('validates the scale and rounding numbers', () => {
    expect(
      validateRubricForm({ ...validRubric(), scaleMin: '' }).scaleMin,
    ).toBeDefined();
    expect(
      validateRubricForm({ ...validRubric(), scaleMax: '0' }).scaleMax,
    ).toBe('Maximum must be greater than minimum.');
    expect(
      validateRubricForm({ ...validRubric(), step: '0' }).step,
    ).toBe('Enter a positive band step.');
    expect(
      validateRubricForm({ ...validRubric(), step: '2' }).step,
    ).toBe('Step must divide the scale range evenly.');
    expect(
      validateRubricForm({ ...validRubric(), roundingStep: '-1' }).roundingStep,
    ).toBe('Enter a positive rounding step.');
  });

  it('turns a valid form into a trimmed rubric draft', () => {
    expect(
      rubricDraftFromForm({
        ...validRubric(),
        name: '  My rubric  ',
        criteria: [
          { key: 'k1', id: 'clarity', name: ' Clarity ', hints: ' One \n\n Two ' },
          { key: 'k2', id: 'detail', name: 'Detail', hints: '' },
        ],
        roundingMode: 'nearest',
        roundingStep: '0.25',
      }),
    ).toEqual({
      name: 'My rubric',
      criteria: [
        { id: 'clarity', name: 'Clarity', hints: ['One', 'Two'] },
        { id: 'detail', name: 'Detail', hints: [] },
      ],
      scaleMin: 0,
      scaleMax: 9,
      step: 1,
      rounding: { mode: 'nearest', step: 0.25 },
    });
  });
});
