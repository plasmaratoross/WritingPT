import { MAX_TIMER_MINUTES, MIN_TIMER_MINUTES } from './attempts';
import type {
  CountUnit,
  Criterion,
  RoundingMode,
  RoundingRule,
} from './models';

export interface WritingTypeFormValues {
  name: string;
  defaultMinutes: string;
  minCount: string;
  countUnit: CountUnit;
  rubricId: string;
}

export interface WritingTypeFormErrors {
  name?: string;
  defaultMinutes?: string;
  minCount?: string;
  rubricId?: string;
}

export interface WritingTypeDraft {
  name: string;
  defaultMinutes: number;
  minCount: number;
  countUnit: CountUnit;
  rubricId: string;
}

export function validateWritingTypeForm(
  values: WritingTypeFormValues,
  rubrics: ReadonlyArray<{ id: string }>,
): WritingTypeFormErrors {
  const errors: WritingTypeFormErrors = {};

  if (values.name.trim() === '') {
    errors.name = 'Enter a name.';
  }

  const minutes = Number(values.defaultMinutes);
  if (
    values.defaultMinutes.trim() === '' ||
    !Number.isInteger(minutes) ||
    minutes < MIN_TIMER_MINUTES ||
    minutes > MAX_TIMER_MINUTES
  ) {
    errors.defaultMinutes = `Enter a whole number of minutes between ${MIN_TIMER_MINUTES} and ${MAX_TIMER_MINUTES}.`;
  }

  const minCount = Number(values.minCount);
  if (
    values.minCount.trim() === '' ||
    !Number.isInteger(minCount) ||
    minCount < 0
  ) {
    errors.minCount = 'Enter a whole number of 0 or more.';
  }

  if (!rubrics.some((rubric) => rubric.id === values.rubricId)) {
    errors.rubricId = 'Choose a rubric.';
  }

  return errors;
}

export function draftFromWritingTypeForm(
  values: WritingTypeFormValues,
): WritingTypeDraft {
  return {
    name: values.name.trim(),
    defaultMinutes: Number(values.defaultMinutes),
    minCount: Number(values.minCount),
    countUnit: values.countUnit,
    rubricId: values.rubricId,
  };
}

export interface CriterionFormValues {
  /** Stable key for React lists; never saved. */
  key: string;
  /** Saved criterion id; new criteria get a generated id. */
  id: string;
  name: string;
  /** One hint per line. */
  hints: string;
}

export interface RubricFormValues {
  name: string;
  criteria: CriterionFormValues[];
  scaleMin: string;
  scaleMax: string;
  step: string;
  roundingMode: RoundingMode;
  roundingStep: string;
}

export interface RubricFormErrors {
  name?: string;
  criteria?: string;
  criterionNames?: Record<number, string>;
  scaleMin?: string;
  scaleMax?: string;
  step?: string;
  roundingStep?: string;
}

export interface RubricDraft {
  name: string;
  criteria: Criterion[];
  scaleMin: number;
  scaleMax: number;
  step: number;
  rounding: RoundingRule;
}

export function parseHintLines(text: string): string[] {
  return text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

export function formatHintLines(hints: readonly string[]): string {
  return hints.join('\n');
}

export function describeRounding(rule: RoundingRule): string {
  return rule.mode === 'down'
    ? `Round down to nearest ${rule.step}`
    : `Round to nearest ${rule.step}`;
}

export function validateRubricForm(values: RubricFormValues): RubricFormErrors {
  const errors: RubricFormErrors = {};

  if (values.name.trim() === '') {
    errors.name = 'Enter a rubric name.';
  }

  if (values.criteria.length === 0) {
    errors.criteria = 'Add at least one criterion.';
  } else {
    const seen = new Map<string, number>();
    const nameErrors: Record<number, string> = {};
    values.criteria.forEach((criterion, index) => {
      const name = criterion.name.trim();
      if (name === '') {
        nameErrors[index] = 'Enter a criterion name.';
        return;
      }
      const key = name.toLocaleLowerCase();
      if (seen.has(key)) {
        nameErrors[index] = 'Criterion names must be unique.';
      } else {
        seen.set(key, index);
      }
    });
    if (Object.keys(nameErrors).length > 0) {
      errors.criterionNames = nameErrors;
    }
  }

  const scaleMin = Number(values.scaleMin);
  const scaleMax = Number(values.scaleMax);
  const step = Number(values.step);
  const roundingStep = Number(values.roundingStep);

  const minValid = values.scaleMin.trim() !== '' && Number.isFinite(scaleMin);
  const maxValid = values.scaleMax.trim() !== '' && Number.isFinite(scaleMax);
  const stepValid = values.step.trim() !== '' && Number.isFinite(step) && step > 0;

  if (!minValid) {
    errors.scaleMin = 'Enter the lowest band.';
  }
  if (!maxValid) {
    errors.scaleMax = 'Enter the highest band.';
  } else if (minValid && scaleMax <= scaleMin) {
    errors.scaleMax = 'Maximum must be greater than minimum.';
  }
  if (!stepValid) {
    errors.step = 'Enter a positive band step.';
  } else if (minValid && maxValid && scaleMax > scaleMin) {
    const intervals = (scaleMax - scaleMin) / step;
    if (Math.abs(intervals - Math.round(intervals)) > 1e-9) {
      errors.step = 'Step must divide the scale range evenly.';
    }
  }
  if (
    values.roundingStep.trim() === '' ||
    !Number.isFinite(roundingStep) ||
    roundingStep <= 0
  ) {
    errors.roundingStep = 'Enter a positive rounding step.';
  }

  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.values(errors).some((value: unknown) => {
    if (value === undefined) {
      return false;
    }
    if (typeof value === 'object' && value !== null) {
      return Object.keys(value).length > 0;
    }
    return true;
  });
}

export function rubricDraftFromForm(values: RubricFormValues): RubricDraft {
  return {
    name: values.name.trim(),
    criteria: values.criteria.map((criterion) => ({
      id: criterion.id,
      name: criterion.name.trim(),
      hints: parseHintLines(criterion.hints),
    })),
    scaleMin: Number(values.scaleMin),
    scaleMax: Number(values.scaleMax),
    step: Number(values.step),
    rounding: {
      mode: values.roundingMode,
      step: Number(values.roundingStep),
    },
  };
}
